/**
 * O recorte virando linhas — a única peça do módulo de audiência que fala com o
 * banco.
 *
 * Fica separada de `audiencia.ts` (que é o filtro, puro) porque a prévia e o
 * snapshot chamam AS DUAS, e é o par que garante que os dois caminhos vejam o
 * mesmo recorte. Se um dia a prévia e o envio divergirem, a divergência estará
 * aqui, num arquivo só.
 *
 * `organization_id` entra em TODA consulta, explicitamente: o client admin
 * ignora RLS, e é ele que este módulo recebe (a prévia roda numa rota com papel
 * conferido; o snapshot roda no worker, que não tem usuário).
 */
import { contatoEstaOculto } from "@/lib/inbox/contato-oculto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { CAMPANHAS_VIVAS, limiteDeSilencio, usaNegocio, type FiltroDeAudiencia } from "./audiencia";
import { nomeDoContato } from "@/lib/contacts/rotulo-do-contato";
import { recusouMarketing, type CandidatoDaAudiencia } from "./elegibilidade";
import type { CampanhaQuePrende, StatusDaCampanha } from "./tipos";
import { buscaEmLotes } from "@/lib/supabase/em-lotes";

/** Teto de ids que um filtro de negócio devolve antes de virar `in (...)`. */
const TETO_DE_IDS_DE_NEGOCIO = 20_000;

/** Linhas por página. É o `max_rows` do PostgREST: pedir mais devolve isto, calado. */
const PAGINA = 1000;

/**
 * Uma consulta lida INTEIRA, página por página, até `teto` linhas.
 *
 * O PostgREST corta toda resposta em 1.000 linhas sem avisar: um `.limit(20000)`
 * devolve 1.000. Só página VAZIA prova o fim (página curta não prova, se o
 * `max_rows` do banco for menor que a página). Quem chama garante a ordem.
 */
