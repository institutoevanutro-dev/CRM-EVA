/**
 * Core handlers para /api/v1/contacts (lista + get + create + patch + delete).
 *
 * Reusados pelo Route Handler REST e por MCP tools (S-13.03/04).
 * - Recebem actor polimórfico (`user` | `ai_agent`).
 * - Lançam `ApiError` em caso de erro estruturado; sucesso retorna data.
 * - Audit + emit_event são responsabilidade do handler (DRY entre REST e MCP).
 */
import { CHAVE_ORIGEM_INFORMADA } from "@/lib/contacts/origem-informada";
import type { SupabaseClient } from "@supabase/supabase-js";

import { createAdminClient } from "@/lib/supabase/admin";
import { observeServiceOrigin } from "@/lib/atendimento/origem";
import { ApiError } from "@/lib/api/types";
import type { Actor, HandlerCtx } from "@/lib/api/handlers/types";
import { audit } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { traduzir } from "@/lib/i18n/dicionario";
import type { Idioma } from "@/lib/i18n/idiomas";
import { roleAtLeast } from "@/lib/auth/types";
import { canonicalPhoneBR, samePhone } from "@/lib/channels/phone-variants";
import { condicoesDaBuscaDeContato } from "@/lib/contacts/busca";
import { encontrarContatoPorTelefone } from "@/lib/channels/contato-por-telefone";
import {
  INDICE_CPF,
  INDICE_EMAIL,
  encontrarContatoPorCpfHash,
  encontrarContatoPorEmail,
  nomeDoIndiceUnico,
  type ErroDeDriver,
} from "@/lib/contacts/conflito-unico";
import { idsComProntuario } from "@/lib/contacts/cliente-pela-agenda";
import { indiceDoCpf, MSG_CPF_SEM_CIFRA, parDoCpf, type ParDoCpf } from "@/lib/contacts/cpf";
import type { ConsultaDoContato, Contact } from "@/lib/types/contacts";
import { ensureConversation, sessaoProntaParaEnvio } from "@/lib/automation/start-conversation";
import { numeroTemWhatsappNaSessao } from "@/lib/contacts/numero-tem-whatsapp";
import type {
  ContactCreate,
  ContactPatch,
  ContactListQuery,
  ContactListQueryParams,
} from "@/lib/schemas";
import { contactListQuerySchema } from "@/lib/schemas";
import { buscaValeConsulta } from "@/lib/inbox/termo-de-busca";
import { arrayDeUmValorParaOr } from "@/lib/inbox/marcador-da-conversa";

type SB = SupabaseClient;

// `cpf_hash` NÃO entra: desde a 0289 `authenticated` não tem SELECT nessa coluna
// (é o índice HMAC do CPF — a resposta só diz SE há CPF, via `cpf_available`).
// `cpf_encrypted` vem só para virar esse booleano e sai em `semCifra()`.
const SELECT_COLS =
  "id, organization_id, name, display_name, email, email_normalized, phone_number, cpf_encrypted, birthdate, is_blocked, blocked_reason, ai_opt_out, inbox_hidden_at, inbox_hidden_by, is_anonymized, anonymized_at, is_merged_into, merged_at, consent, tags, source, source_metadata, custom_fields, created_at, updated_at, last_activity_at, first_service_at";

interface CursorPayload {
  sort: string | null;
  id: string;
}

function encodeCursor(p: CursorPayload): string {
  return Buffer.from(JSON.stringify(p), "utf8").toString("base64url");
}
function decodeCursor(raw: string): CursorPayload | null {
  try {
    const json = Buffer.from(raw, "base64url").toString("utf8");
    const parsed = JSON.parse(json) as CursorPayload & {
      last_activity_at?: string | null;
      created_at?: string | null;
    };
    if (typeof parsed.id !== "string") return null;
    // Cursores legados (só created_at) ou do formato anterior (last_activity_at).
    const sort = parsed.sort ?? parsed.last_activity_at ?? parsed.created_at ?? null;
    return { sort, id: parsed.id };
  } catch {
    return null;
  }
}

function actorAuditPayload(actor: Actor): {
  actorUserId: string | null;
  metadataActor: Record<string, unknown>;
} {
  if (actor.type === "user") {
    return { actorUserId: actor.id, metadataActor: { actor_type: "user" } };
  }
  return {
    actorUserId: null,
    metadataActor: {
      actor_type: actor.type,
      actor_id: actor.id,
      ...(actor.type === "ai_agent" && actor.api_token_id
        ? { actor_api_token_id: actor.api_token_id }
        : {}),
    },
  };
}

// ---------------------------------------------------------------------------
// list
// ---------------------------------------------------------------------------

/** A linha como o PostgREST devolve: com a cifra, que nunca vai para a resposta. */
type LinhaDeContato = Omit<Contact, "cpf_available"> & { cpf_encrypted?: string | null };

/** Troca a cifra por `cpf_available` — é a ÚNICA forma de o cliente saber que há CPF. */
function semCifra(linha: LinhaDeContato): Contact {
  const { cpf_encrypted, ...resto } = linha;
  return { ...resto, cpf_available: cpf_encrypted != null };
}

export interface ListContactsResult {
  contacts: Contact[];
  cursor: string | null;
  has_more: boolean;
}

export async function listContactsHandler(
  supabase: SB,
  ctx: HandlerCtx,
  raw: ContactListQueryParams,
  /**
   * Só este contato — o escopo do turno do agente (`crm_search_contacts`).
   * Fora do `raw` de propósito: não é parâmetro da rota HTTP, e vai no WHERE,
   * antes do limite.
   */
  soContato?: string,
): Promise<ListContactsResult> {
  const q: ContactListQuery = contactListQuerySchema.parse(raw);

  // O PISO DA BUSCA: `?search=a` montava `name.ilike.%a%` e devolvia a lista
  // inteira — ruído que parece resposta. Abaixo do piso a busca não vai ao
  // banco. A régua mora em `lib/inbox/termo-de-busca.ts` e é consultada aqui,
  // e não no schema, porque a tela de contatos manda cada letra digitada e o
  // MCP chama este handler direto: um 422 viraria erro na cara de quem digita.
  // Portado do original (6624b098f e 5d39315f0, de webtecnica).
  if (q.search && !buscaValeConsulta(q.search)) {
    return { contacts: [], cursor: null, has_more: false };
  }

  const sortCol = q.order_by;
  const asc = q.order_dir === "asc";

  let query = supabase
    .from("contacts")
    .select(SELECT_COLS)
    .eq("organization_id", ctx.organization_id)
    // A LÁPIDE DE FUSÃO NÃO É UM CONTATO VIVO.
    //
    // `is_merged_into` marca o cadastro que foi absorvido por outro. Ele não é
    // apagado de propósito (é o que libera telefone e e-mail para o vencedor
    // herdar, e é o registro da fusão), mas ele deixou de ser uma pessoa da
    // base — e o resto do produto já o trata assim: `contacts/duplicates`, o
    // webhook de captação (`webhooks/in/[token]`) e as duas leituras de
    // `lib/channels/contato-por-telefone` filtram `is_merged_into is null`.
    // Esta listagem era a ÚNICA que não filtrava.
    //
    // Sem esta linha, a fusão parece não ter acontecido: medido pela tela em
    // 2026-09-04, logo depois de juntar dois cadastros a lista seguia mostrando
    // OS DOIS, com o mesmo telefone e ambos com status "ativo" — e quem opera
    // ou tenta juntar de novo (o diálogo de duplicados já não os oferece) ou
    // conclui que o recurso não funciona. Antes de a fusão existir na tela, a
    // coluna só era escrita por uma data migration de mão única, e por isso
    // ninguém tinha esbarrado nisto.
    .is("is_merged_into", null)
    .order(sortCol, { ascending: asc, nullsFirst: false })
    .order("id", { ascending: asc })
    .limit(q.limit + 1);

  if (q.search) {
    // As condições de nome, `display_name`, e-mail e telefone vivem em
    // `lib/contacts/busca.ts` — a mesma régua da busca da agenda. O histórico
    // de por que `display_name` está ali (achado por um turno de agente REAL
    // que desistiu de marcar retorno para um contato que EXISTIA) mora no
    // cabeçalho daquele arquivo.
    const orParts = condicoesDaBuscaDeContato(q.search);
    const digits = q.search.replace(/\D/g, "");
    if (digits.length === 11) {
      // O índice do CPF só se calcula com a chave da instalação (service role),
      // e `authenticated` não lê `cpf_hash`. Resolve os ids pela service role,
      // filtrados pela organização; a consulta de baixo continua sob a RLS do
      // usuário (o provider só vê o que é dele).
      const admin = createAdminClient();
      const indice = await indiceDoCpf(admin, digits);
      if (indice) {
        const { data: porCpf } = await admin
          .from("contacts")
          .select("id")
          .eq("organization_id", ctx.organization_id)
          .eq("cpf_hash", indice);
        const ids = (porCpf ?? []).map((r) => r.id);
        if (ids.length > 0) orParts.push(`id.in.(${ids.join(",")})`);
      }
    }
    if (orParts.length > 0) query = query.or(orParts.join(","));
  }
  // ⚠️ E/OU (#1274). E e OU viraram DOIS textos, e o que os separa é o
  // operador — a mesma régua do Inbox (`lib/inbox/marcador-da-conversa.ts`), com
  // a diferença de que aqui existe UMA caixa só (`contacts.tags`).
  //
  // - E: `tags=cs.{a,b}` — `contains` com a LISTA, que o builder já sabe escrever.
  //   Uma etiqueta só continua `tags=cs.{a}`, byte a byte o que era antes.
  // - OU: um `or=` com um `ov` por etiqueta. ⚠️ NÃO é `overlaps` repetido: o
  //   builder escreve `tags=ov.…` no MESMO parametro cada vez, e parâmetro
  //   repetido no PostgREST é E — que é o modo oposto com o nome de OU.
  if (q.tag && q.tag.length > 1 && q.modo === "ou") {
    query = query.or(
      q.tag.map((marcador) => `tags.ov.${arrayDeUmValorParaOr(marcador)}`).join(","),
    );
  } else if (q.tag) {
    query = query.contains("tags", q.tag);
  }
  if (q.source) query = query.eq("source", q.source);
  if (soContato) query = query.eq("id", soContato);

  if (q.cursor) {
    const c = decodeCursor(q.cursor);
    if (!c) {
      throw new ApiError(
        400,
        "invalid_cursor",
        undefined,
        ctx.requestId,
        traduzir("Cursor inválido.", ctx.idioma ?? "pt-BR"),
      );
    }
    const op = asc ? "gt" : "lt";
    if (c.sort) {
      query = query.or(
        `${sortCol}.${op}.${c.sort},and(${sortCol}.eq.${c.sort},id.${op}.${c.id})`,
      );
    } else {
      // Página na região de sort NULL (nulls last): pagina só por id.
      query = query.is(sortCol, null);
      query = asc ? query.gt("id", c.id) : query.lt("id", c.id);
    }
  }

  const { data, error } = await query;
  if (error) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  }

  const rows = ((data ?? []) as LinhaDeContato[]).map(semCifra);
  const hasMore = rows.length > q.limit;
  const page = hasMore ? rows.slice(0, q.limit) : rows;
  const last = page[page.length - 1];
  const nextCursor =
    hasMore && last
      ? encodeCursor({
          sort: (last[sortCol] as string | null) ?? null,
          id: last.id,
        })
      : null;

  const { contacts, error: convErr } = await withConversas(supabase, ctx.organization_id, page);
  if (convErr) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, convErr);
  }

  return {
    contacts: await comProntuario(supabase, ctx.organization_id, contacts),
    cursor: nextCursor,
    has_more: hasMore,
  };
}

/**
 * Anexa `prontuario_linked`: o fato que, com `cpf_available`, a tela usa para o
 * selo "Cliente" da regra "paciente pelo cadastro" (migration 0360). Sob a RLS
 * da sessão; falha de leitura vira "não" (ver `idsComProntuario`).
 */
async function comProntuario<T extends Contact>(
  supabase: SB,
  organizationId: string,
  contacts: T[],
): Promise<T[]> {
  const ligados = await idsComProntuario(
    supabase,
    organizationId,
    contacts.map((c) => c.id),
  );
  return contacts.map((c) => ({ ...c, prontuario_linked: ligados.has(c.id) }));
}

/**
 * Anexa a conversa mais recente de cada contato — o atalho da lista para o inbox.
 * Mesma regra do quadro Kanban (`pipelines/[id]/board/route.ts:withConversas`).
 */
async function withConversas(
  supabase: SB,
  organizationId: string,
  contacts: Contact[],
): Promise<{ contacts: Contact[]; error: string | null }> {
  const contactIds = contacts.map((c) => c.id);
  if (contactIds.length === 0) return { contacts, error: null };

  const { data, error } = await supabase
    .from("conversations")
    .select("id, contact_id, last_message_preview, last_message_at, unread_count_for_assignee")
    .eq("organization_id", organizationId)
    .in("contact_id", contactIds)
    .order("last_message_at", { ascending: false, nullsFirst: false });
  if (error) return { contacts, error: error.message };

  const porContato = new Map<string, NonNullable<Contact["conversa"]>>();
  for (const row of (data ?? []) as Array<{
    id: string;
    contact_id: string;
    last_message_preview: string | null;
    last_message_at: string | null;
    unread_count_for_assignee: number | null;
  }>) {
    if (porContato.has(row.contact_id)) continue;
    porContato.set(row.contact_id, {
      id: row.id,
      preview: row.last_message_preview,
      last_message_at: row.last_message_at,
      unread: row.unread_count_for_assignee ?? 0,
    });
  }

  return {
    contacts: contacts.map((contact) => {
      const conversa = porContato.get(contact.id);
      return conversa ? { ...contact, conversa } : contact;
    }),
    error: null,
  };
}