async function lerTudo<T>(
  oQue: string,
  pagina: (de: number, ate: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
  teto: number = Number.POSITIVE_INFINITY,
): Promise<T[]> {
  const linhas: T[] = [];
  for (let de = 0; de < teto; de += PAGINA) {
    const { data, error } = await pagina(de, Math.min(de + PAGINA, teto) - 1);
    if (error) throw new Error(`audiência: ${oQue} — ${error.message}`);
    const lote = (data ?? []) as T[];
    if (lote.length === 0) break;
    linhas.push(...lote);
  }
  return linhas;
}

const COLUNAS_DO_CONTATO =
  "id, name, display_name, phone_number, is_blocked, is_anonymized, inbox_hidden_at, consent, created_at";

interface LinhaDeContato {
  id: string;
  /** Só para ordenar o que foi lido em lotes; não sai do módulo. */
  created_at?: string | null;
  name: string | null;
  display_name: string | null;
  phone_number: string | null;
  is_blocked: boolean;
  is_anonymized: boolean;
  inbox_hidden_at?: string | null;
  consent: unknown;
}

export async function buscarCandidatos(
  admin: SupabaseClient,
  entrada: { organizationId: string; filtro: FiltroDeAudiencia; agora: Date },
): Promise<CandidatoDaAudiencia[]> {
  const { organizationId, filtro, agora } = entrada;

  // ─── Os contatos que têm negócio no recorte ───
  // Consulta separada, e não `join` embutido do PostgREST: o mesmo contato tem N
  // negócios, e o embed devolveria o contato N vezes — contagem de prévia
  // inflada, que é exatamente o número que o operador confere antes de apertar.
  let idsPorNegocio: string[] | null = null;
  if (usaNegocio(filtro)) {
    // PAGINADO: `.limit(20000)` devolvia 1.000 negócios, e o recorte por funil
    // numa organização maior saía com um pedaço arbitrário dos contatos.
    const negocios = await lerTudo<{ contact_id: string }>(
      "negócios",
      (de, ate) => {
        let q = admin
          .from("crm_leads")
          .select("contact_id")
          .eq("organization_id", organizationId)
          .not("contact_id", "is", null);
        if (filtro.funis.length > 0) q = q.in("pipeline_id", filtro.funis);
        if (filtro.etapas.length > 0) q = q.in("stage_id", filtro.etapas);
        if (filtro.responsaveis.length > 0) q = q.in("owner_user_id", filtro.responsaveis);
        if (filtro.situacoes_do_negocio.length > 0) q = q.in("status", filtro.situacoes_do_negocio);
        return q.order("id").range(de, ate);
      },
      TETO_DE_IDS_DE_NEGOCIO,
    );
    idsPorNegocio = [...new Set(negocios.map((l) => l.contact_id))];
    // Recorte de negócio que não achou ninguém é recorte vazio, não recorte
    // ausente: seguir sem o `in` devolveria a organização inteira.
    if (idsPorNegocio.length === 0) return [];
  }

  // Uma FÁBRICA, e não a consulta pronta: ela é montada uma vez por lote de ids
  // (recorte por negócio) ou uma vez por página (sem recorte por negócio), e o
  // builder do supabase-js acumula os filtros.
  const contatosDoRecorte = () => {
    let consulta = admin
      .from("contacts")
      .select(COLUNAS_DO_CONTATO)
      .eq("organization_id", organizationId)
      // Cadastro mesclado é fantasma: quem responde é o sobrevivente.
      .is("is_merged_into", null)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });

    if (filtro.com_todas_tags.length > 0) consulta = consulta.contains("tags", filtro.com_todas_tags);
    if (filtro.com_alguma_tag.length > 0) consulta = consulta.overlaps("tags", filtro.com_alguma_tag);
    if (filtro.sem_tags.length > 0) {
      consulta = consulta.not("tags", "ov", `{${filtro.sem_tags.map(citar).join(",")}}`);
    }
    if (filtro.origens.length > 0) consulta = consulta.in("source", filtro.origens);
    if (filtro.sem_interacao_ha_dias !== null) {
      const limite = limiteDeSilencio(filtro.sem_interacao_ha_dias, agora).toISOString();
      // Quem nunca interagiu ENTRA no recorte de silêncio: `last_activity_at` nulo
      // é o silêncio mais longo que existe, e deixá-lo de fora tiraria justamente
      // a lista fria — que é o caso de uso principal da campanha.
      consulta = consulta.or(`last_activity_at.is.null,last_activity_at.lt.${limite}`);
    }
    if (filtro.com_interacao_ha_dias !== null) {
      consulta = consulta.gte(
        "last_activity_at",
        limiteDeSilencio(filtro.com_interacao_ha_dias, agora).toISOString(),
      );
    }
    if (filtro.cadastrado_de) consulta = consulta.gte("created_at", filtro.cadastrado_de);
    if (filtro.cadastrado_ate) consulta = consulta.lte("created_at", filtro.cadastrado_ate);
    if (filtro.excluir_contatos.length > 0) {
      consulta = consulta.not("id", "in", `(${filtro.excluir_contatos.join(",")})`);
    }

    return consulta;
  };

  let linhas: LinhaDeContato[];
  if (idsPorNegocio) {
    // EM LOTES: com centenas de ids num `.in()` só, o header da resposta passa
    // de 16 KB e o pedido falha (`lib/supabase/em-lotes.ts`). A prévia da
    // campanha ficava 7 s parada e caía em erro ao escolher o funil principal.
    // Cada lote traz no máximo 300 contatos; a ordem e o limite da campanha são
    // aplicados DEPOIS de juntar, senão o corte seria por lote.
    const { data, error } = await buscaEmLotes<LinhaDeContato>(idsPorNegocio, async (lote) => {
      const r = await contatosDoRecorte().in("id", lote);
      return { data: (r.data ?? null) as unknown as LinhaDeContato[] | null, error: r.error };
    });
    if (error) throw new Error(`audiência: contatos — ${error.message}`);
    linhas = data.sort(maisAntigoPrimeiro).slice(0, filtro.limite);
  } else {
    // PAGINADO: `.limit(5000)` devolvia 1.000 contatos.
    linhas = await lerTudo<LinhaDeContato>(
      "contatos",
      (de, ate) => contatosDoRecorte().range(de, ate),
      filtro.limite,
    );
  }

  // ─── Os incluídos à mão ───
  // Entram mesmo fora do recorte, e por isso vêm em consulta própria; os vetos
  // por pessoa continuam valendo para eles (incluir à mão não fura opt-out).
  const jaTem = new Set(linhas.map((l) => l.id));
  const faltam = filtro.incluir_contatos.filter((id) => !jaTem.has(id));
  if (faltam.length > 0) {
    const { data: extras, error: erroExtras } = await buscaEmLotes<LinhaDeContato>(faltam, async (lote) => {
      const r = await admin
        .from("contacts")
        .select(COLUNAS_DO_CONTATO)
        .eq("organization_id", organizationId)
        .in("id", lote);
      return { data: (r.data ?? null) as unknown as LinhaDeContato[] | null, error: r.error };
    });
    if (erroExtras) throw new Error(`audiência: incluídos — ${erroExtras.message}`);
    linhas.push(...extras);
  }

  return linhas.map((l) => ({
    contactId: l.id,
    nome: nomeDoContato(l),
    telefone: l.phone_number,
    bloqueado: l.is_blocked,
    anonimizado: l.is_anonymized,
    oculto: contatoEstaOculto(l),
    recusouMarketing: recusouMarketing(l.consent),
  }));
}