/**
 * As consultas da ficha: as 3 próximas e as 3 últimas, sem canceladas. Cliente
 * do usuário (RLS de `calendar_appointments`: a profissional só vê as dela) e
 * `organization_id` explícito. Falha vira `null`, não derruba a ficha.
 */
async function consultasDoContato(
  supabase: SB,
  organizationId: string,
  contactId: string,
): Promise<ConsultaDoContato[] | null> {
  const agora = new Date().toISOString();
  const base = () =>
    supabase
      .from("calendar_appointments")
      .select("id, title, starts_at, status")
      .eq("organization_id", organizationId)
      .eq("contact_id", contactId)
      .neq("status", "cancelled");
  try {
    const [proximas, ultimas] = await Promise.all([
      base().gte("starts_at", agora).order("starts_at", { ascending: true }).limit(3),
      base().lt("starts_at", agora).order("starts_at", { ascending: false }).limit(3),
    ]);
    if (proximas.error || ultimas.error) throw new Error((proximas.error ?? ultimas.error)?.message);
    return [...(proximas.data ?? []), ...(ultimas.data ?? [])] as ConsultaDoContato[];
  } catch (e) {
    logger.warn("[contacts.get] consultas indisponíveis", {
      error: e instanceof Error ? e.message : String(e),
    });
    return null;
  }
}

// ---------------------------------------------------------------------------
// get
// ---------------------------------------------------------------------------

export interface GetContactInput {
  contactId: string;
  decryptPurpose?: string | null;
}

export interface GetContactResult extends Contact {
  cpf_decrypted: string | null;
  cpf_decrypt_denied?: boolean;
}

export async function getContactHandler(
  supabase: SB,
  ctx: HandlerCtx,
  input: GetContactInput,
): Promise<GetContactResult> {
  const { data, error } = await supabase
    .from("contacts")
    .select(SELECT_COLS)
    .eq("id", input.contactId)
    .eq("organization_id", ctx.organization_id)
    .maybeSingle();

  if (error) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, error.message);
  }
  if (!data) {
    throw new ApiError(
      404,
      "not_found",
      undefined,
      ctx.requestId,
      traduzir("Contato não encontrado.", ctx.idioma ?? "pt-BR"),
    );
  }
  const contact = semCifra(data as LinhaDeContato);

  let cpfDecrypted: string | null = null;
  let cpfDecryptDenied = false;

  if (input.decryptPurpose && contact.cpf_available && ctx.actor.type === "user") {
    const { data: membership } = await supabase
      .from("user_organizations")
      .select("role")
      .eq("user_id", ctx.actor.id)
      .eq("organization_id", contact.organization_id)
      .is("revoked_at", null)
      .maybeSingle();

    const role = membership?.role as string | undefined;
    // Piso ATENDENTE (decisão do dono do produto, 22/09/2026): quem atende no
    // WhatsApp precisa conferir o cadastro do paciente. Visualizador continua
    // sabendo que existe CPF (`cpf_available`) sem alcançar o número.
    if (!roleAtLeast(role, "agent")) {
      cpfDecryptDenied = true;
    } else {
      // `decrypt_cpf` só é executável pela service key, e é assim de propósito:
      // ela devolve o CPF em claro e não sabe quem pergunta nem de que
      // organização. As duas perguntas foram respondidas aqui em cima — a ficha
      // veio filtrada por `organization_id` e o papel acabou de ser conferido.
      const { data: dec, error: decErr } = await createAdminClient().rpc("decrypt_cpf", {
        p_contact_id: input.contactId,
      });
      if (decErr) {
        logger.warn("[contacts.get] decrypt_cpf falhou", { error: decErr.message });
      } else if (typeof dec === "string") {
        cpfDecrypted = dec;
      }
      const a = actorAuditPayload(ctx.actor);
      await audit({
        // LER não é ALTERAR: esta ação era gravada como `contact.updated`, o que
        // afogava a consulta de dado sensível no meio das edições de cadastro —
        // e é justamente ela que a LGPD manda saber quem fez.
        action: "contact.cpf_viewed",
        actorUserId: a.actorUserId,
        organizationId: contact.organization_id,
        resourceType: "contact",
        resourceId: contact.id,
        requestId: ctx.requestId,
        metadata: {
          ...a.metadataActor,
          decrypt_purpose: input.decryptPurpose,
          success: !!cpfDecrypted,
        },
      });
    }
  }

  const { contacts: enriched, error: convErr } = await withConversas(supabase, ctx.organization_id, [
    contact,
  ]);
  if (convErr) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, convErr);
  }
  const [contactWithConversa] = await comProntuario(supabase, ctx.organization_id, [
    enriched[0] ?? contact,
  ]);

  return {
    ...contactWithConversa!,
    consultas: await consultasDoContato(supabase, ctx.organization_id, contact.id),
    cpf_decrypted: cpfDecrypted,
    cpf_decrypt_denied: cpfDecryptDenied || undefined,
  };
}

/**
 * CPF é par (`cpf_hash` + `cpf_encrypted`) ou nada — `contacts_cpf_consistency`.
 * Na criação/edição unitária quem digitou o CPF está com o formulário aberto:
 * sem cifra, recusa ANTES de tocar o banco (nada salvo pela metade) com 503 e
 * a instrução, em vez do 500 da constraint que saía antes.
 */
async function parDoCpfOu503(cpf: string, ctx: HandlerCtx): Promise<ParDoCpf> {
  const par = await parDoCpf(createAdminClient(), cpf);
  if (par) return par;
  throw new ApiError(
    503,
    "unavailable",
    { field: "cpf" },
    ctx.requestId,
    traduzir(MSG_CPF_SEM_CIFRA, ctx.idioma ?? "pt-BR"),
  );
}

// ---------------------------------------------------------------------------
// conflito de dado único (porte do original #3197, issue #3084)
// ---------------------------------------------------------------------------

/**
 * Traduz um 23505 do INSERT/UPDATE de `contacts` no 409 `contact_exists` certo,
 * ou devolve `null` para deixá-lo seguir no 500 de sempre.
 *
 * O TELEFONE continua decidindo pela RELEITURA, não pelo texto do erro: o
 * estado (contato vivo com o mesmo telefone na mesma organização) já implica a
 * trava. CPF e e-mail precisam do NOME do índice que o driver escreve no erro;
 * só o índice conhecido vira 409, e só depois de a releitura (sempre com
 * `organization_id` e `is_merged_into IS NULL`) achar o contato vivo. Sem o
 * contato, ou com outro índice, o 23505 segue no 500. O `contact_id` devolvido
 * vem SEMPRE da releitura, nunca do corpo.
 *
 * A releitura do CPF vai pelo client de serviço porque `authenticated` não lê
 * `cpf_hash` (0289); a organização é a de `ctx`, que vem da sessão ou do token.
 */
async function erroDeConflitoUnico(
  supabase: SB,
  ctx: HandlerCtx,
  campos: { phone_number?: unknown; email?: unknown; cpf_hash?: unknown },
  erro: ErroDeDriver,
  excluirId?: string,
): Promise<ApiError | null> {
  if (erro.code !== "23505") return null;
  const idioma = ctx.idioma ?? "pt-BR";
  const conflito = (id: string, mensagem: string) =>
    new ApiError(409, "contact_exists", { contact_id: id }, ctx.requestId, traduzir(mensagem, idioma));

  // CPF e e-mail vêm ANTES do telefone: o PATCH da tela reenvia o telefone do
  // PRÓPRIO contato, e a releitura por telefone o acharia.
  const indice = nomeDoIndiceUnico(erro);
  if (indice === INDICE_CPF) {
    const hash = typeof campos.cpf_hash === "string" ? campos.cpf_hash : null;
    const existente = hash
      ? await encontrarContatoPorCpfHash(createAdminClient(), ctx.organization_id, hash)
      : null;
    return existente ? conflito(existente.id, "Já existe um contato com este CPF.") : null;
  }
  if (indice === INDICE_EMAIL) {
    const email = typeof campos.email === "string" ? campos.email : null;
    const existente = email ? await encontrarContatoPorEmail(supabase, ctx.organization_id, email) : null;
    return existente ? conflito(existente.id, "Já existe um contato com este e-mail.") : null;
  }

  // Telefone, o desenho de sempre (fatia S1 da #852). No PATCH, `excluirId` é o
  // contato editado: achar a si mesmo pelo telefone não explica conflito nenhum.
  const telefone = typeof campos.phone_number === "string" ? campos.phone_number : null;
  if (!telefone) return null;
  const existente = await encontrarContatoPorTelefone(supabase, ctx.organization_id, telefone);
  return existente && existente.id !== excluirId
    ? conflito(existente.id, "Já existe um contato com este telefone.")
    : null;
}

// ---------------------------------------------------------------------------
// create
// ---------------------------------------------------------------------------

export interface CreateContactResult {
  contact: Contact;
  action: "created";
}

export async function createContactHandler(
  supabase: SB,
  ctx: HandlerCtx,
  input: ContactCreate,
): Promise<CreateContactResult> {
  const a = actorAuditPayload(ctx.actor);
  const insertRow: Record<string, unknown> = {
    organization_id: ctx.organization_id,
    created_by_user_id: ctx.actor.type === "user" ? ctx.actor.id : null,
    name: input.name ?? null,
    display_name: input.display_name ?? null,
    email: input.email ?? null,
    phone_number: input.phone_number ? canonicalPhoneBR(input.phone_number) : null,
    birthdate: input.birthdate ?? null,
    tags: input.tags ?? [],
    source: input.source,
    source_metadata: input.source_metadata ?? {},
    custom_fields: input.custom_fields ?? {},
    consent: input.consent ?? {},
  };

  if (input.cpf) Object.assign(insertRow, await parDoCpfOu503(input.cpf, ctx));

  const { data: created, error: insErr } = await supabase
    .from("contacts")
    .insert(insertRow)
    .select(SELECT_COLS)
    .single();

  if (insErr) {
    // 409 quando o dado já pertence a um contato vivo desta organização: o
    // telefone (`uniq_contacts_org_phone`), o CPF (`uniq_contacts_org_cpf`) e o
    // e-mail (`uniq_contacts_org_email`) barram o insert com 23505. Qualquer
    // outro conflito continua no 500 de sempre (ver `erroDeConflitoUnico`).
    const conflito = await erroDeConflitoUnico(supabase, ctx, insertRow, insErr);
    if (conflito) throw conflito;
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, insErr.message);
  }

  const contact = semCifra(created as LinhaDeContato);
  if (contact.phone_number) {
    try {
      const sessionId = await sessaoProntaParaEnvio(supabase, ctx.organization_id);
      if (sessionId) {
        // Número sem WhatsApp não ganha conversa vazia na Inbox (porte do
        // upstream #5438): só `false` do canal pula; falha (`null`) abre como antes.
        const temWhatsapp = await numeroTemWhatsappNaSessao(supabase, {
          organizationId: ctx.organization_id,
          sessionId,
          phoneNumber: contact.phone_number,
        });
        if (temWhatsapp !== false) {
          await ensureConversation(supabase, ctx.organization_id, contact.id, sessionId);
        }
      }
    } catch {
      // conversa no create é best-effort; o contato já existe
    }
  }

  await supabase
    .rpc("emit_event", {
      p_event_type: "contact.created",
      p_entity_kind: "contact",
      p_entity_id: contact.id,
      p_payload: {
        source: contact.source,
        has_email: !!contact.email,
        has_phone: !!contact.phone_number,
        has_cpf: contact.cpf_available,
      },
      p_metadata: { request_id: ctx.requestId, ...a.metadataActor },
      p_organization_id: contact.organization_id,
    })
    .then(({ error }) => {
      if (error) console.error("[contacts.create] emit_event failed", error.message);
    });

  await audit({
    action: "contact.created",
    actorUserId: a.actorUserId,
    organizationId: contact.organization_id,
    resourceType: "contact",
    resourceId: contact.id,
    requestId: ctx.requestId,
    metadata: { ...a.metadataActor, source: contact.source },
  });

  return { contact, action: "created" };
}

// ---------------------------------------------------------------------------
// patch
// ---------------------------------------------------------------------------