/**
 * Quem já está em campanha VIVA desta organização.
 *
 * Opcionalmente ignora uma campanha (a que está sendo preparada): sem isso, uma
 * preparação repetida excluiria como "já em campanha" os destinatários que ela
 * mesma gravou na tentativa anterior.
 */
export async function contatosJaEmCampanha(
  admin: SupabaseClient,
  organizationId: string,
  exceto?: string,
): Promise<Set<string>> {
  const presos = await campanhasQuePrendem(admin, organizationId, { exceto });
  return new Set(presos.keys());
}

/**
 * Quem prende cada contato — a MESMA conta de `contatosJaEmCampanha`, com o
 * nome e o estado da campanha, para a legenda dizer QUAL é (upstream #5445).
 *
 * `contactIds` limita a leitura à página que a tela mostra (lista de
 * destinatários); sem ele, a conta é da organização inteira, como antes.
 */
export async function campanhasQuePrendem(
  admin: SupabaseClient,
  organizationId: string,
  opts: { exceto?: string; contactIds?: readonly string[] } = {},
): Promise<Map<string, CampanhaQuePrende>> {
  const presos = new Map<string, CampanhaQuePrende>();
  if (opts.contactIds && opts.contactIds.length === 0) return presos;

  let vivas = admin
    .from("campaigns")
    .select("id, name, status")
    .eq("organization_id", organizationId)
    .in("status", CAMPANHAS_VIVAS);
  if (opts.exceto) vivas = vivas.neq("id", opts.exceto);
  const { data: campanhas, error } = await vivas;
  if (error) throw new Error(`audiência: campanhas vivas — ${error.message}`);
  const porId = new Map(
    ((campanhas ?? []) as Array<{ id: string; name: string; status: StatusDaCampanha }>).map((c) => [c.id, c]),
  );
  if (porId.size === 0) return presos;

  // PAGINADO: sem as páginas, acima de 1.000 destinatários nas campanhas vivas
  // este conjunto voltava incompleto, e quem já estava em outra campanha podia
  // entrar de novo na que está sendo preparada. `id` desempata a ordem, senão a
  // página seguinte não é determinística.
  const destinos = await lerTudo<{ contact_id: string; campaign_id: string }>("comprometidos", (de, ate) => {
    let q = admin
      .from("campaign_recipients")
      .select("contact_id, campaign_id, created_at")
      .eq("organization_id", organizationId)
      .in("campaign_id", [...porId.keys()])
      // Quem entrou primeiro é quem prende: a legenda nomeia sempre a mesma.
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });
    if (opts.contactIds) q = q.in("contact_id", [...opts.contactIds]);
    return q.range(de, ate);
  });

  for (const linha of destinos) {
    if (presos.has(linha.contact_id)) continue;
    const campanha = porId.get(linha.campaign_id);
    if (!campanha) continue;
    presos.set(linha.contact_id, { id: campanha.id, nome: campanha.name, status: campanha.status });
  }
  return presos;
}

/** A ordem do recorte: cadastro mais antigo primeiro, `id` desempata. */
function maisAntigoPrimeiro(a: LinhaDeContato, b: LinhaDeContato): number {
  const ca = a.created_at ? Date.parse(a.created_at) : 0;
  const cb = b.created_at ? Date.parse(b.created_at) : 0;
  if (ca !== cb) return ca - cb;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Quem JÁ RECEBEU alguma destas campanhas (`sent_at` carimbado).
 *
 * Paginado: uma campanha tem até 5.000 destinatários e o PostgREST corta toda
 * resposta em `max_rows` (1.000) sem avisar — sem as páginas, a cópia voltaria
 * a falar com quem recebeu a original depois do milésimo.
 */
export async function contatosQueReceberam(
  admin: SupabaseClient,
  organizationId: string,
  campanhaIds: readonly string[],
): Promise<Set<string>> {
  const ids = new Set<string>();
  if (campanhaIds.length === 0) return ids;
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await admin
      .from("campaign_recipients")
      .select("contact_id")
      .eq("organization_id", organizationId)
      .in("campaign_id", [...campanhaIds])
      .not("sent_at", "is", null)
      .order("id")
      .range(de, de + PAGINA - 1);
    if (error) throw new Error(`audiência: já receberam — ${error.message}`);
    for (const linha of (data ?? []) as { contact_id: string }[]) ids.add(linha.contact_id);
    if (!data || data.length < PAGINA) return ids;
  }
}

/** Aspas para o literal de array do Postgres — etiqueta com vírgula quebraria o `{a,b}`. */
function citar(valor: string): string {
  return `"${valor.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}