export async function patchContactHandler(
  supabase: SB,
  ctx: HandlerCtx,
  contactId: string,
  input: ContactPatch,
): Promise<Contact> {
  const { data: existing, error: selErr } = await supabase
    .from("contacts")
    // ⚠️ Os campos sensíveis entram aqui para existir o **`from`** da regra L-06
    // ("audit com who/what/which/when/**from/to**", exceção: "Nenhuma"). Antes
    // este select pedia só `id, organization_id, is_anonymized, tags`, e o audit
    // gravava apenas os NOMES dos campos alterados — quem quisesse saber qual
    // e-mail foi substituído não tinha onde olhar. `consent` vem junto porque o
    // patch dele passou a ser MERGE (ver abaixo), e merge precisa do estado
    // anterior.
    .select(
      "id, organization_id, is_anonymized, is_blocked, tags, email, phone_number, name, display_name, consent, custom_fields, source_metadata, cpf_encrypted",
    )
    .eq("organization_id", ctx.organization_id)
    .eq("id", contactId)
    .maybeSingle();

  if (selErr) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, selErr.message);
  }
  if (!existing) {
    throw new ApiError(
      404,
      "not_found",
      undefined,
      ctx.requestId,
      traduzir("Contato não encontrado.", ctx.idioma ?? "pt-BR"),
    );
  }
  if (existing.is_anonymized) {
    throw new ApiError(
      403,
      "lgpd_anonymization_irreversible",
      undefined,
      ctx.requestId,
      traduzir("Contato anonimizado — edição bloqueada (LGPD).", ctx.idioma ?? "pt-BR"),
    );
  }

  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.display_name !== undefined) patch.display_name = input.display_name;
  // `email_normalized` NÃO entra no patch — é `GENERATED ALWAYS AS
  // (lower(trim(email))) STORED` (baseline.sql:1349), e o Postgres RECUSA
  // qualquer atribuição a coluna gerada (SQLSTATE 428C9), abortando o UPDATE
  // inteiro. Efeito medido: salvar o email de um contato pela tela devolvia 500,
  // e junto morriam todos os outros campos do mesmo PATCH.
  //
  // O banco deriva a coluna sozinho — era só não escrever nela.
  if (input.email !== undefined) patch.email = input.email;
  if (input.phone_number !== undefined) {
    patch.phone_number = input.phone_number ? canonicalPhoneBR(input.phone_number) : input.phone_number;
  }
  // CONTATO BLOQUEADO: o telefone não muda pela ficha. O bloqueio é desta linha,
  // e o telefone é o que liga a linha à pessoa — trocá-lo soltaria o número de
  // quem pediu para parar, e a próxima mensagem dela criaria um contato novo,
  // livre. O banco recusa (migration 0319, `fn_contato_bloqueado_guarda_a_identidade`);
  // aqui a recusa vira uma resposta que explica, em vez de um 500.
  //
  // O MESMO número em outra grafia não é mudança: o formulário reenvia o telefone
  // a cada gravação, já normalizado, e sem isto não daria para corrigir o nome de
  // um contato bloqueado cujo telefone foi gravado sem o nono dígito.
  const bloqueado = (existing as { is_blocked?: boolean }).is_blocked === true;
  if (bloqueado && patch.phone_number !== undefined) {
    const gravadoHoje = (existing as { phone_number?: string | null }).phone_number ?? null;
    const pedido = (patch.phone_number as string | null) ?? null;
    const mesmoNumero =
      pedido === gravadoHoje || (!!pedido && !!gravadoHoje && samePhone(pedido, gravadoHoje));
    if (!mesmoNumero) throw contatoBloqueadoNaoTrocaIdentidade(ctx);
    delete patch.phone_number;
  }
  if (input.birthdate !== undefined) patch.birthdate = input.birthdate;
  if (input.tags !== undefined) patch.tags = input.tags;
  if (input.source !== undefined) patch.source = input.source;
  if (input.source_metadata !== undefined) patch.source_metadata = input.source_metadata;
  // "Como chegou": MERGE de uma chave só, para não apagar a marca automática do
  // anúncio (`ad_platform`) nem o resto do `source_metadata`.
  if (input.origem_informada !== undefined) {
    const base = (patch.source_metadata ??
      (existing as { source_metadata?: Record<string, unknown> }).source_metadata ??
      {}) as Record<string, unknown>;
    const { [CHAVE_ORIGEM_INFORMADA]: _antiga, ...resto } = base;
    patch.source_metadata =
      input.origem_informada === null ? resto : { ...resto, [CHAVE_ORIGEM_INFORMADA]: input.origem_informada };
  }
  // SUBSTITUIÇÃO, não merge — ao contrário de `consent`. O editor da tela manda
  // o objeto inteiro que ele renderizou a partir do schema do funil; um merge
  // aqui tornaria IMPOSSÍVEL apagar um campo pela tela, porque a chave removida
  // voltaria do estado anterior a cada gravação.
  if (input.custom_fields !== undefined) patch.custom_fields = input.custom_fields;
  if (input.consent !== undefined) {
    // MERGE por finalidade, nunca substituição.
    //
    // `contacts.consent` é um mapa de finalidades — a regra L-05 nomeia
    // `marketing`, `transactional` e `profiling`. Atribuir o objeto inteiro
    // (o que esta linha fazia) significa que gravar UMA finalidade APAGA as
    // outras duas: registrar o consentimento transacional de alguém apagaria em
    // silêncio o consentimento de marketing que essa pessoa tinha dado.
    //
    // Perda de consentimento não é bug barulhento — é a base legal de um envio
    // futuro sumindo sem ninguém ver.
    const anterior = ((existing as { consent?: Record<string, unknown> }).consent ?? {}) as Record<
      string,
      unknown
    >;
    patch.consent = { ...anterior, ...input.consent };
  }
  // `null` apaga o PAR inteiro (`contacts_cpf_consistency`); sem CPF gravado não
  // há o que apagar, e o campo fica fora do patch.
  const tinhaCpf = (existing as { cpf_encrypted?: string | null }).cpf_encrypted != null;
  if (input.cpf === null) {
    if (tinhaCpf) Object.assign(patch, { cpf_hash: null, cpf_encrypted: null });
  } else if (input.cpf !== undefined) Object.assign(patch, await parDoCpfOu503(input.cpf, ctx));

  if (Object.keys(patch).length === 0) {
    throw new ApiError(
      400,
      "invalid_request",
      undefined,
      ctx.requestId,
      traduzir("Nenhum campo para atualizar.", ctx.idioma ?? "pt-BR"),
    );
  }

  const tagServiceOrigin = input.tags !== undefined
    ? await observeServiceOrigin(createAdminClient(), ctx.organization_id, contactId)
    : null;
  patch.updated_at = new Date().toISOString();

  const { data: updated, error: updErr } = await supabase
    .from("contacts")
    .update(patch)
    .eq("organization_id", ctx.organization_id)
    .eq("id", contactId)
    .select(SELECT_COLS)
    .maybeSingle();

  if (updErr) {
    // A recusa do banco para o caso que a pré-checagem acima não vê: integração
    // que manda `source_metadata`, ou o contato ser bloqueado entre a leitura e
    // a gravação.
    if (updErr.message?.includes("contato_bloqueado_identidade_so_o_servidor")) {
      throw contatoBloqueadoNaoTrocaIdentidade(ctx);
    }
    // O PATCH cai nas MESMAS travas únicas do POST: trocar o e-mail (ou o CPF,
    // ou o telefone) por um que já é de outro contato vira 409 com o
    // `contact_id` de quem já tem o dado (porte do original #3197).
    const conflito = await erroDeConflitoUnico(supabase, ctx, patch, updErr, contactId);
    if (conflito) throw conflito;
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, updErr.message);
  }
  if (!updated) {
    throw new ApiError(
      404,
      "not_found",
      undefined,
      ctx.requestId,
      traduzir("Contato não encontrado após update.", ctx.idioma ?? "pt-BR"),
    );
  }

  const contact = semCifra(updated as LinhaDeContato);
  const a = actorAuditPayload(ctx.actor);
  const fields = Object.keys(patch).filter((k) => k !== "updated_at");

  /**
   * O par ANTES/DEPOIS dos campos que a L-06 nomeia.
   *
   * Grafia `old_`/`new_` seguindo o precedente de `team.role_changed`
   * (app/api/v1/team/[user_id]/_shared.ts:93-94), que tem teste-guarda. O repo
   * tem mais de uma grafia para este conceito; escolher a que já é vigiada evita
   * criar a quinta.
   *
   * Só os campos SENSÍVEIS e só quando mudaram: o audit é lido por humano e
   * despejar o objeto inteiro afogaria o que importa. `consent` entra como
   * lista de finalidades tocadas, não como jsonb cru — o valor é um mapa e o
   * que se audita é qual finalidade mudou.
   */
  const antes = existing as Record<string, unknown>;
  const sensiveis: Record<string, unknown> = {};
  for (const campo of ["email", "phone_number", "name", "display_name"]) {
    if (patch[campo] !== undefined && patch[campo] !== antes[campo]) {
      sensiveis[`old_${campo}`] = antes[campo] ?? null;
      sensiveis[`new_${campo}`] = patch[campo] ?? null;
    }
  }
  if (input.consent !== undefined) {
    sensiveis.consent_scopes = Object.keys(input.consent);
  }
  // O número nunca entra na auditoria; o FATO de ter sido apagado, sim.
  if (input.cpf === null && tinhaCpf) sensiveis.cpf_removed = true;

  await supabase
    .rpc("emit_event", {
      p_event_type: "contact.updated",
      p_entity_kind: "contact",
      p_entity_id: contact.id,
      p_payload: { fields },
      p_metadata: { request_id: ctx.requestId, ...a.metadataActor },
      p_organization_id: contact.organization_id,
    })
    .then(({ error }) => {
      if (error) console.error("[contacts.patch] emit_event failed", error.message);
    });

  if (input.tags !== undefined) {
    const prevTags: string[] = (existing as { tags?: string[] }).tags ?? [];
    const addedTags = input.tags.filter((t) => !prevTags.includes(t));
    if (addedTags.length) {
      await createAdminClient()
        .rpc("emit_event", {
          p_event_type: "contact.tag_added",
          p_entity_kind: "contact",
          p_entity_id: contact.id,
          p_payload: { added_tags: addedTags, tags: input.tags, service_origin: tagServiceOrigin },
          p_metadata: { request_id: ctx.requestId, ...a.metadataActor },
          p_organization_id: contact.organization_id,
        })
        .then(({ error }) => {
          if (error) console.error("[contacts.patch] emit_event failed", error.message);
        });
    }
  }

  // O CONTATO GANHOU TELEFONE (porte do upstream #2861). Emitido DEPOIS do
  // update, para a regra achar o número já na ficha, e só na TRANSIÇÃO de sem
  // número para com número: trocar ou apagar o número não dispara. Com a chave
  // de serviço porque o tipo é reservado ao servidor no `emit_event` (0369).
  const telefoneAntes = ((antes as { phone_number?: string | null }).phone_number ?? "").trim();
  const telefoneDepois = ((contact as { phone_number?: string | null }).phone_number ?? "").trim();
  if (!telefoneAntes && telefoneDepois) {
    await createAdminClient()
      .rpc("emit_event", {
        p_event_type: "contact.phone_added",
        p_entity_kind: "contact",
        p_entity_id: contact.id,
        p_payload: { phone_number: telefoneDepois },
        p_metadata: { request_id: ctx.requestId, ...a.metadataActor },
        p_organization_id: contact.organization_id,
      })
      .then(({ error }) => {
        if (error) logger.error("[contacts.patch] emit_event contact.phone_added falhou", { error: error.message });
      });
  }

  await audit({
    action: "contact.updated",
    actorUserId: a.actorUserId,
    organizationId: contact.organization_id,
    resourceType: "contact",
    resourceId: contact.id,
    requestId: ctx.requestId,
    metadata: { ...a.metadataActor, fields, ...sensiveis },
  });

  return contact;
}

function contatoBloqueadoNaoTrocaIdentidade(ctx: HandlerCtx): ApiError {
  return new ApiError(
    409,
    "state_conflict",
    undefined,
    ctx.requestId,
    traduzir(
      "Este contato pediu para não receber mensagens. O telefone só pode ser alterado depois que um administrador desbloquear o contato.",
      ctx.idioma ?? "pt-BR",
    ),
  );
}

// ---------------------------------------------------------------------------
// delete
// ---------------------------------------------------------------------------

function throwOnDbError(
  err: { code?: string; message: string } | null,
  requestId: string,
  idioma: Idioma = "pt-BR",
): void {
  if (!err) return;
  // conversations/messages apontam para contacts com ON DELETE RESTRICT.
  if (err.code === "23503") {
    throw new ApiError(
      409,
      "state_conflict",
      undefined,
      requestId,
      traduzir("Não foi possível excluir: o contato ainda tem registros vinculados.", idioma),
    );
  }
  throw new ApiError(500, "internal_error", undefined, requestId, err.message);
}

/**
 * O vínculo `on delete restrict` para `contacts` que este handler
 * NÃO apaga por conta própria é `calendar_appointments.contact_id` (0177);
 * `conversations` e `messages` saem com a ficha, que é o pedido da exclusão.
 *
 * A regra de quais compromissos seguram a ficha (migrations 0413 e 0414):
 *   - EXCLUÍDO (`excluded_at`, 0364), que a Agenda já não mostra e que o Google
 *     não espera mais, sai JUNTO, dentro de `fn_apagar_contato_com_historico`;
 *   - excluído cuja conexão Google já não existe (`google_connection_id` nulo
 *     pelo SET NULL da 0193, ou conexão `disconnected`) também sai (0414): não há
 *     mais quem retire o evento, e segurar a ficha não o retiraria;
 *   - excluído com escrita pendente no Google, numa conexão que ainda existe,
 *     segura: apagar a linha deixaria o evento lá sem ninguém para retirá-lo.
 *     A tela distingue o "em trânsito" (o worker vai tentar) do "travado"
 *     (conflito, conexão que pede atenção, ou erro gravado pelo worker), que não
 *     sai sozinho e precisa de alguém no painel do compromisso;
 *   - visível (qualquer situação) segura: é histórico.
 *
 * Esta conta é a MESMA do `where` da função, e existe só para a mensagem: quem
 * garante é o banco (o RESTRICT recusa o que sobrar, e a transação desfaz).
 * Conferir ANTES do primeiro DELETE é o arranjo da issue #752: apagar o
 * histórico e só então esbarrar no RESTRICT devolveria 409 sem as mensagens.
 */
interface CompromissoDoContato {
  id: string;
  status: string;
  excluded_at: string | null;
  google_connection_id: string | null;
  google_event_id: string | null;
  google_pending_write: unknown;
  google_local_revision: number | string;
  google_synced_local_revision: number | string;
  google_conflict: unknown;
  google_sync_error: string | null;
}

const COLUNAS_DO_COMPROMISSO =
  "id, status, excluded_at, google_connection_id, google_event_id, google_pending_write, google_local_revision, google_synced_local_revision, google_conflict, google_sync_error";

/** Situações da conexão Google que não se resolvem sem alguém reconectar. */
const CONEXAO_PEDE_ATENCAO = new Set(["token_expired", "scope_missing", "error"]);

/** Excluído que ainda deve algo ao Google — espelho do `where` da 0413. */
function pendenteNoGoogle(c: CompromissoDoContato): boolean {
  if (c.google_pending_write != null) return true;
  if (!c.google_event_id) return false;
  return (
    String(c.google_local_revision) !== String(c.google_synced_local_revision) ||
    c.google_conflict != null
  );
}

/**
 * Sem conexão capaz de sincronizar (0414): a linha nula pelo SET NULL, ou a
 * conexão que a pessoa desligou. Conexão que a RLS esconde NÃO conta como
 * órfã — o banco também não a enxergaria, e o erro fica do lado de segurar.
 */
function semConexaoNoGoogle(c: CompromissoDoContato, statusDaConexao: Map<string, string>): boolean {
  return !c.google_connection_id || statusDaConexao.get(c.google_connection_id) === "disconnected";
}

function travadoNoGoogle(c: CompromissoDoContato, statusDaConexao: Map<string, string>): boolean {
  return (
    c.google_conflict != null ||
    !!c.google_sync_error ||
    CONEXAO_PEDE_ATENCAO.has(statusDaConexao.get(c.google_connection_id ?? "") ?? "")
  );
}

function classificarCompromissos(
  compromissos: CompromissoDoContato[],
  statusDaConexao: Map<string, string>,
): {
  visiveis: CompromissoDoContato[];
  emTransito: CompromissoDoContato[];
  travados: CompromissoDoContato[];
  apagaveis: CompromissoDoContato[];
  orfaos: CompromissoDoContato[];
} {
  const visiveis = compromissos.filter((c) => !c.excluded_at);
  const excluidos = compromissos.filter((c) => c.excluded_at);
  const pendentes = excluidos.filter((c) => pendenteNoGoogle(c) && !semConexaoNoGoogle(c, statusDaConexao));
  const orfaos = excluidos.filter((c) => pendenteNoGoogle(c) && semConexaoNoGoogle(c, statusDaConexao));
  return {
    visiveis,
    emTransito: pendentes.filter((c) => !travadoNoGoogle(c, statusDaConexao)),
    travados: pendentes.filter((c) => travadoNoGoogle(c, statusDaConexao)),
    apagaveis: excluidos.filter((c) => !pendentes.includes(c)),
    orfaos,
  };
}

export async function deleteContactHandler(
  supabase: SB,
  ctx: HandlerCtx,
  contactId: string,
): Promise<{ id: string }> {
  const { data: existing, error: selErr } = await supabase
    .from("contacts")
    .select("id, organization_id")
    .eq("id", contactId)
    .eq("organization_id", ctx.organization_id)
    .maybeSingle();

  if (selErr) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, selErr.message);
  }
  if (!existing) {
    throw new ApiError(
      404,
      "not_found",
      undefined,
      ctx.requestId,
      traduzir("Contato não encontrado.", ctx.idioma ?? "pt-BR"),
    );
  }

  const a = actorAuditPayload(ctx.actor);

  // Pré-checagem dos compromissos que barram o DELETE da ficha (issue #752,
  // migration 0413). Só LÊ: quem recusa continua sendo o banco. Vem antes da
  // chamada que apaga, porque depois não há mais como desfazer.
  const { data: compromissos, error: errCompromissos } = await supabase
    .from("calendar_appointments")
    .select(COLUNAS_DO_COMPROMISSO)
    .eq("contact_id", contactId)
    .eq("organization_id", ctx.organization_id);
  if (errCompromissos) {
    // Falha da LEITURA não autoriza seguir apagando: um 500 agora é
    // reversível; mensagem apagada não volta.
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, errCompromissos.message);
  }
  const lidos = (compromissos ?? []) as CompromissoDoContato[];

  // Negócio ABERTO no funil também barra (porte do DeskcommCRM #4896).
  // `crm_leads.contact_id` é `on delete set null`: sem esta barra, o card
  // ficava solto no Kanban, sem contato. Não fechamos por conta própria —
  // fechar como perdido lançaria a perda na métrica e dispararia `lead.lost`
  // (automações, webhooks) para um contato que some em seguida. Ganho e
  // perdido são histórico e não barram.
  const { count: contagemDeAbertos, error: errNegocios } = await supabase
    .from("crm_leads")
    .select("id", { count: "exact", head: true })
    .eq("contact_id", contactId)
    .eq("organization_id", ctx.organization_id)
    .eq("status", "open");
  if (errNegocios) {
    throw new ApiError(500, "internal_error", undefined, ctx.requestId, errNegocios.message);
  }
  const negociosAbertos = contagemDeAbertos ?? 0;

  // A situação das conexões Google dos excluídos pendentes (0414). O `manager`
  // que a rota exige lê as conexões da organização (policy
  // `calendar_connections_dono_ou_manager_read`); só `status` sai daqui.
  const idsDeConexao = [
    ...new Set(
      lidos
        .filter((c) => c.excluded_at && c.google_connection_id && pendenteNoGoogle(c))
        .map((c) => c.google_connection_id!),
    ),
  ];
  const statusDaConexao = new Map<string, string>();
  if (idsDeConexao.length > 0) {
    const { data: conexoes, error: errConexoes } = await supabase
      .from("calendar_connections")
      .select("id, status")
      .eq("organization_id", ctx.organization_id)
      .in("id", idsDeConexao);
    if (errConexoes) {
      throw new ApiError(500, "internal_error", undefined, ctx.requestId, errConexoes.message);
    }
    for (const k of (conexoes ?? []) as Array<{ id: string; status: string }>) statusDaConexao.set(k.id, k.status);
  }

  const { visiveis, emTransito, travados, apagaveis, orfaos } = classificarCompromissos(lidos, statusDaConexao);

  const agendaBarra = visiveis.length > 0 || emTransito.length > 0 || travados.length > 0;
  if (agendaBarra || negociosAbertos > 0) {
    // A tela monta a frase com `agenda` (quantos, em que situação, e qual abrir);
    // `vinculos` é o texto em pt-BR da auditoria (DeskcommCRM #1925).
    const por_situacao: Record<string, number> = {};
    for (const c of visiveis) por_situacao[c.status] = (por_situacao[c.status] ?? 0) + 1;
    const vinculos: string[] = [];
    if (visiveis.length > 0) vinculos.push(`${visiveis.length} compromisso(s) na agenda`);
    if (emTransito.length > 0) {
      vinculos.push(`${emTransito.length} compromisso(s) excluído(s) ainda pendente(s) no Google`);
    }
    if (travados.length > 0) {
      vinculos.push(`${travados.length} compromisso(s) excluído(s) travado(s) na sincronização com o Google`);
    }
    if (negociosAbertos > 0) vinculos.push(`${negociosAbertos} negócio(s) aberto(s) no funil`);
    const por_tabela: Record<string, number> = {};
    if (agendaBarra) por_tabela.calendar_appointments = visiveis.length + emTransito.length + travados.length;
    if (negociosAbertos > 0) por_tabela.crm_leads = negociosAbertos;
    const agenda = !agendaBarra ? undefined : {
      por_situacao,
      pendentes_no_google: emTransito.length,
      travados_no_google: travados.length,
      // Com um só compromisso visível, a tela abre ele direto na Agenda. Sem
      // visível, abre o primeiro travado: o painel "Sincronização Google" dele
      // mostra o motivo e a saída (resolver o conflito, tentar de novo).
      compromisso_id:
        visiveis.length === 1 ? visiveis[0]!.id : visiveis.length === 0 ? (travados[0]?.id ?? null) : null,
    };
    await audit({
      action: "contact.delete_blocked",
      actorUserId: a.actorUserId,
      organizationId: ctx.organization_id,
      resourceType: "contact",
      resourceId: contactId,
      requestId: ctx.requestId,
      metadata: { ...a.metadataActor, motivo: "vinculo_restrict", vinculos, agenda, apagados: [] },
    });
    throw new ApiError(
      409,
      "state_conflict",
      { vinculos, por_tabela, ...(agenda ? { agenda } : {}) },
      ctx.requestId,
      traduzir("Não foi possível excluir: o contato ainda tem registros vinculados.", ctx.idioma ?? "pt-BR"),
    );
  }

  // A PROVA DAS CONVERSÕES JÁ ENVIADAS (0414). Apagar o compromisso excluído leva
  // `ad_conversion_dispatches` por CASCADE, inclusive o aviso que JÁ chegou ao
  // Google Ads/Meta (`sent_at`). A plataforma guarda a conversão; aqui sumiria o
  // registro de que ela foi mandada. O essencial de cada envio vai para a linha
  // `contact.deleted` (append-only, 5 anos) — nenhum dado do paciente: a tabela
  // não tem nenhum, e só saem id, plataforma, evento, horário e valor.
  //
  // Service role porque a tabela é deny-all para a sessão (RLS sem policy,
  // grants revogados); `organization_id` vem do contexto autenticado, e os ids
  // são os da pré-checagem, já fechados nessa organização. Falha da leitura não
  // autoriza seguir: a prova não volta depois da cascata.
  let conversoesEnviadas: Array<Record<string, unknown>> = [];
  if (apagaveis.length > 0) {
    const { data: envios, error: errEnvios } = await createAdminClient()
      .from("ad_conversion_dispatches")
      .select("id, appointment_id, platform, event_name, sent_at, value_cents, currency")
      .eq("organization_id", ctx.organization_id)
      .in(
        "appointment_id",
        apagaveis.map((c) => c.id),
      )
      .not("sent_at", "is", null);
    if (errEnvios) {
      throw new ApiError(500, "internal_error", undefined, ctx.requestId, errEnvios.message);
    }
    conversoesEnviadas = (envios ?? []) as Array<Record<string, unknown>>;
  }

  // UMA função, UMA transação (issue #1862).
  //
  // Antes eram três DELETE separados: `messages`, depois `conversations`, depois
  // `contacts`. Quando a última chamada era recusada (o gatilho de follow-up
  // devolvia 42501 em quem tem `auth.uid()`), as duas primeiras já estavam
  // gravadas — a ficha ficava na base SEM histórico, e a auditoria do erro saía
  // com `apagados: ["messages","conversations"]` como rastro do estrago.
  //
  // Agora a rota chama `fn_apagar_contato_com_historico` (migration 0340), que
  // apaga as três na ordem certa do RESTRICT dentro de uma transação só: ou sai
  // tudo, ou não sai nada. Desde a 0413, os compromissos já excluídos na Agenda
  // (os `apagaveis` acima) saem na mesma transação, antes do histórico. É `security invoker` — a RLS de quem chama continua
  // valendo, e o filtro de `organization_id` é do banco (argumento + where), não
  // do chamador. Nenhum service role entra aqui.
  let apagou = false;
  try {
    const { data, error: rpcErr } = await supabase.rpc("fn_apagar_contato_com_historico", {
      p_contact_id: contactId,
      p_organization_id: ctx.organization_id,
    });
    throwOnDbError(rpcErr, ctx.requestId, ctx.idioma);
    apagou = data === true;
  } catch (err) {
    // `audit()` é best-effort por doutrina (engole a própria falha e reporta),
    // então registrar aqui não pode trocar o desfecho do erro real.
    //
    // `apagados` fica VAZIO de propósito: numa transação só não existe "chegou
    // até a metade". Ou a ficha saiu com o histórico (aqui seria outro desfecho),
    // ou a transação desfez tudo — e é isso que a linha de auditoria diz.
    await audit({
      action: "contact.delete_blocked",
      actorUserId: a.actorUserId,
      organizationId: ctx.organization_id,
      resourceType: "contact",
      resourceId: contactId,
      requestId: ctx.requestId,
      metadata: { ...a.metadataActor, motivo: "falha_ao_apagar", vinculos: [], apagados: [] },
    });
    throw err;
  }

  if (!apagou) {
    // A ficha existia na pré-checagem e sumiu antes da chamada (outra sessão a
    // apagou, ou a RLS não a deixou ver): o mesmo 404 de sempre.
    throw new ApiError(
      404,
      "not_found",
      undefined,
      ctx.requestId,
      traduzir("Contato não encontrado.", ctx.idioma ?? "pt-BR"),
    );
  }

  await supabase
    .rpc("emit_event", {
      p_event_type: "contact.deleted",
      p_entity_kind: "contact",
      p_entity_id: contactId,
      p_payload: {},
      p_metadata: { request_id: ctx.requestId, ...a.metadataActor },
      p_organization_id: ctx.organization_id,
    })
    .then(({ error }) => {
      if (error) console.error("[contacts.delete] emit_event failed", error.message);
    });

  await audit({
    action: "contact.deleted",
    actorUserId: a.actorUserId,
    organizationId: ctx.organization_id,
    resourceType: "contact",
    resourceId: contactId,
    requestId: ctx.requestId,
    // Os compromissos já excluídos na Agenda que saíram junto (migration 0413).
    // ponytail: é a conta da pré-checagem; um compromisso excluído no mesmo
    // instante, entre ela e a função, sai sem entrar aqui (nem os envios de
    // conversão dele). Fechar a janela pede a leitura dentro da função.
    metadata: {
      ...a.metadataActor,
      compromissos_excluidos_apagados: apagaveis.length,
      compromissos_ids: apagaveis.map((c) => c.id),
      // 0414: excluídos que tinham evento no Google mas nenhuma conexão capaz de
      // retirá-lo. O id do evento fica para alguém achá-lo e apagá-lo à mão.
      compromissos_sem_conexao_no_google: orfaos.map((c) => ({
        id: c.id,
        google_event_id: c.google_event_id,
      })),
      conversoes_enviadas_apagadas: conversoesEnviadas,
    },
  });

  return { id: contactId };
}
