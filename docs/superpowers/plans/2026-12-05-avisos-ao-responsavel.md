# Avisos ao responsável pelo WhatsApp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quando a IA abre um caso, o paciente pede uma pessoa ou um caso fica parado, o CRM escolhe um responsável por assunto, cria uma tarefa para ele e o avisa no WhatsApp pelo número da clínica. A Central só guarda o que não foi entregue.

**Architecture:** Um consumidor novo do `event_log` (`lib/avisos-ao-responsavel/handler.ts`), registrado por último, ouve `ai.case_opened`, `ai.case_closed`, `central.aviso_criado` e `ai.handoff_resolved`. Ele chama um motor de SQL puro (`motor.ts`, sobre `Queryable`). O motor grava a tarefa, grava o aviso na fila `avisos_ao_responsavel` e entrega pelo adaptador do canal, passando pelas portas de ritmo. O cron de caso parado, que roda de hora em hora, também esvazia os pendentes e fecha a tarefa do handoff que a equipe já respondeu. A ingestão do WhatsApp ignora os números de aviso da equipe.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Supabase/Postgres 15 (RLS), `pg` (pool de serviço), Zod, Vitest (unit e `test:db`), Playwright (e2e), shadcn/ui.

**Spec:** `docs/superpowers/specs/2026-12-05-avisos-ao-responsavel-design.md`

## Global Constraints

Valem para toda tarefa. Os textos entre aspas são da spec, copiados ao pé da letra.

- **Mensagem do caso novo** (exatamente estas 4 linhas): `Atendimento para você (<Assunto>)` / `<título do caso>` / `Paciente: <primeiro nome>` / `Abrir: https://crm.<domínio>/app/ai/cases?caso=<id>`.
- **Mensagem do handoff:** `Um paciente pediu para falar com uma pessoa` / `Paciente: <primeiro nome>` / `Abrir: <link da conversa no Inbox>`.
- **Mensagem do lembrete:** `Lembrete (2 de 3): o atendimento "Pedido de receita e exames…" espera sua decisão há 2 dias.` / `Abrir: https://crm.<domínio>/app/ai/cases?caso=<id>`.
- "Só o primeiro nome do paciente e o título do caso; nunca o resumo nem o histórico."
- **Como a tarefa fecha:** resolvido/escalado → `done`; encerrado sem avisar (`cancelled`) → `cancelled`; esperando info do cliente → continua aberta. "Concluir a tarefa na tela de Tarefas **não** fecha o caso."
- **Tarefa do handoff:** "fecha quando alguém da equipe envia a primeira mensagem nessa conversa ou quando a conversa volta para a IA."
- **Ritmo do lembrete:** o de hoje, sem mudança (`organizations.lembrete_caso_intervalo_horas` = 24, `lembrete_caso_teto` = 3).
- **Central:** "o que foi entregue no WhatsApp sai da Central; o que não foi, fica nela como hoje." "Caso novo não tem aviso na Central hoje e continua não tendo."
- **Janela:** "O envio passa pelas mesmas portas de ritmo do canal (1 mensagem a cada 1,2 s + variação; janela do canal, hoje 7h–22h). Fora da janela, o aviso espera e sai na abertura da janela. A tarefa é criada na hora, sempre."
- **Ingestão:** "Os dois caminhos da ingestão ignoram os números de WhatsApp de aviso da equipe da organização." O texto de ajuda da tela diz que quem cadastrar o próprio número não consegue mais testar a clínica como paciente com ele.
- **Passo "Avisar a equipe":** sai da paleta; fluxos publicados não quebram (o tipo é aceito e só avança); no editor aparece "Avisar a equipe (desativado)"; os avisos abertos desse tipo são resolvidos uma vez, na atualização.
- **Rótulos de tela:** "WhatsApp para avisos", "Quem resolve cada assunto", "Pedido de atendente e o que não tiver dono", "sem WhatsApp: não recebe aviso no celular", "Responsável: <nome>", "avisado às 14h02", "Abrir atendimento" / "Abrir conversa".
- **Assunto novo:** `clinico` = "Clínico"; a frase para a IA é "receita, pedido ou resultado de exame, dúvida sobre sintoma, doença ou tratamento". O fail-safe de afirmação clínica abre o caso já como Clínico.
- **Envio:** **nunca** `sendMessageHandler`, porque ele cria conversa e mensagem.
- **Doutrina do repo** (CLAUDE.md): tripla de migration (arquivo + apêndice idempotente no `baseline.sql` + linha no MANIFEST). Policy `tenant_isolation_<tabela>_all` via `fn_user_org_ids()`. Revogar `execute` de `public` e `anon` em toda função nova. Service role filtra `organization_id` à mão em toda query. Trigger nunca faz HTTP. Toda mutação é auditada (cron só quando houve efeito). Zod em toda entrada externa. Texto de tela passa por `t()` e ganha entrada em espanhol em `lib/i18n/dicionario.ts` (chave duplicada é erro de TS). Vocabulário aberto usa constante compartilhada. **Nenhum nome de provider fora de `lib/channels/` e `lib/waha/`** (`pnpm lint:channels`): fale com o canal por `getAdapter`, `capabilitiesOf`, `resolveSessionRef` e `CHANNEL_SESSION_REF_COLUMNS`. Nada de `console.log`.
- **Comandos da DoD:** `NODE_OPTIONS=--max-old-space-size=6144 pnpm typecheck`, `pnpm lint`, `pnpm lint:channels`, `pnpm test:unit` (sem caminho; o exit code é a autoridade), `pnpm test:db`, `pnpm test:e2e`. Mais a porta na navegação (nenhuma tela nova: Equipe, Distribuição, Atendimentos e Tarefas já existem) e o Living System Checklist no corpo do PR.
- **Fora do escopo:** responder ao paciente pelo WhatsApp do responsável; folga e horário do responsável; a IA escolher a pessoa; mudar a fila e o rodízio de conversas.

**Decisões do plano** (onde a spec silencia ou se contradiz; a mais simples que a respeita):

1. **Decisão do plano:** a migration é `20261205120000_0456_avisos_ao_responsavel.sql`. Confira o número antes de criar: `ls supabase/migrations/ | grep -oE '_[0-9]{4}_' | tr -d _ | sort -n | tail -1` (era `0455`). Se outro PR tiver levado o 0456, use o seguinte e troque o número em todo o plano.
2. **Decisão do plano:** `avisos_ao_responsavel` ganha, além das colunas da spec:
   - `conversation_id` (→ `conversations`, `on delete set null`): por onde sai o WhatsApp e para onde aponta o link do handoff;
   - `proxima_tentativa_em` (`not null default now()`): agenda a espera da janela e a nova tentativa, e serve de reserva de 10 min contra envio duplo;
   - `created_at` e `updated_at`;
   - `unique (organization_id, origem, origem_id)`, que é a idempotência.

   **O texto da mensagem não é guardado.** Ele é remontado na hora do envio, para a anonimização LGPD valer também para o que ainda está na fila. `erro` guarda só código, nunca texto livre.
3. **Decisão do plano:** nas duas tabelas novas, `authenticated` só tem `select`; `service_role` tem tudo. Quem escreve é o servidor (admin client ou pool) depois de conferir o papel. A policy `for all` existe pela doutrina, mas o privilégio é que barra a escrita.
4. **Decisão do plano:** não existe evento drenável de "primeira mensagem da equipe": `message.sending` e `message.sent` nascem `done` em `fn_event_log_e_registro` e nunca são drenados. Então:
   - a tarefa do handoff fecha **na hora** por `ai.handoff_resolved` (a conversa voltou para a IA);
   - ela fecha **em até 1 h** pela varredura do cron de hora em hora, quando existe mensagem `outbound` da equipe (`sent_by_user_id` preenchido ou `sent_via in ('user','external_device')`) depois do aviso.
5. **Decisão do plano:** só `central.aviso_criado` com `kind='handoff'` e `ref_kind='contact'` (o de `performHumanHandoff`) aciona o fluxo de handoff. O alerta de urgência (`ref_kind='conversation'`) continua só na Central.
   - A conversa usada é a do contato com o `last_handoff_at` mais recente.
   - A tarefa do handoff tem título fixo (`TITULO_DO_HANDOFF`, sem dado do paciente), prazo de 24 h e liga só o contato.
   - O lembrete não cria tarefa nova: aponta para a tarefa do caso.
6. **Decisão do plano:** o aviso só sai por canal cuja capability manda texto livre sem modelo (`canSend && iaResponde && !requiresTemplates`, hoje só o WhatsApp não oficial).
   - Os outros canais terminam em `falhou` com erro `canal_sem_suporte` e ficam na Central.
   - Canal fora de `WORKING`, ou arquivado, é falha transitória (`canal_desconectado`).
   - O envio usa `getAdapter(provider)`: primeiro `isConfigured()`, depois `resolveRecipient({ phoneNumber })`, depois `send({ kind: "text" })`. Assim nenhum arquivo novo nomeia provider.
7. **Decisão do plano:** a linha de Atendimentos diz o estado real da fila: "avisado às {hora}" / "não avisado: sem WhatsApp" / "aviso na fila do WhatsApp" / "não avisado: o WhatsApp falhou". O exemplo da spec ("aviso na Central: sem WhatsApp") seria falso para caso novo, que pela §4 não tem aviso na Central.
8. **Decisão do plano:** "Quem resolve cada assunto" é editado por quem passa em `podeAdministrarEmpresa`, a mesma régua do lembrete ao lado. O campo "WhatsApp para avisos" em Equipe é editado por `manager` ou acima, como a spec pede, numa rota PATCH nova que grava pelo admin client: a policy de UPDATE de `user_organizations` é só de `admin`.
9. **Decisão do plano:** a tarefa copia o título do caso (pede a spec), mas `crm_tasks` está fora da cascata LGPD. Então um gatilho faz o título da tarefa acompanhar o do caso. A anonimização já reescreve `agent_cases.title`, e o gatilho leva o novo título à tarefa.
10. **Decisão do plano:** "Avisar a equipe" fica inerte.
    - Saem o efeito do motor, o adaptador `avisarEquipe`, a interface `AvisoParaEquipe`, o carimbo `aviso_equipe` e a checagem de publicação.
    - A paleta filtra o tipo. O rótulo vira "Avisar a equipe (desativado)" e o formulário vira uma nota.
    - Ficam o som e o push do kind `followup_notify_team` e o histórico legível dos eventos antigos.
    - A migration resolve os abertos: `update agent_inbox_items set status='resolved', resolved_at=now() where kind='followup_notify_team' and status in ('open','ack')`.
11. **Decisão do plano:** o ritmo usa `decidePacing({ resposta: true })` e `recordSend({ resposta: true })`, como `aviso-fora-do-horario.ts`.
    - O aviso à equipe não gasta o teto diário de prospecção, que é de 20/dia num número sem `number_activated_at`.
    - Sem janela de resposta própria, vale a janela do número (7h–22h).
    - `waitMs` de até 5 s é esperado no próprio processo; acima disso, o aviso é reagendado.
    - Sem ritmo legível, o aviso não sai e volta em 1 h.
12. **Decisão do plano:** no lembrete, **N** é a contagem de avisos `case_stale` do caso desde `coalesce(espera_desde, opened_at)` até o aviso atual. O **teto** vem de `organizations.lembrete_caso_teto`. **Há quanto tempo** é contado a partir de `coalesce(espera_desde, opened_at)`.
13. **Decisão do plano:** a ingestão compara só com membros não revogados. Se a leitura falhar, ou se não houver telefone, a mensagem passa: descartar paciente é pior que deixar passar um "ok".
14. **Decisão do plano:** `registraAtividadeDaTarefa` aceita `actorUserId: null`, gravado como `{ type: "webhook_source", id: "sistema" }`. A tarefa do sistema audita `crm_task.created` e `crm_task.updated` sem ator.
15. **Decisão do plano:** códigos de auditoria novos:
    - `team.whatsapp_avisos_changed`: o metadata diz só `preenchido`, nunca o número;
    - `ai.responsaveis_por_assunto_configurados`;
    - `ai.aviso_ao_responsavel_entregue`.
16. **Decisão da Memória central (06/12), sobre a contradição do Self-Review:** vale a doutrina — o fragmento é `exige_acao`, com o bloco `## Requer atenção`, porque o passo "Avisar a equipe" deixa de avisar. O rótulo da tela de Distribuição virou "sem WhatsApp: não recebe aviso no celular", verdadeiro para caso novo, pedido de atendente e lembrete.
17. **Decisão do plano:** a tarefa nasce com `priority='high'`, `status='pending'`, `due_date=agora+24h`, `assigned_to`=responsável, `created_by=null`, `case_id` ou `aviso_id`, `lead_id` do caso e `contact_id` da conversa. Os dois ids são relidos filtrando a organização.
18. **Decisão do plano:** se a origem já terminou quando o aviso ia sair (caso fechado, aviso da Central resolvido), o aviso termina `falhou` com erro `origem_encerrada` e nada é enviado. Atendimentos não mostra rótulo para esse estado.
19. **Decisão do plano:** pode ser responsável qualquer membro não revogado com papel `agent`, `manager` ou `admin`, a mesma régua de `loadChannelRoutingSettings`. A restrição por número segue `loadEligibleAttendants`: sem policy não há restrição, e policy sem ninguém não deixa ninguém.
20. **Decisão do plano:** o WhatsApp ao responsável sai em português, com os textos da spec, mesmo em organização configurada em espanhol. Traduzir mensagem de canal fica fora do escopo.

## Review Focus

1. **O mesmo evento chega duas vezes, ou o dreno e o cron rodam ao mesmo tempo.** Esperado: uma tarefa e um WhatsApp por origem, nunca dois. Teste em Task 4: "o mesmo evento duas vezes, e duas execuções ao mesmo tempo, dão uma tarefa e um WhatsApp".
2. **O WhatsApp não sai** (sem número, fora da janela, número da clínica caído, 3 falhas). Esperado: o aviso da Central fica aberto, o pendente sai na abertura da janela e nada some calado. Testes em Task 4: "fora da janela…", "número da clínica desconectado…", "envio que falha 3 vezes…", "sem WhatsApp…".
3. **Destinatário errado.** O dono do assunto não enxerga o número (restrição por canal), não é membro desta organização, ou a policy está vazia. Esperado: cai no padrão e, depois, em ninguém (fica como hoje); nunca vai para fora da organização. Testes em Task 4: "responsável que não enxerga o número…" e "dono que não é membro desta organização é ignorado".
4. **O "ok" do responsável e o eco do próprio envio.** Esperado: não viram contato, conversa nem turno da IA, e paciente de verdade continua entrando. Teste em Task 6: `lib/waha/ingest-numero-da-equipe.test.ts`.
5. **Vazamento LGPD.** O resumo ou o bloqueio no WhatsApp; o título da tarefa sobrevivendo à anonimização. Esperado: só título e primeiro nome, e a tarefa anonimizada junto com o caso. Testes em Task 4 ("o WhatsApp nunca leva o resumo nem o bloqueio") e em Task 1 ("o título da tarefa acompanha o do caso").

---

## Mapa de arquivos

| Arquivo | Responsabilidade | Tarefa |
|---|---|---|
| `supabase/migrations/20261205120000_0456_avisos_ao_responsavel.sql` | schema novo + data fix do `followup_notify_team` | 1 |
| `supabase/baseline.sql` (apêndice) | o mesmo, idempotente, para o kit self-host | 1 |
| `supabase/migrations/MANIFEST.md` | linha da 0456 | 1 |
| `lib/avisos-ao-responsavel/regras.ts` | vocabulário (Task 1) + regras puras e textos (Task 3) | 1, 3 |
| `lib/ai/case-copy.ts`, `lib/agent-engine/agent/inbound-turn.ts` | assunto Clínico e fail-safe | 2 |
| `lib/avisos-ao-responsavel/motor.ts` | SQL: escolher, gravar tarefa, fila, entregar, fechar | 4, 5 |
| `lib/avisos-ao-responsavel/handler.ts` | consumidor do `event_log`, deps de produção, rodada de hora em hora | 5 |
| `lib/event-log/register-handlers.ts`, `app/api/v1/cron/case-stale-watcher/route.ts` | fiação | 5 |
| `lib/tarefas/atividade.ts` | ator de sistema | 5 |
| `lib/avisos-ao-responsavel/numero-da-equipe.ts`, `lib/waha/ingest.ts` | ingestão ignora a equipe | 6 |
| `lib/followup/*`, `app/app/ai/followups/[id]/_components/*` | "Avisar a equipe" inerte | 7 |
| `app/api/v1/team/[user_id]/whatsapp-avisos/route.ts`, `app/app/team/_components/*`, `app/actions/settings/salvarResponsaveisPorAssunto.ts`, `app/app/settings/atendimento/*` | telas de configuração | 8 |
| `lib/escalacao/chamados.ts`, `lib/avisos-ao-responsavel/na-lista.ts`, `app/app/ai/cases/_components/CaseList.tsx`, `app/api/v1/tasks/*`, `app/app/tasks/_components/ListaDeTarefas.tsx` | Atendimentos e Tarefas | 9 |
| `tests/e2e/avisos-ao-responsavel.spec.ts`, `.changes/`, `docs/architecture/`, `docs/testing/user-journey-map.md` | prova pela tela e registro | 10 |

---

### Task 1: Schema (tabelas, colunas, gatilho do título e data fix)

**Files:**
- Create: `supabase/migrations/20261205120000_0456_avisos_ao_responsavel.sql`
- Create: `lib/avisos-ao-responsavel/regras.ts`
- Modify: `supabase/baseline.sql` (acrescentar o bloco no fim do arquivo)
- Modify: `supabase/migrations/MANIFEST.md` (uma linha no fim da tabela)
- Modify: `lib/database.types.ts` (`user_organizations` e `agent_cases`: Row, Insert e Update)
- Modify: `tests/invariants/vocabulario-banco-x-typescript.test.ts` (dois pares no array `PARES`, antes do `];` da linha ~396)
- Test: `tests/invariants/avisos-ao-responsavel-schema.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces (SQL):
  - `user_organizations.whatsapp_avisos text` (só dígitos, 10–15);
  - `agent_cases.responsavel_user_id uuid`;
  - `crm_tasks.case_id uuid` e `crm_tasks.aviso_id uuid` (únicos quando não nulos);
  - tabela `responsaveis_por_assunto (id, organization_id, assunto, user_id, created_at, updated_at)`;
  - tabela `avisos_ao_responsavel (id, organization_id, origem, origem_id, responsavel_user_id, tarefa_id, conversation_id, status, tentativas, proxima_tentativa_em, enviado_em, erro, created_at, updated_at)`;
  - gatilho `trg_tarefa_acompanha_titulo_do_caso`.
- Produces (TS, `lib/avisos-ao-responsavel/regras.ts`):
  - `export const ASSUNTO_PADRAO = "padrao"`;
  - `export const ORIGENS_DO_AVISO = ["caso","handoff","lembrete"] as const` e `export type OrigemDoAviso`;
  - `export const SITUACOES_DO_AVISO = ["pendente","enviado","sem_whatsapp","falhou"] as const` e `export type SituacaoDoAviso`.

- [ ] **Step 1: Escrever o invariante que falha**

Crie `tests/invariants/avisos-ao-responsavel-schema.test.ts`:

```ts
/**
 * Avisos ao responsável (migration 0456) — o que o schema garante.
 *
 * - isolamento entre duas organizações nas duas tabelas novas;
 * - authenticated só lê; anon nem lê;
 * - um responsável por assunto; uma tarefa por caso e uma por aviso (idempotência);
 * - o WhatsApp de aviso é só dígitos;
 * - LGPD: o título da tarefa acompanha o do caso (a anonimização reescreve o caso);
 * - a função do gatilho não é alcançável pela REST.
 */
import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 3,
});
afterAll(() => pool.end());

const ORG = randomUUID();
const OUTRA = randomUUID();
const ADMIN = randomUUID();
const ADMIN_DA_OUTRA = randomUUID();
const CANAL = randomUUID();
const CONTATO = randomUUID();
const CONVERSA = randomUUID();

async function como<T extends pg.QueryResultRow>(uid: string, sql: string, params: unknown[] = []) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ sub: uid, role: "authenticated", aal: "aal1" }),
    ]);
    const r = await c.query<T>(sql, params);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}

async function comoAnon(sql: string) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("set local role anon");
    return await c.query(sql);
  } finally {
    await c.query("rollback");
    c.release();
  }
}

async function novoCaso(): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_cases(organization_id, conversation_id, title, summary, blocker, kind)
     values ($1, $2, 'Pedido de receita', 'resumo', 'bloqueio', 'clinico') returning id`,
    [ORG, CONVERSA],
  );
  return rows[0]!.id;
}

beforeAll(async () => {
  for (const [id, nome] of [
    [ORG, "Avisos"],
    [OUTRA, "Outra"],
  ]) {
    await pool.query(
      "insert into organizations(id,slug,legal_name,display_name) values($1::uuid,$1::text,$2,$2)",
      [id, nome],
    );
  }
  for (const [uid, org] of [
    [ADMIN, ORG],
    [ADMIN_DA_OUTRA, OUTRA],
  ]) {
    await pool.query("insert into auth.users(id,email) values($1,$2)", [uid, `${uid}@avisos.test`]);
    await pool.query(
      "insert into user_organizations(user_id,organization_id,role,accepted_at) values($1,$2,'admin',now())",
      [uid, org],
    );
    await pool.query(
      "insert into responsaveis_por_assunto(organization_id, assunto, user_id) values ($1, 'padrao', $2)",
      [org, uid],
    );
    await pool.query(
      `insert into avisos_ao_responsavel(organization_id, origem, origem_id, responsavel_user_id, status)
       values ($1, 'caso', $2, $3, 'sem_whatsapp')`,
      [org, randomUUID(), uid],
    );
  }
  await pool.query(
    `insert into channel_sessions(id, organization_id, provider, waha_session_name, status, webhook_secret_encrypted)
     values ($1, $2, 'waha', $3, 'WORKING', '\\x00'::bytea)`,
    [CANAL, ORG, `avisos-${CANAL.slice(0, 8)}`],
  );
  await pool.query(
    "insert into contacts(id, organization_id, name, phone_number) values ($1, $2, 'Vagner Fictício', '+5527990009901')",
    [CONTATO, ORG],
  );
  await pool.query(
    `insert into conversations(id, organization_id, contact_id, channel_session_id, status, is_group)
     values ($1, $2, $3, $4, 'open', false)`,
    [CONVERSA, ORG, CONTATO, CANAL],
  );
});

describe("avisos ao responsável — schema (0456)", () => {
  it("cada organização só lê as próprias linhas nas duas tabelas novas", async () => {
    for (const tabela of ["responsaveis_por_assunto", "avisos_ao_responsavel"]) {
      const { rows } = await como<{ organization_id: string }>(ADMIN, `select organization_id from ${tabela}`);
      expect(rows.length, `${tabela}: a própria linha sumiu`).toBeGreaterThan(0);
      expect(new Set(rows.map((r) => r.organization_id)), `${tabela} vazou outra organização`).toEqual(new Set([ORG]));
    }
  });

  it("authenticated não escreve nas tabelas novas — quem escreve é o servidor", async () => {
    await expect(
      como(ADMIN, "insert into responsaveis_por_assunto(organization_id, assunto, user_id) values ($1, 'clinico', $2)", [ORG, ADMIN]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      como(ADMIN, "update avisos_ao_responsavel set status = 'enviado' where organization_id = $1", [ORG]),
    ).rejects.toThrow(/permission denied/);
  });

  it("anon não lê a fila de avisos", async () => {
    await expect(comoAnon("select 1 from avisos_ao_responsavel")).rejects.toThrow(/permission denied/);
  });

  it("um responsável por assunto em cada organização", async () => {
    await expect(
      pool.query("insert into responsaveis_por_assunto(organization_id, assunto, user_id) values ($1, 'padrao', $2)", [ORG, ADMIN]),
    ).rejects.toMatchObject({ code: "23505" });
  });

  it("uma tarefa por caso e uma por aviso; tarefa solta continua livre", async () => {
    const caso = await novoCaso();
    await pool.query("insert into crm_tasks(organization_id, title, case_id) values ($1, 'A', $2)", [ORG, caso]);
    await expect(
      pool.query("insert into crm_tasks(organization_id, title, case_id) values ($1, 'B', $2)", [ORG, caso]),
    ).rejects.toMatchObject({ code: "23505" });
    const { rows } = await pool.query<{ id: string }>(
      `insert into agent_inbox_items(organization_id, kind, severity, title, ref_kind, ref_id)
       values ($1, 'handoff', 'critical', 'Pediu uma pessoa', 'contact', $2) returning id`,
      [ORG, CONTATO],
    );
    await pool.query("insert into crm_tasks(organization_id, title, aviso_id) values ($1, 'H', $2)", [ORG, rows[0]!.id]);
    await expect(
      pool.query("insert into crm_tasks(organization_id, title, aviso_id) values ($1, 'H2', $2)", [ORG, rows[0]!.id]),
    ).rejects.toMatchObject({ code: "23505" });
    await pool.query("insert into crm_tasks(organization_id, title) values ($1, 'solta 1'), ($1, 'solta 2')", [ORG]);
  });

  it("o WhatsApp de aviso é só dígitos", async () => {
    await expect(
      pool.query("update user_organizations set whatsapp_avisos = '(27) 99000-2201' where user_id = $1", [ADMIN]),
    ).rejects.toMatchObject({ code: "23514" });
    await pool.query("update user_organizations set whatsapp_avisos = '5527990002201' where user_id = $1", [ADMIN]);
  });

  it("o título da tarefa acompanha o do caso — anonimizar o caso anonimiza a tarefa", async () => {
    const caso = await novoCaso();
    const { rows } = await pool.query<{ id: string }>(
      "insert into crm_tasks(organization_id, title, case_id) values ($1, 'Pedido de receita', $2) returning id",
      [ORG, caso],
    );
    await pool.query("update agent_cases set title = 'Cliente Anonimizado #abcd1234' where id = $1", [caso]);
    const { rows: depois } = await pool.query<{ title: string }>("select title from crm_tasks where id = $1", [rows[0]!.id]);
    expect(depois[0]!.title).toBe("Cliente Anonimizado #abcd1234");
  });

  it("a função do gatilho não é alcançável pela REST", async () => {
    for (const papel of ["anon", "authenticated"]) {
      const { rows } = await pool.query<{ pode: boolean }>(
        "select has_function_privilege($1, 'public.fn_tarefa_acompanha_titulo_do_caso()', 'execute') as pode",
        [papel],
      );
      expect(rows[0]!.pode, papel).toBe(false);
    }
  });
});
```

Em `tests/invariants/vocabulario-banco-x-typescript.test.ts`, acrescente ao fim do array `PARES` (antes do `];`):

```ts
  {
    tabela: "avisos_ao_responsavel",
    coluna: "origem",
    // lib/avisos-ao-responsavel/regras.ts → ORIGENS_DO_AVISO. Nasce com o par, migration 0456.
    arquivo: "lib/avisos-ao-responsavel/regras.ts",
    simbolo: "ORIGENS_DO_AVISO",
  },
  {
    tabela: "avisos_ao_responsavel",
    coluna: "status",
    // lib/avisos-ao-responsavel/regras.ts → SITUACOES_DO_AVISO. Nasce com o par, migration 0456.
    arquivo: "lib/avisos-ao-responsavel/regras.ts",
    simbolo: "SITUACOES_DO_AVISO",
  },
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test:db tests/invariants/avisos-ao-responsavel-schema.test.ts tests/invariants/vocabulario-banco-x-typescript.test.ts`
Expected: FAIL. O `beforeAll` do arquivo novo quebra com `relation "responsaveis_por_assunto" does not exist`, e o par novo do vocabulário reprova porque a tabela `avisos_ao_responsavel` não tem CHECK.

- [ ] **Step 3: Escrever o vocabulário e a migration**

Crie `lib/avisos-ao-responsavel/regras.ts`. A Task 3 acrescenta as funções neste mesmo arquivo.

```ts
/**
 * AVISOS AO RESPONSÁVEL — vocabulário e regras puras (spec 2026-12-05).
 *
 * ⚠️ ESTAS CONSTANTES SÃO A FONTE. `responsaveis_por_assunto.assunto` é texto
 * SEM CHECK (vocabulário aberto, como `agent_cases.kind`): os assuntos são as
 * chaves de `TIPOS_DE_CASO` mais `ASSUNTO_PADRAO`. `origem` e `status` de
 * `avisos_ao_responsavel` TÊM CHECK (migration 0456) e são vigiados por
 * `tests/invariants/vocabulario-banco-x-typescript.test.ts`.
 */

/** O responsável padrão: pedido de atendente e todo assunto sem dono. */
export const ASSUNTO_PADRAO = "padrao";

/** CHECK `avisos_ao_responsavel_origem_check`. */
export const ORIGENS_DO_AVISO = ["caso", "handoff", "lembrete"] as const;
export type OrigemDoAviso = (typeof ORIGENS_DO_AVISO)[number];

/** CHECK `avisos_ao_responsavel_status_check`. */
export const SITUACOES_DO_AVISO = ["pendente", "enviado", "sem_whatsapp", "falhou"] as const;
export type SituacaoDoAviso = (typeof SITUACOES_DO_AVISO)[number];
```

Crie `supabase/migrations/20261205120000_0456_avisos_ao_responsavel.sql`:

```sql
-- 0456 — Avisos ao responsável pelo WhatsApp.
--
-- Spec: docs/superpowers/specs/2026-12-05-avisos-ao-responsavel-design.md
-- Plano: docs/superpowers/plans/2026-12-05-avisos-ao-responsavel.md
--
-- O caso aberto pela IA, o pedido de atendente e o lembrete de caso parado
-- passam a ter DONO: uma pessoa escolhida por assunto recebe uma tarefa e um
-- WhatsApp pelo número da clínica. A Central fica só com o que não foi entregue.
--
-- Idempotente: `if not exists`, `drop ... if exists` antes de `add constraint`,
-- policy só recriada quando diverge, `create or replace`. O mesmo texto vai ao
-- apêndice do baseline.sql (o kit self-host aplica só o baseline).

-- ---- 1. o WhatsApp de aviso da pessoa NESTA organização ----
alter table public.user_organizations
  add column if not exists whatsapp_avisos text;
alter table public.user_organizations
  drop constraint if exists user_organizations_whatsapp_avisos_digitos,
  add constraint user_organizations_whatsapp_avisos_digitos
    check (whatsapp_avisos is null or whatsapp_avisos ~ '^[0-9]{10,15}$');
comment on column public.user_organizations.whatsapp_avisos is
  'Celular que recebe os avisos de atendimento, só dígitos com DDI (ex.: 5527990002201). A ingestão do WhatsApp ignora este número. Migration 0456.';

-- ---- 2. quem ficou com o caso ----
alter table public.agent_cases
  add column if not exists responsavel_user_id uuid references auth.users(id) on delete set null;
comment on column public.agent_cases.responsavel_user_id is
  'Quem recebeu o caso (dono do assunto ou responsável padrão). Nulo = ninguém configurado. Migration 0456.';

-- ---- 3. a tarefa sabe de onde veio; a unicidade é a idempotência ----
alter table public.crm_tasks
  add column if not exists case_id uuid references public.agent_cases(id) on delete set null,
  add column if not exists aviso_id uuid references public.agent_inbox_items(id) on delete set null;
create unique index if not exists crm_tasks_case_id_unico
  on public.crm_tasks (case_id) where case_id is not null;
create unique index if not exists crm_tasks_aviso_id_unico
  on public.crm_tasks (aviso_id) where aviso_id is not null;

-- ---- 4. quem resolve cada assunto ('padrao' = responsável padrão) ----
create table if not exists public.responsaveis_por_assunto (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- Vocabulário aberto, sem CHECK (como agent_cases.kind): chaves de TIPOS_DE_CASO + 'padrao'.
  assunto text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint responsaveis_por_assunto_unico unique (organization_id, assunto)
);
alter table public.responsaveis_por_assunto enable row level security;

do $politica$ begin -- só recria quando a definição no banco não é esta (reaplicar-o-baseline-nao-abre-janela.test.ts)
if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'responsaveis_por_assunto' and policyname = 'tenant_isolation_responsaveis_por_assunto_all'
    and md5(concat_ws('|', permissive, cmd, roles::text, coalesce(qual, '~'), coalesce(with_check, '~'))) = '1ab4953b40ab2a13b159649fc1bd23f9') then
drop policy if exists tenant_isolation_responsaveis_por_assunto_all on public.responsaveis_por_assunto;
create policy tenant_isolation_responsaveis_por_assunto_all on public.responsaveis_por_assunto
  for all
  using (organization_id in (select fn_user_org_ids()))
  with check (organization_id in (select fn_user_org_ids()));
end if;
end $politica$;

do $janela$ begin
revoke all on public.responsaveis_por_assunto from public, anon, authenticated;
grant select on public.responsaveis_por_assunto to authenticated;
grant all on public.responsaveis_por_assunto to service_role;
end $janela$;

-- ---- 5. a fila de saída e o registro do que foi entregue a quem ----
-- O TEXTO da mensagem não é guardado: é remontado no envio, para a anonimização
-- valer também para o que ainda espera a janela. `erro` guarda só código.
create table if not exists public.avisos_ao_responsavel (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  origem text not null,
  origem_id uuid not null,
  responsavel_user_id uuid references auth.users(id) on delete set null,
  tarefa_id uuid references public.crm_tasks(id) on delete set null,
  conversation_id uuid references public.conversations(id) on delete set null,
  status text not null default 'pendente',
  tentativas smallint not null default 0,
  -- Agenda a espera da janela / a nova tentativa, e reserva por 10 min contra envio duplo.
  proxima_tentativa_em timestamptz not null default now(),
  enviado_em timestamptz,
  erro text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint avisos_ao_responsavel_origem_unica unique (organization_id, origem, origem_id)
);
alter table public.avisos_ao_responsavel
  drop constraint if exists avisos_ao_responsavel_origem_check,
  add constraint avisos_ao_responsavel_origem_check check (origem in ('caso', 'handoff', 'lembrete')),
  drop constraint if exists avisos_ao_responsavel_status_check,
  add constraint avisos_ao_responsavel_status_check check (status in ('pendente', 'enviado', 'sem_whatsapp', 'falhou'));
create index if not exists avisos_ao_responsavel_pendentes
  on public.avisos_ao_responsavel (proxima_tentativa_em) where status = 'pendente';
create index if not exists avisos_ao_responsavel_tarefa
  on public.avisos_ao_responsavel (tarefa_id) where tarefa_id is not null;
create index if not exists avisos_ao_responsavel_handoff_por_conversa
  on public.avisos_ao_responsavel (organization_id, conversation_id) where origem = 'handoff';
alter table public.avisos_ao_responsavel enable row level security;

do $politica$ begin -- só recria quando a definição no banco não é esta (reaplicar-o-baseline-nao-abre-janela.test.ts)
if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'avisos_ao_responsavel' and policyname = 'tenant_isolation_avisos_ao_responsavel_all'
    and md5(concat_ws('|', permissive, cmd, roles::text, coalesce(qual, '~'), coalesce(with_check, '~'))) = '1ab4953b40ab2a13b159649fc1bd23f9') then
drop policy if exists tenant_isolation_avisos_ao_responsavel_all on public.avisos_ao_responsavel;
create policy tenant_isolation_avisos_ao_responsavel_all on public.avisos_ao_responsavel
  for all
  using (organization_id in (select fn_user_org_ids()))
  with check (organization_id in (select fn_user_org_ids()));
end if;
end $politica$;

do $janela$ begin
revoke all on public.avisos_ao_responsavel from public, anon, authenticated;
grant select on public.avisos_ao_responsavel to authenticated;
grant all on public.avisos_ao_responsavel to service_role;
end $janela$;

-- ---- 6. LGPD: o título da tarefa acompanha o título do caso ----
-- crm_tasks está fora da cascata de anonimização; agent_cases.title está dentro.
-- AFTER + return null: não altera a linha do caso. Nenhum HTTP.
create or replace function public.fn_tarefa_acompanha_titulo_do_caso()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.crm_tasks
     set title = new.title
   where organization_id = new.organization_id
     and case_id = new.id
     and title is distinct from new.title;
  return null;
end;
$$;

alter function public.fn_tarefa_acompanha_titulo_do_caso() owner to postgres;

-- As DUAS origens de EXECUTE (doutrina de migrations, item 9). Função de
-- gatilho: ninguém a chama pela REST, então não há `grant` a ninguém.
revoke execute on function public.fn_tarefa_acompanha_titulo_do_caso() from public, anon, authenticated;

create or replace trigger trg_tarefa_acompanha_titulo_do_caso
  after update of title on public.agent_cases
  for each row
  when (old.title is distinct from new.title)
  execute function public.fn_tarefa_acompanha_titulo_do_caso();

-- ---- 7. "Avisar a equipe" do follow-up deixou de existir ----
-- O que ficou aberto na Central é resolvido uma vez. Reaplicar não acha linha:
-- o código novo não cria mais este kind.
update public.agent_inbox_items
   set status = 'resolved', resolved_at = now()
 where kind = 'followup_notify_team'
   and status in ('open', 'ack');

notify pgrst, 'reload schema';
```

- [ ] **Step 4: Apêndice do baseline e MANIFEST**

No fim de `supabase/baseline.sql`, acrescente o bloco abaixo. **O corpo é o da migration, sem tirar nem pôr**: copie de `-- ---- 1.` até `notify pgrst, 'reload schema';`. O `apendice-do-baseline-nao-diverge-da-cadeia.test.ts` compara o corpo de `fn_tarefa_acompanha_titulo_do_caso` com o da cadeia.

```sql

-- ---- avisos ao responsável pelo WhatsApp (migration 0456) ----
-- Derivado de supabase/migrations/20261205120000_0456_avisos_ao_responsavel.sql (o porquê está no cabeçalho de lá).
<corpo inteiro da migration, de "-- ---- 1. o WhatsApp de aviso" até "notify pgrst, 'reload schema';">
-- ---- fim: avisos ao responsável pelo WhatsApp (migration 0456) ----
```

No fim da tabela "Applied" de `supabase/migrations/MANIFEST.md`, acrescente:

```markdown
| `20261205120000` | `0456_avisos_ao_responsavel` | **O caso, o pedido de atendente e o lembrete têm dono** (pedido do André, 05/12/2026). `user_organizations.whatsapp_avisos` (só dígitos), `agent_cases.responsavel_user_id`, `crm_tasks.case_id`/`aviso_id` (únicos: idempotência), tabelas `responsaveis_por_assunto` e `avisos_ao_responsavel` (RLS `tenant_isolation_*_all`, authenticated só lê), gatilho `trg_tarefa_acompanha_titulo_do_caso` (a anonimização do caso alcança a tarefa) e o data fix que resolve os `followup_notify_team` abertos (o passo "Avisar a equipe" foi desativado). |
```

`lib/database.types.ts` é mantido à mão (os clients do supabase-js não são tipados com ele, e as tabelas novas só são lidas pelo pool ou por client sem tipo). Acrescente as duas colunas que mudam tabelas já presentes no arquivo, em ordem alfabética dentro de cada bloco:

- em `user_organizations`: `whatsapp_avisos: string | null` no `Row`, e `whatsapp_avisos?: string | null` no `Insert` e no `Update`;
- em `agent_cases`: `responsavel_user_id: string | null` no `Row`, e `responsavel_user_id?: string | null` no `Insert` e no `Update`.

- [ ] **Step 5: Rodar e ver passar**

Run: `pnpm test:db tests/invariants/avisos-ao-responsavel-schema.test.ts tests/invariants/vocabulario-banco-x-typescript.test.ts tests/invariants/reaplicar-o-baseline-nao-abre-janela.test.ts`
Expected: PASS. O `scripts/test-db.sh` aplica o baseline em install (`ON_ERROR_STOP=1`) e em update antes da suíte, então um apêndice não idempotente quebra aqui.

Run: `pnpm vitest run tests/unit/manifest-x-migrations.test.ts tests/unit/apendice-do-baseline-nao-diverge-da-cadeia.test.ts`
Expected: PASS.

Run: `pnpm test:db` (inteiro: mudança de schema, CLAUDE.md §Testes)
Expected: PASS em todos os invariantes.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20261205120000_0456_avisos_ao_responsavel.sql supabase/baseline.sql supabase/migrations/MANIFEST.md lib/database.types.ts lib/avisos-ao-responsavel/regras.ts tests/invariants/avisos-ao-responsavel-schema.test.ts tests/invariants/vocabulario-banco-x-typescript.test.ts
git commit -m "feat(avisos): schema dos avisos ao responsável (0456)"
```

---

### Task 2: Assunto novo "Clínico"

**Files:**
- Modify: `lib/ai/case-copy.ts:31-50` (`TIPOS_DE_CASO` e `TIPOS_DE_CASO_PARA_A_IA`)
- Modify: `lib/agent-engine/agent/inbound-turn.ts:3` (import) e `~4696-4702` (fail-safe de afirmação clínica)
- Modify: `lib/i18n/dicionario.ts` (antes do `};` final, linha ~13183)
- Test: `lib/ai/case-copy.tipos.test.ts`, `tests/unit/gate-afirmacao-clinica.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: `TIPOS_DE_CASO.clinico === "Clínico"`; `TipoDeCaso` passa a incluir `"clinico"`. `TIPOS_DE_CASO_KEYS`, em `human-cases.ts`, deriva da constante e passa a aceitar `clinico` no `open_human_case` sem outra mudança.

- [ ] **Step 1: Escrever os testes que falham**

Em `lib/ai/case-copy.tipos.test.ts`, acrescente dentro de `describe("vocabulário de assunto do caso", ...)` (o arquivo já importa `TIPOS_DE_CASO`, `TIPOS_DE_CASO_PARA_A_IA` e `tipoDeCasoLabel`):

```ts
  it("Clínico existe, com a frase que a IA lê (spec 2026-12-05)", () => {
    expect(TIPOS_DE_CASO.clinico).toBe("Clínico");
    expect(TIPOS_DE_CASO_PARA_A_IA.clinico).toBe(
      "receita, pedido ou resultado de exame, dúvida sobre sintoma, doença ou tratamento",
    );
    expect(tipoDeCasoLabel("clinico")).toBe("Clínico");
  });
```

Em `tests/unit/gate-afirmacao-clinica.test.ts`, dentro de `describe("fiação do gate — a escolha da organização chega ao send_message", ...)`, acrescente:

```ts
  it("o fail-safe de afirmação clínica abre o caso já como Clínico", () => {
    const corpo = corpoDoExecute("send_message: tool({", "update_lead_state: tool({");
    const bloco = corpo.slice(corpo.indexOf("chain.code === 'clinical_claim'"));
    expect(bloco.slice(0, bloco.indexOf("internal_vocabulary_leak"))).toMatch(/kind:\s*'clinico'/);
  });
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm vitest run lib/ai/case-copy.tipos.test.ts tests/unit/gate-afirmacao-clinica.test.ts`
Expected: FAIL. `expected undefined to be 'Clínico'` e `expected '…' to match /kind:\s*'clinico'/`.

- [ ] **Step 3: Implementar**

Em `lib/ai/case-copy.ts`, a constante fica assim (Clínico antes de Outro, que continua o último):

```ts
export const TIPOS_DE_CASO = {
  agendamento: "Horário",
  duvida: "Dúvida",
  problema: "Algo deu errado",
  financeiro: "Pagamento",
  acesso: "Acesso ou cadastro",
  // Clínico e não "Médico": as mesmas versões vão para clínicas odontológicas (spec 2026-12-05).
  clinico: "Clínico",
  outro: "Outro",
} as const;
```

e em `TIPOS_DE_CASO_PARA_A_IA` acrescente, antes de `outro`:

```ts
  clinico: "receita, pedido ou resultado de exame, dúvida sobre sintoma, doença ou tratamento",
```

Em `lib/agent-engine/agent/inbound-turn.ts`, a linha 3 vira:

```ts
import { TIPOS_DE_CASO, TIPOS_DE_CASO_PARA_A_IA, type TipoDeCaso } from "@/lib/ai/case-copy";
```

e o objeto do `openCase` do fail-safe de afirmação clínica (o que tem `title: 'Pergunta clínica que precisa de um profissional'`) ganha o assunto:

```ts
                {
                  title: 'Pergunta clínica que precisa de um profissional',
                  summary: body, // a mensagem que o assistente tentou enviar e foi barrada
                  blocker:
                    'Aberto automaticamente: o assistente insistiu numa afirmação clínica ' +
                    '(diagnóstico, remédio, promessa de resultado ou câncer) e o envio foi barrado.',
                  // Já nasce no assunto Clínico: o dono do assunto recebe o aviso (spec 2026-12-05).
                  kind: 'clinico' satisfies TipoDeCaso,
                  source: 'guardrail_autofallback',
                  contextSnapshot: buildCaseContextSnapshot(),
                },
```

Em `lib/i18n/dicionario.ts`, antes do `};` que fecha `DICIONARIO`, acrescente. Confira antes com `grep -n '^  "Clínico":' lib/i18n/dicionario.ts`: o esperado é vazio.

```ts
  // Avisos ao responsável (spec 2026-12-05) — assunto novo.
  "Clínico": { es: "Clínico" },
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm vitest run lib/ai/case-copy.tipos.test.ts tests/unit/gate-afirmacao-clinica.test.ts tests/unit/i18n-espanhol-cobre-a-tela.test.ts`
Expected: PASS. O teste de "até 8 tipos" continua verde com 7.

- [ ] **Step 5: Commit**

```bash
git add lib/ai/case-copy.ts lib/ai/case-copy.tipos.test.ts lib/agent-engine/agent/inbound-turn.ts tests/unit/gate-afirmacao-clinica.test.ts lib/i18n/dicionario.ts
git commit -m "feat(casos): assunto Clínico e fail-safe clínico abre como Clínico"
```

---

### Task 3: Regras puras (quem recebe, textos, rótulos)

**Files:**
- Modify: `lib/avisos-ao-responsavel/regras.ts` (import no topo; funções no fim)
- Test: `lib/avisos-ao-responsavel/regras.test.ts`

**Interfaces:**
- Consumes:
  - `ASSUNTO_PADRAO`, `OrigemDoAviso` e `SituacaoDoAviso` (Task 1);
  - `REFERENCIAS_DE_AVISO.agent_case` e `.conversation` de `@/lib/ai/inbox-destino`, que dão `href(id)` e `rotulo`.
- Produces (todas exportadas de `lib/avisos-ao-responsavel/regras.ts`):
  - `TITULO_DO_HANDOFF: "Um paciente pediu para falar com uma pessoa"`;
  - `PRAZO_DA_TAREFA_HORAS = 24`;
  - `ERRO_ORIGEM_ENCERRADA = "origem_encerrada"`, `ERRO_CANAL_SEM_SUPORTE = "canal_sem_suporte"`, `ERRO_CANAL_DESCONECTADO = "canal_desconectado"`;
  - `escolherResponsavel(i: { assunto: string; donos: ReadonlyMap<string, string>; permitidos: ReadonlySet<string> | null }): string | null`;
  - `statusDaTarefaPeloDesfecho(status: string): "done" | "cancelled" | null`;
  - `primeiroNome(nome: string | null | undefined): string`;
  - `encurtar(texto: string, max?: number): string`;
  - `haQuantoTempo(horas: number): string`;
  - `linkDoCaso(urlDoApp: string, caseId: string): string` e `linkDaConversa(urlDoApp: string, conversationId: string): string`;
  - `textoDoCasoNovo(i: { assunto: string; titulo: string; paciente: string; link: string }): string`;
  - `textoDoHandoff(i: { paciente: string; link: string }): string`;
  - `textoDoLembrete(i: { n: number; teto: number; titulo: string; horas: number; link: string }): string`;
  - `interface EntregaDoAviso { status: SituacaoDoAviso; enviado_em: string | null; erro: string | null }`;
  - `horaCurta(d: Date): string` ("14h02", hora local de quem vê);
  - `rotuloDaEntrega(e: EntregaDoAviso | null): { chave: string; hora: string | null } | null`;
  - `linkDaTarefa(t: { case_id?: string | null; avisos_ao_responsavel?: ReadonlyArray<{ origem: string; conversation_id: string | null }> | null }): { href: string; rotulo: string } | null`.

- [ ] **Step 1: Escrever o teste que falha**

Crie `lib/avisos-ao-responsavel/regras.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import {
  ASSUNTO_PADRAO,
  ERRO_CANAL_DESCONECTADO,
  ERRO_ORIGEM_ENCERRADA,
  TITULO_DO_HANDOFF,
  encurtar,
  escolherResponsavel,
  haQuantoTempo,
  horaCurta,
  linkDaConversa,
  linkDaTarefa,
  linkDoCaso,
  primeiroNome,
  rotuloDaEntrega,
  statusDaTarefaPeloDesfecho,
  textoDoCasoNovo,
  textoDoHandoff,
  textoDoLembrete,
} from "./regras";

describe("quem recebe", () => {
  const donos = new Map([
    ["clinico", "erick"],
    [ASSUNTO_PADRAO, "padrao"],
  ]);

  it("o dono do assunto", () => {
    expect(escolherResponsavel({ assunto: "clinico", donos, permitidos: null })).toBe("erick");
  });
  it("assunto sem dono cai no padrão", () => {
    expect(escolherResponsavel({ assunto: "financeiro", donos, permitidos: null })).toBe("padrao");
  });
  it("dono que não enxerga o número cai no padrão", () => {
    expect(escolherResponsavel({ assunto: "clinico", donos, permitidos: new Set(["padrao"]) })).toBe("padrao");
  });
  it("número que ninguém enxerga: ninguém recebe", () => {
    expect(escolherResponsavel({ assunto: "clinico", donos, permitidos: new Set() })).toBeNull();
  });
  it("sem dono e sem padrão: ninguém (fica como hoje)", () => {
    expect(escolherResponsavel({ assunto: "duvida", donos: new Map(), permitidos: null })).toBeNull();
  });
});

describe("como a tarefa fecha quando o caso fecha", () => {
  it.each<[string, "done" | "cancelled" | null]>([
    ["resolved", "done"],
    ["escalated", "done"],
    ["cancelled", "cancelled"],
    ["awaiting_lead", null],
    ["awaiting_human", null],
  ])("%s → %s", (status, esperado) => {
    expect(statusDaTarefaPeloDesfecho(status)).toBe(esperado);
  });
});

describe("os textos do WhatsApp (spec, ao pé da letra)", () => {
  const link = "https://crm.clinica.test/app/ai/cases?caso=c1";

  it("caso novo: quatro linhas", () => {
    expect(textoDoCasoNovo({ assunto: "Clínico", titulo: "Pedido de receita", paciente: "Vagner", link })).toBe(
      "Atendimento para você (Clínico)\nPedido de receita\nPaciente: Vagner\nAbrir: https://crm.clinica.test/app/ai/cases?caso=c1",
    );
  });

  it("pedido de atendente: título fixo, sem dado além do primeiro nome", () => {
    expect(textoDoHandoff({ paciente: "Vagner", link: "https://crm.clinica.test/app/inbox/v1" })).toBe(
      `${TITULO_DO_HANDOFF}\nPaciente: Vagner\nAbrir: https://crm.clinica.test/app/inbox/v1`,
    );
  });

  it("lembrete: contagem, título encurtado e há quanto tempo", () => {
    expect(
      textoDoLembrete({ n: 2, teto: 3, titulo: "Pedido de receita e exames laboratoriais", horas: 49, link }),
    ).toBe(
      'Lembrete (2 de 3): o atendimento "Pedido de receita e exames…" espera sua decisão há 2 dias.\nAbrir: https://crm.clinica.test/app/ai/cases?caso=c1',
    );
  });

  it("só o primeiro nome, e nunca vazio", () => {
    expect(primeiroNome("  Vagner Fictício da Silva ")).toBe("Vagner");
    expect(primeiroNome(null)).toBe("sem nome");
    expect(primeiroNome("   ")).toBe("sem nome");
  });

  it("encurtar corta na palavra e não mexe no que já é curto", () => {
    expect(encurtar("Pedido de receita e exames laboratoriais")).toBe("Pedido de receita e exames…");
    expect(encurtar("Curto")).toBe("Curto");
  });

  it("há quanto tempo", () => {
    expect(haQuantoTempo(0.2)).toBe("há uma hora");
    expect(haQuantoTempo(5)).toBe("há 5 horas");
    expect(haQuantoTempo(24)).toBe("há um dia");
    expect(haQuantoTempo(49)).toBe("há 2 dias");
  });

  it("os links valem com e sem barra no fim da URL do CRM", () => {
    expect(linkDoCaso("https://crm.clinica.test/", "c1")).toBe("https://crm.clinica.test/app/ai/cases?caso=c1");
    expect(linkDaConversa("https://crm.clinica.test", "v1")).toBe("https://crm.clinica.test/app/inbox/v1");
  });
});

describe("rótulo da entrega em Atendimentos", () => {
  it("avisado às HHhMM", () => {
    const quando = new Date(2026, 11, 5, 14, 2);
    expect(horaCurta(quando)).toBe("14h02");
    expect(rotuloDaEntrega({ status: "enviado", enviado_em: quando.toISOString(), erro: null })).toEqual({
      chave: "avisado às {hora}",
      hora: "14h02",
    });
  });

  it("cada situação diz o estado real da fila", () => {
    expect(rotuloDaEntrega({ status: "sem_whatsapp", enviado_em: null, erro: null })?.chave).toBe(
      "não avisado: sem WhatsApp",
    );
    expect(rotuloDaEntrega({ status: "pendente", enviado_em: null, erro: null })?.chave).toBe(
      "aviso na fila do WhatsApp",
    );
    expect(rotuloDaEntrega({ status: "falhou", enviado_em: null, erro: ERRO_CANAL_DESCONECTADO })?.chave).toBe(
      "não avisado: o WhatsApp falhou",
    );
  });

  it("origem encerrada e caso sem aviso não têm rótulo", () => {
    expect(rotuloDaEntrega({ status: "falhou", enviado_em: null, erro: ERRO_ORIGEM_ENCERRADA })).toBeNull();
    expect(rotuloDaEntrega(null)).toBeNull();
  });
});

describe("de onde a tarefa veio", () => {
  it("a tarefa do caso abre o atendimento", () => {
    expect(linkDaTarefa({ case_id: "c1" })).toEqual({ href: "/app/ai/cases?caso=c1", rotulo: "Abrir atendimento" });
  });
  it("a tarefa do pedido de atendente abre a conversa", () => {
    expect(
      linkDaTarefa({ case_id: null, avisos_ao_responsavel: [{ origem: "handoff", conversation_id: "v1" }] }),
    ).toEqual({ href: "/app/inbox/v1", rotulo: "Abrir conversa" });
  });
  it("tarefa solta não ganha link", () => {
    expect(linkDaTarefa({ case_id: null, avisos_ao_responsavel: [] })).toBeNull();
    expect(linkDaTarefa({})).toBeNull();
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm vitest run lib/avisos-ao-responsavel/regras.test.ts`
Expected: FAIL. O TypeScript do Vitest acusa `does not provide an export named 'TITULO_DO_HANDOFF'` (e as demais funções ainda não existem).

- [ ] **Step 3: Implementar**

No topo de `lib/avisos-ao-responsavel/regras.ts`, logo depois do comentário de cabeçalho, acrescente:

```ts
import { REFERENCIAS_DE_AVISO } from "@/lib/ai/inbox-destino";
```

No fim do mesmo arquivo, acrescente:

```ts
/** Título fixo da tarefa do pedido de atendente: nenhum dado do paciente. */
export const TITULO_DO_HANDOFF = "Um paciente pediu para falar com uma pessoa";

/** A tarefa nasce com prazo de 24 h (Decisão do plano 17). */
export const PRAZO_DA_TAREFA_HORAS = 24;

/** Códigos de `avisos_ao_responsavel.erro`. Só código, nunca texto livre. */
export const ERRO_ORIGEM_ENCERRADA = "origem_encerrada";
export const ERRO_CANAL_SEM_SUPORTE = "canal_sem_suporte";
export const ERRO_CANAL_DESCONECTADO = "canal_desconectado";

/**
 * Quem recebe: o dono do assunto; sem dono, ou dono que não enxerga o número,
 * o responsável padrão; sem padrão, ninguém. `permitidos` nulo = o número não
 * tem restrição (`channel_routing_policies` sem linha).
 */
export function escolherResponsavel(i: {
  assunto: string;
  donos: ReadonlyMap<string, string>;
  permitidos: ReadonlySet<string> | null;
}): string | null {
  for (const assunto of [i.assunto, ASSUNTO_PADRAO]) {
    const dono = i.donos.get(assunto);
    if (dono && (i.permitidos === null || i.permitidos.has(dono))) return dono;
  }
  return null;
}

/** Como a tarefa do caso fecha quando o caso fecha. Nulo = continua aberta. */
export function statusDaTarefaPeloDesfecho(status: string): "done" | "cancelled" | null {
  if (status === "resolved" || status === "escalated") return "done";
  if (status === "cancelled") return "cancelled";
  return null;
}

export function primeiroNome(nome: string | null | undefined): string {
  return (nome ?? "").trim().split(/\s+/)[0] || "sem nome";
}

export function encurtar(texto: string, max = 30): string {
  const limpo = texto.trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, max);
  const espaco = corte.lastIndexOf(" ");
  return `${(espaco > 0 ? corte.slice(0, espaco) : corte).replace(/[\s,.;:-]+$/, "")}…`;
}

export function haQuantoTempo(horas: number): string {
  const dias = Math.floor(horas / 24);
  if (dias >= 1) return dias === 1 ? "há um dia" : `há ${dias} dias`;
  const h = Math.max(1, Math.round(horas));
  return h === 1 ? "há uma hora" : `há ${h} horas`;
}

function semBarraNoFim(urlDoApp: string): string {
  return urlDoApp.replace(/\/+$/, "");
}

export function linkDoCaso(urlDoApp: string, caseId: string): string {
  return `${semBarraNoFim(urlDoApp)}${REFERENCIAS_DE_AVISO.agent_case.href(caseId)}`;
}

export function linkDaConversa(urlDoApp: string, conversationId: string): string {
  return `${semBarraNoFim(urlDoApp)}${REFERENCIAS_DE_AVISO.conversation.href(conversationId)}`;
}

/** LGPD: só o primeiro nome e o título do caso; nunca o resumo nem o histórico. */
export function textoDoCasoNovo(i: { assunto: string; titulo: string; paciente: string; link: string }): string {
  return [`Atendimento para você (${i.assunto})`, i.titulo, `Paciente: ${i.paciente}`, `Abrir: ${i.link}`].join("\n");
}

export function textoDoHandoff(i: { paciente: string; link: string }): string {
  return [TITULO_DO_HANDOFF, `Paciente: ${i.paciente}`, `Abrir: ${i.link}`].join("\n");
}

export function textoDoLembrete(i: { n: number; teto: number; titulo: string; horas: number; link: string }): string {
  return [
    `Lembrete (${i.n} de ${i.teto}): o atendimento "${encurtar(i.titulo)}" espera sua decisão ${haQuantoTempo(i.horas)}.`,
    `Abrir: ${i.link}`,
  ].join("\n");
}

/** O que Atendimentos lê de `avisos_ao_responsavel` para dizer se a pessoa foi avisada. */
export interface EntregaDoAviso {
  status: SituacaoDoAviso;
  enviado_em: string | null;
  erro: string | null;
}

/** "14h02", na hora local de quem vê a tela. */
export function horaCurta(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}h${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * O rótulo diz o estado REAL da fila (Decisão do plano 7). `chave` é chave do
 * dicionário: a tela passa por `t()` e troca `{hora}`.
 */
export function rotuloDaEntrega(e: EntregaDoAviso | null): { chave: string; hora: string | null } | null {
  if (!e) return null;
  switch (e.status) {
    case "enviado":
      return { chave: "avisado às {hora}", hora: e.enviado_em ? horaCurta(new Date(e.enviado_em)) : "" };
    case "sem_whatsapp":
      return { chave: "não avisado: sem WhatsApp", hora: null };
    case "pendente":
      return { chave: "aviso na fila do WhatsApp", hora: null };
    case "falhou":
      return e.erro === ERRO_ORIGEM_ENCERRADA ? null : { chave: "não avisado: o WhatsApp falhou", hora: null };
  }
}

/** O link "de onde veio" da tela de Tarefas. Os rótulos são chaves do dicionário. */
export function linkDaTarefa(t: {
  case_id?: string | null;
  avisos_ao_responsavel?: ReadonlyArray<{ origem: string; conversation_id: string | null }> | null;
}): { href: string; rotulo: string } | null {
  if (t.case_id) {
    return { href: REFERENCIAS_DE_AVISO.agent_case.href(t.case_id), rotulo: REFERENCIAS_DE_AVISO.agent_case.rotulo };
  }
  const conversa = t.avisos_ao_responsavel?.find((a) => a.origem === "handoff" && a.conversation_id)?.conversation_id;
  return conversa
    ? { href: REFERENCIAS_DE_AVISO.conversation.href(conversa), rotulo: REFERENCIAS_DE_AVISO.conversation.rotulo }
    : null;
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm vitest run lib/avisos-ao-responsavel/regras.test.ts`
Expected: PASS (todos os casos).

Run: `pnpm lint:channels`
Expected: PASS. Nenhum nome de provider em `lib/avisos-ao-responsavel/`.

- [ ] **Step 5: Commit**

```bash
git add lib/avisos-ao-responsavel/regras.ts lib/avisos-ao-responsavel/regras.test.ts
git commit -m "feat(avisos): regras puras — quem recebe, textos do WhatsApp e rótulos"
```

---

### Task 4: Motor (tarefa, fila e entrega)

**Files:**
- Create: `lib/avisos-ao-responsavel/motor.ts`
- Test: `tests/invariants/avisos-ao-responsavel-motor.test.ts`

**Interfaces:**
- Consumes:
  - Task 1: as tabelas, colunas e índices únicos;
  - Task 3: `escolherResponsavel`, os textos, os links, `primeiroNome`, `TITULO_DO_HANDOFF`, `PRAZO_DA_TAREFA_HORAS` e os `ERRO_*`;
  - `Queryable` (`@/lib/agent-engine/queue/queue`) e `tipoDeCasoLabel` (`@/lib/ai/case-copy`);
  - `capabilitiesOf` e `transportaMensagem` (`@/lib/channels/capabilities`);
  - `CHANNEL_SESSION_REF_COLUMNS`, `resolveSessionRef` e `ChannelSessionRef` (`@/lib/channels/session-ref`);
  - `ChannelProvider` (`@/lib/channels/types`) e `Tarefa` (`@/lib/tarefas/tipos`).
- Produces (exportados de `lib/avisos-ao-responsavel/motor.ts`):
  - `interface CanalDoAviso { provider: ChannelProvider; sessionRef: string }`;
  - `type ResultadoDoEnvio = { ok: true } | { ok: false; erro: string; definitivo: boolean }`;
  - `type DecisaoDeRitmo = { liberado: true; esperaMs: number } | { liberado: false; proximaEm: Date }`;
  - `interface PortaDoRitmo { decidir(agora: Date): Promise<DecisaoDeRitmo>; registrar(quando: Date): Promise<void> }`;
  - `type TarefaGravada = Pick<Tarefa, "id" | "title" | "due_date" | "priority" | "lead_id" | "contact_id">`;
  - `interface DepsDoAviso`, como no código abaixo. O ritmo é `comTrava<T>(org, canalId, acao: (porta: PortaDoRitmo) => Promise<T>): Promise<T>`: decidir, enviar e registrar acontecem dentro da mesma trava do número, como em `runBeforeSend`;
  - `TENTATIVAS_MAXIMAS = 3` e `ESPERA_MAXIMA_NO_ENVIO_MS = 5_000`;
  - `type ResultadoDaAbertura = "registrado" | "origem_encerrada" | "sem_conversa" | "sem_responsavel"`;
  - `processarCasoAberto(deps, org, caseId): Promise<ResultadoDaAbertura>`;
  - `processarHandoff(deps, org, itemId, contactId): Promise<ResultadoDaAbertura>`;
  - `processarLembrete(deps, org, itemId, caseId): Promise<ResultadoDaAbertura>`;
  - `entregar(deps, org, avisoId): Promise<SituacaoDoAviso | "ocupado">`;
  - `esvaziarAvisosPendentes(deps, limite?: number): Promise<{ tentados: number; enviados: number }>`.

- [ ] **Step 1: Escrever o invariante que falha**

Crie `tests/invariants/avisos-ao-responsavel-motor.test.ts`:

```ts
/**
 * Avisos ao responsável — o motor contra um Postgres real (spec 2026-12-05).
 *
 * O relógio, o ritmo do canal e o envio são injetados (`DepsDoAviso`), para
 * cada desfecho ser dirigido: janela fechada, canal caído, envio que falha.
 * Os fatos que importam são do banco: uma tarefa por origem, um aviso por
 * origem, o aviso da Central resolvido só quando o WhatsApp saiu.
 */
import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  entregar,
  esvaziarAvisosPendentes,
  processarCasoAberto,
  processarHandoff,
  processarLembrete,
  type CanalDoAviso,
  type DecisaoDeRitmo,
  type DepsDoAviso,
  type ResultadoDoEnvio,
} from "@/lib/avisos-ao-responsavel/motor";
import { TITULO_DO_HANDOFF } from "@/lib/avisos-ao-responsavel/regras";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 6,
});
afterAll(() => pool.end());

const ORG = randomUUID();
const OUTRA = randomUUID();
const ERICK = randomUUID();
const PADRAO = randomUUID();
const SEM_ZAP = randomUUID();
const DA_OUTRA = randomUUID();
const CANAL = randomUUID();
const CANAL_RESTRITO = randomUUID();
const CANAL_VAZIO = randomUUID();
const CANAL_CAIDO = randomUUID();
const ZAP_ERICK = "5527990001201";
const ZAP_PADRAO = "5527990001202";
const URL = "https://crm.clinica.test";
const TITULO = "Pedido de receita e exames laboratoriais";

interface Envio {
  org: string;
  canal: CanalDoAviso;
  digitos: string;
  texto: string;
}

function deps(opcoes: { ritmo?: DecisaoDeRitmo; envio?: ResultadoDoEnvio; agora?: Date } = {}) {
  const envios: Envio[] = [];
  const registros: string[] = [];
  const d: DepsDoAviso = {
    db: pool,
    agora: () => opcoes.agora ?? new Date(),
    urlDoApp: URL,
    esperar: async () => {},
    ritmo: {
      comTrava: async (_org, _canalId, acao) =>
        acao({ decidir: async () => opcoes.ritmo ?? { liberado: true, esperaMs: 0 }, registrar: async () => {} }),
    },
    enviar: async (org, canal, digitos, texto) => {
      envios.push({ org, canal, digitos, texto });
      return opcoes.envio ?? { ok: true };
    },
    registro: {
      tarefaCriada: async (_org, t) => {
        registros.push(`criada:${t.id}`);
      },
      tarefaFechada: async (_org, t, status) => {
        registros.push(`fechada:${t.id}:${status}`);
      },
      avisoEntregue: async (_org, a) => {
        registros.push(`entregue:${a.origem}`);
      },
    },
  };
  return { d, envios, registros };
}

async function conversa(canal = CANAL): Promise<{ contato: string; conversa: string }> {
  const contato = randomUUID();
  const id = randomUUID();
  const telefone = `+55279${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  await pool.query(
    "insert into contacts(id, organization_id, name, phone_number) values ($1, $2, 'Vagner Fictício', $3)",
    [contato, ORG, telefone],
  );
  await pool.query(
    `insert into conversations(id, organization_id, contact_id, channel_session_id, status, is_group)
     values ($1, $2, $3, $4, 'open', false)`,
    [id, ORG, contato, canal],
  );
  return { contato, conversa: id };
}

async function caso(conversaId: string, kind = "clinico"): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_cases(organization_id, conversation_id, title, summary, blocker, kind)
     values ($1, $2, $3, 'RESUMO-SIGILOSO', 'BLOQUEIO-SIGILOSO', $4) returning id`,
    [ORG, conversaId, TITULO, kind],
  );
  return rows[0]!.id;
}

async function avisoDeHandoff(contato: string, conversaId: string): Promise<string> {
  await pool.query("update conversations set last_handoff_at = now() where id = $1", [conversaId]);
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_inbox_items(organization_id, kind, severity, title, ref_kind, ref_id)
     values ($1, 'handoff', 'critical', 'Pediu uma pessoa', 'contact', $2) returning id`,
    [ORG, contato],
  );
  return rows[0]!.id;
}

async function statusDoItem(id: string): Promise<string> {
  const { rows } = await pool.query<{ status: string }>("select status from agent_inbox_items where id = $1", [id]);
  return rows[0]!.status;
}

async function avisoDa(origemId: string) {
  const { rows } = await pool.query<{
    id: string;
    status: string;
    erro: string | null;
    tentativas: number;
    responsavel_user_id: string | null;
    tarefa_id: string | null;
  }>(
    `select id, status, erro, tentativas, responsavel_user_id, tarefa_id
       from avisos_ao_responsavel where organization_id = $1 and origem_id = $2`,
    [ORG, origemId],
  );
  return rows;
}

async function tarefasDo(coluna: "case_id" | "aviso_id", id: string) {
  const { rows } = await pool.query<{
    id: string;
    title: string;
    assigned_to: string | null;
    status: string;
    priority: string;
    contact_id: string | null;
    case_id: string | null;
  }>(
    `select id, title, assigned_to, status, priority, contact_id, case_id
       from crm_tasks where organization_id = $1 and ${coluna} = $2`,
    [ORG, id],
  );
  return rows;
}

beforeAll(async () => {
  for (const [id, nome] of [
    [ORG, "Avisos motor"],
    [OUTRA, "Outra motor"],
  ]) {
    await pool.query(
      "insert into organizations(id,slug,legal_name,display_name) values($1::uuid,$1::text,$2,$2)",
      [id, nome],
    );
  }
  const membros: Array<[string, string, string | null]> = [
    [ERICK, ORG, ZAP_ERICK],
    [PADRAO, ORG, ZAP_PADRAO],
    [SEM_ZAP, ORG, null],
    [DA_OUTRA, OUTRA, "5527990001209"],
  ];
  for (const [uid, org, zap] of membros) {
    await pool.query("insert into auth.users(id,email) values($1,$2)", [uid, `${uid}@motor.test`]);
    await pool.query(
      `insert into user_organizations(user_id, organization_id, role, accepted_at, whatsapp_avisos)
       values ($1, $2, 'agent', now(), $3)`,
      [uid, org, zap],
    );
  }
  for (const [id, status] of [
    [CANAL, "WORKING"],
    [CANAL_RESTRITO, "WORKING"],
    [CANAL_VAZIO, "WORKING"],
    [CANAL_CAIDO, "FAILED"],
  ]) {
    await pool.query(
      `insert into channel_sessions(id, organization_id, provider, waha_session_name, status, webhook_secret_encrypted)
       values ($1, $2, 'waha', $3, $4, '\\x00'::bytea)`,
      [id, ORG, `motor-${id.slice(0, 8)}`, status],
    );
  }
  // CANAL_RESTRITO: só o PADRAO enxerga. CANAL_VAZIO: policy sem ninguém.
  const { rows: politica } = await pool.query<{ id: string }>(
    "insert into channel_routing_policies(organization_id, channel_session_id) values ($1, $2) returning id",
    [ORG, CANAL_RESTRITO],
  );
  await pool.query(
    "insert into channel_routing_responsibles(organization_id, policy_id, user_id) values ($1, $2, $3)",
    [ORG, politica[0]!.id, PADRAO],
  );
  await pool.query("insert into channel_routing_policies(organization_id, channel_session_id) values ($1, $2)", [
    ORG,
    CANAL_VAZIO,
  ]);
  // `acesso` aponta para quem NÃO é membro desta organização (só o banco aceita; a tela barra).
  for (const [assunto, uid] of [
    ["clinico", ERICK],
    ["padrao", PADRAO],
    ["agendamento", SEM_ZAP],
    ["acesso", DA_OUTRA],
  ]) {
    await pool.query(
      "insert into responsaveis_por_assunto(organization_id, assunto, user_id) values ($1, $2, $3)",
      [ORG, assunto, uid],
    );
  }
});

describe("avisos ao responsável — motor", () => {
  it("caso novo: tarefa para o dono do assunto e o WhatsApp com as quatro linhas", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const { d, envios, registros } = deps();

    expect(await processarCasoAberto(d, ORG, id)).toBe("registrado");

    const tarefas = await tarefasDo("case_id", id);
    expect(tarefas).toHaveLength(1);
    expect(tarefas[0]).toMatchObject({ title: TITULO, assigned_to: ERICK, status: "pending", priority: "high" });
    expect(envios).toHaveLength(1);
    expect(envios[0]!.digitos).toBe(ZAP_ERICK);
    expect(envios[0]!.canal.sessionRef).toBe(`motor-${CANAL.slice(0, 8)}`);
    expect(envios[0]!.texto).toBe(
      ["Atendimento para você (Clínico)", TITULO, "Paciente: Vagner", `Abrir: ${URL}/app/ai/cases?caso=${id}`].join("\n"),
    );
    expect((await avisoDa(id))[0]).toMatchObject({ status: "enviado", responsavel_user_id: ERICK, tarefa_id: tarefas[0]!.id });
    const { rows } = await pool.query<{ responsavel_user_id: string }>(
      "select responsavel_user_id from agent_cases where id = $1",
      [id],
    );
    expect(rows[0]!.responsavel_user_id).toBe(ERICK);
    expect(registros).toEqual([`criada:${tarefas[0]!.id}`, "entregue:caso"]);
  });

  it("o WhatsApp nunca leva o resumo nem o bloqueio", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const { d, envios } = deps();
    await processarCasoAberto(d, ORG, id);
    expect(envios[0]!.texto).not.toMatch(/SIGILOSO/);
  });

  it("o mesmo evento duas vezes, e duas execuções ao mesmo tempo, dão uma tarefa e um WhatsApp", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const { d, envios } = deps();

    await Promise.all([processarCasoAberto(d, ORG, id), processarCasoAberto(d, ORG, id)]);
    await processarCasoAberto(d, ORG, id);

    expect(await tarefasDo("case_id", id)).toHaveLength(1);
    expect(await avisoDa(id)).toHaveLength(1);
    expect(envios).toHaveLength(1);
  });

  it("assunto sem dono cai no responsável padrão", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv, "financeiro");
    const { d, envios } = deps();
    await processarCasoAberto(d, ORG, id);
    expect((await tarefasDo("case_id", id))[0]!.assigned_to).toBe(PADRAO);
    expect(envios[0]!.digitos).toBe(ZAP_PADRAO);
    expect(envios[0]!.texto.split("\n")[0]).toBe("Atendimento para você (Pagamento)");
  });

  it("responsável que não enxerga o número cai no padrão; número que ninguém enxerga não tem dono", async () => {
    const { d } = deps();
    const restrito = await conversa(CANAL_RESTRITO);
    const casoRestrito = await caso(restrito.conversa);
    expect(await processarCasoAberto(d, ORG, casoRestrito)).toBe("registrado");
    expect((await tarefasDo("case_id", casoRestrito))[0]!.assigned_to).toBe(PADRAO);

    const vazio = await conversa(CANAL_VAZIO);
    const casoVazio = await caso(vazio.conversa);
    expect(await processarCasoAberto(d, ORG, casoVazio)).toBe("sem_responsavel");
    expect(await tarefasDo("case_id", casoVazio)).toHaveLength(0);
    expect(await avisoDa(casoVazio)).toHaveLength(0);
  });

  it("dono que não é membro desta organização é ignorado", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv, "acesso");
    const { d, envios } = deps();
    await processarCasoAberto(d, ORG, id);
    expect((await tarefasDo("case_id", id))[0]!.assigned_to).toBe(PADRAO);
    expect(envios.map((e) => e.digitos)).toEqual([ZAP_PADRAO]);
  });

  it("sem WhatsApp: a tarefa nasce, o aviso fica sem_whatsapp e nada é enviado", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv, "agendamento");
    const { d, envios } = deps();
    await processarCasoAberto(d, ORG, id);
    expect((await tarefasDo("case_id", id))[0]!.assigned_to).toBe(SEM_ZAP);
    expect((await avisoDa(id))[0]!.status).toBe("sem_whatsapp");
    expect(envios).toHaveLength(0);
  });

  it("pedido de atendente: tarefa de título fixo, WhatsApp com o link da conversa, e o aviso sai da Central", async () => {
    const { contato, conversa: cv } = await conversa();
    const item = await avisoDeHandoff(contato, cv);
    const { d, envios } = deps();

    expect(await processarHandoff(d, ORG, item, contato)).toBe("registrado");

    const [tarefa] = await tarefasDo("aviso_id", item);
    expect(tarefa).toMatchObject({ title: TITULO_DO_HANDOFF, assigned_to: PADRAO, contact_id: contato, case_id: null });
    expect(envios[0]!.texto).toBe([TITULO_DO_HANDOFF, "Paciente: Vagner", `Abrir: ${URL}/app/inbox/${cv}`].join("\n"));
    expect(await statusDoItem(item)).toBe("resolved");
  });

  it("fora da janela: a tarefa sai na hora, o aviso espera, e a Central só resolve quando o WhatsApp sai", async () => {
    const { contato, conversa: cv } = await conversa();
    const item = await avisoDeHandoff(contato, cv);
    const abre = new Date(Date.now() + 8 * 3_600_000);
    const fechado = deps({ ritmo: { liberado: false, proximaEm: abre } });

    expect(await processarHandoff(fechado.d, ORG, item, contato)).toBe("registrado");
    expect(await tarefasDo("aviso_id", item)).toHaveLength(1);
    expect((await avisoDa(item))[0]!.status).toBe("pendente");
    expect(fechado.envios).toHaveLength(0);
    expect(await statusDoItem(item)).toBe("open");

    const aberto = deps({ agora: new Date(abre.getTime() + 60_000) });
    const rodada = await esvaziarAvisosPendentes(aberto.d);
    expect(rodada.enviados).toBeGreaterThanOrEqual(1);
    expect(aberto.envios.filter((e) => e.texto.includes(cv))).toHaveLength(1);
    expect((await avisoDa(item))[0]!.status).toBe("enviado");
    expect(await statusDoItem(item)).toBe("resolved");
  });

  it("número da clínica desconectado: o aviso fica pendente, com o erro, para tentar de novo", async () => {
    const { conversa: cv } = await conversa(CANAL_CAIDO);
    const id = await caso(cv);
    const { d, envios } = deps();
    await processarCasoAberto(d, ORG, id);
    expect((await avisoDa(id))[0]).toMatchObject({ status: "pendente", erro: "canal_desconectado", tentativas: 1 });
    expect(envios).toHaveLength(0);
  });

  it("envio que falha 3 vezes vira falhou, e o aviso da Central continua aberto", async () => {
    const { contato, conversa: cv } = await conversa();
    const item = await avisoDeHandoff(contato, cv);
    const falha = (agora: Date) =>
      deps({ agora, envio: { ok: false, erro: "send_failed", definitivo: false } }).d;

    let agora = new Date();
    await processarHandoff(falha(agora), ORG, item, contato);
    const [aviso] = await avisoDa(item);
    for (let i = 0; i < 2; i++) {
      agora = new Date(agora.getTime() + 61 * 60_000);
      await entregar(falha(agora), ORG, aviso!.id);
    }

    expect((await avisoDa(item))[0]).toMatchObject({ status: "falhou", tentativas: 3, erro: "send_failed" });
    expect(await statusDoItem(item)).toBe("open");
  });

  it("lembrete: 'Lembrete (2 de 3)… há 2 dias', sem tarefa nova, e o aviso sai da Central", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    await processarCasoAberto(deps().d, ORG, id);
    await pool.query("update agent_cases set espera_desde = now() - interval '49 hours' where id = $1", [id]);
    const lembrete = async () =>
      (
        await pool.query<{ id: string }>(
          `insert into agent_inbox_items(organization_id, kind, severity, title, ref_kind, ref_id)
           values ($1, 'case_stale', 'warn', 'Atendimento parado', 'agent_case', $2) returning id`,
          [ORG, id],
        )
      ).rows[0]!.id;
    await lembrete();
    const segundo = await lembrete();
    const { d, envios } = deps();

    expect(await processarLembrete(d, ORG, segundo, id)).toBe("registrado");

    expect(envios[0]!.digitos).toBe(ZAP_ERICK);
    expect(envios[0]!.texto).toBe(
      [
        'Lembrete (2 de 3): o atendimento "Pedido de receita e exames…" espera sua decisão há 2 dias.',
        `Abrir: ${URL}/app/ai/cases?caso=${id}`,
      ].join("\n"),
    );
    const tarefas = await tarefasDo("case_id", id);
    expect(tarefas).toHaveLength(1);
    expect((await avisoDa(segundo))[0]!.tarefa_id).toBe(tarefas[0]!.id);
    expect(await statusDoItem(segundo)).toBe("resolved");
  });

  it("caso fechado antes do envio: o aviso termina sem mandar nada", async () => {
    const { conversa: cv } = await conversa();
    const id = await caso(cv);
    const espera = deps({ ritmo: { liberado: false, proximaEm: new Date(Date.now() + 60_000) } });
    await processarCasoAberto(espera.d, ORG, id);
    await pool.query("update agent_cases set status = 'resolved', closed_at = now() where id = $1", [id]);
    const [aviso] = await avisoDa(id);

    const depois = deps({ agora: new Date(Date.now() + 120_000) });
    expect(await entregar(depois.d, ORG, aviso!.id)).toBe("falhou");

    expect((await avisoDa(id))[0]).toMatchObject({ status: "falhou", erro: "origem_encerrada" });
    expect(depois.envios).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm test:db tests/invariants/avisos-ao-responsavel-motor.test.ts`
Expected: FAIL. O Vitest não resolve `@/lib/avisos-ao-responsavel/motor` (`Failed to load url`), porque o arquivo ainda não existe.

- [ ] **Step 3: Implementar o motor**

Crie `lib/avisos-ao-responsavel/motor.ts`:

```ts
/**
 * AVISOS AO RESPONSÁVEL — o motor (spec 2026-12-05).
 *
 * SQL puro sobre `Queryable`, que é o pool de serviço e ignora a RLS. Por isso
 * TODA query filtra `organization_id` à mão, com o id vindo do evento, nunca de
 * um corpo de requisição. O que é de fora (relógio, ritmo do canal, envio,
 * auditoria) chega por `DepsDoAviso`: o invariante dirige cada desfecho, e
 * `handler.ts` monta a versão de produção.
 *
 * A idempotência é do BANCO, não deste arquivo:
 *   - uma tarefa por caso e uma por aviso da Central (`crm_tasks_case_id_unico`,
 *     `crm_tasks_aviso_id_unico`);
 *   - um aviso por origem (`avisos_ao_responsavel_origem_unica`);
 *   - a reserva de 10 min em `proxima_tentativa_em`, contra dois envios do
 *     mesmo aviso (o dreno e o cron podem chegar juntos).
 *
 * O texto do WhatsApp é remontado na hora do envio e nunca guardado: o que
 * espera a janela também passa pela anonimização LGPD.
 */
import type { Queryable } from "@/lib/agent-engine/queue/queue";
import { tipoDeCasoLabel } from "@/lib/ai/case-copy";
import { capabilitiesOf, transportaMensagem } from "@/lib/channels/capabilities";
import { CHANNEL_SESSION_REF_COLUMNS, resolveSessionRef, type ChannelSessionRef } from "@/lib/channels/session-ref";
import type { ChannelProvider } from "@/lib/channels/types";
import { logger } from "@/lib/logger";
import type { Tarefa } from "@/lib/tarefas/tipos";

import {
  ASSUNTO_PADRAO,
  ERRO_CANAL_DESCONECTADO,
  ERRO_CANAL_SEM_SUPORTE,
  ERRO_ORIGEM_ENCERRADA,
  PRAZO_DA_TAREFA_HORAS,
  TITULO_DO_HANDOFF,
  escolherResponsavel,
  linkDaConversa,
  linkDoCaso,
  primeiroNome,
  textoDoCasoNovo,
  textoDoHandoff,
  textoDoLembrete,
  type OrigemDoAviso,
  type SituacaoDoAviso,
} from "./regras";

export interface CanalDoAviso {
  provider: ChannelProvider;
  sessionRef: string;
}

/** `definitivo` = tentar de novo não adianta (ex.: número inválido). */
export type ResultadoDoEnvio = { ok: true } | { ok: false; erro: string; definitivo: boolean };

export type DecisaoDeRitmo = { liberado: true; esperaMs: number } | { liberado: false; proximaEm: Date };

export interface PortaDoRitmo {
  decidir(agora: Date): Promise<DecisaoDeRitmo>;
  registrar(quando: Date): Promise<void>;
}

export type TarefaGravada = Pick<Tarefa, "id" | "title" | "due_date" | "priority" | "lead_id" | "contact_id">;

export interface DepsDoAviso {
  db: Queryable;
  agora(): Date;
  /** Origem pública do CRM (`NEXT_PUBLIC_APP_URL`); com ou sem barra no fim. */
  urlDoApp: string;
  esperar(ms: number): Promise<void>;
  /**
   * As portas de ritmo do número da clínica (throttle, jitter, janela). `acao`
   * roda com a trava do número na mão: decidir → enviar → registrar é um passo
   * só, como em `runBeforeSend`, para dois envios não furarem o intervalo.
   */
  ritmo: {
    comTrava<T>(org: string, canalId: string, acao: (porta: PortaDoRitmo) => Promise<T>): Promise<T>;
  };
  enviar(org: string, canal: CanalDoAviso, digitos: string, texto: string): Promise<ResultadoDoEnvio>;
  /** Auditoria e linha do tempo. Nunca lança (quem implementa engole e registra). */
  registro: {
    tarefaCriada(org: string, tarefa: TarefaGravada): Promise<void>;
    tarefaFechada(org: string, tarefa: TarefaGravada, status: "done" | "cancelled"): Promise<void>;
    avisoEntregue(
      org: string,
      aviso: { id: string; origem: OrigemDoAviso; responsavel_user_id: string | null },
    ): Promise<void>;
  };
}

export const TENTATIVAS_MAXIMAS = 3;
/** Espera do throttle até este tamanho acontece no próprio processo; acima, o aviso é reagendado. */
export const ESPERA_MAXIMA_NO_ENVIO_MS = 5_000;
const UMA_HORA_MS = 3_600_000;

export type ResultadoDaAbertura = "registrado" | "origem_encerrada" | "sem_conversa" | "sem_responsavel";

const CASO_VIVO: readonly string[] = ["awaiting_human", "awaiting_lead"];
const ITEM_ABERTO: readonly string[] = ["open", "ack"];
const COLUNAS_DA_TAREFA = `id, title, to_json(due_date) #>> '{}' as due_date, priority, lead_id, contact_id`;

interface AvisoReservado {
  id: string;
  origem: OrigemDoAviso;
  origem_id: string;
  responsavel_user_id: string | null;
  conversation_id: string | null;
}

type CanalDaConversa =
  | { tipo: "pronto"; id: string; canal: CanalDoAviso }
  | { tipo: "sem_suporte" }
  | { tipo: "caido" };

// ---------------------------------------------------------------- abrir

/** `ai.case_opened`: o dono do assunto recebe a tarefa e o WhatsApp. */
export async function processarCasoAberto(
  deps: DepsDoAviso,
  org: string,
  caseId: string,
): Promise<ResultadoDaAbertura> {
  const { rows } = await deps.db.query<{
    title: string;
    kind: string;
    status: string;
    lead_id: string | null;
    conversation_id: string;
    channel_session_id: string;
    contact_id: string;
  }>(
    `select c.title, c.kind, c.status, c.lead_id, c.conversation_id, cv.channel_session_id, cv.contact_id
       from agent_cases c
       join conversations cv on cv.organization_id = c.organization_id and cv.id = c.conversation_id
      where c.organization_id = $1 and c.id = $2`,
    [org, caseId],
  );
  const caso = rows[0];
  if (!caso) return "sem_conversa";
  if (!CASO_VIVO.includes(caso.status)) return "origem_encerrada";

  const dono = await escolherDono(deps.db, org, caso.kind, caso.channel_session_id);
  if (!dono) return "sem_responsavel";

  await deps.db.query(
    `update agent_cases set responsavel_user_id = $3
      where organization_id = $1 and id = $2 and responsavel_user_id is null`,
    [org, caseId, dono],
  );
  const { tarefa, nova } = await criarTarefa(deps, org, {
    titulo: caso.title,
    leadId: caso.lead_id,
    contactId: caso.contact_id,
    responsavel: dono,
    caseId,
    avisoId: null,
  });
  if (nova) await deps.registro.tarefaCriada(org, tarefa);
  await registrarAviso(deps, org, {
    origem: "caso",
    origemId: caseId,
    responsavel: dono,
    tarefaId: tarefa.id,
    conversationId: caso.conversation_id,
  });
  return "registrado";
}

/**
 * `central.aviso_criado` de `kind='handoff'` e `ref_kind='contact'` (Decisão do
 * plano 5): o responsável padrão recebe a tarefa e o WhatsApp.
 */
export async function processarHandoff(
  deps: DepsDoAviso,
  org: string,
  itemId: string,
  contactId: string,
): Promise<ResultadoDaAbertura> {
  const { rows: itens } = await deps.db.query<{ status: string; kind: string }>(
    "select status, kind from agent_inbox_items where organization_id = $1 and id = $2",
    [org, itemId],
  );
  const item = itens[0];
  if (!item || item.kind !== "handoff" || !ITEM_ABERTO.includes(item.status)) return "origem_encerrada";

  const { rows: conversas } = await deps.db.query<{ id: string; channel_session_id: string }>(
    `select id, channel_session_id from conversations
      where organization_id = $1 and contact_id = $2
      order by last_handoff_at desc nulls last, created_at desc
      limit 1`,
    [org, contactId],
  );
  const conversa = conversas[0];
  if (!conversa) return "sem_conversa";

  const dono = await escolherDono(deps.db, org, ASSUNTO_PADRAO, conversa.channel_session_id);
  if (!dono) return "sem_responsavel";

  const { tarefa, nova } = await criarTarefa(deps, org, {
    titulo: TITULO_DO_HANDOFF,
    leadId: null,
    contactId,
    responsavel: dono,
    caseId: null,
    avisoId: itemId,
  });
  if (nova) await deps.registro.tarefaCriada(org, tarefa);
  await registrarAviso(deps, org, {
    origem: "handoff",
    origemId: itemId,
    responsavel: dono,
    tarefaId: tarefa.id,
    conversationId: conversa.id,
  });
  return "registrado";
}

/**
 * `central.aviso_criado` de `kind='case_stale'`: o lembrete vai para quem tem o
 * caso, sem tarefa nova; aponta para a tarefa do caso, se houver.
 */
export async function processarLembrete(
  deps: DepsDoAviso,
  org: string,
  itemId: string,
  caseId: string,
): Promise<ResultadoDaAbertura> {
  const { rows } = await deps.db.query<{
    item_status: string;
    item_kind: string;
    status: string;
    kind: string;
    responsavel_user_id: string | null;
    conversation_id: string;
    channel_session_id: string;
    tarefa_id: string | null;
  }>(
    `select i.status as item_status, i.kind as item_kind, c.status, c.kind, c.responsavel_user_id,
            c.conversation_id, cv.channel_session_id,
            (select t.id from crm_tasks t where t.organization_id = $1 and t.case_id = c.id) as tarefa_id
       from agent_inbox_items i
       join agent_cases c on c.organization_id = i.organization_id and c.id = $3
       join conversations cv on cv.organization_id = c.organization_id and cv.id = c.conversation_id
      where i.organization_id = $1 and i.id = $2`,
    [org, itemId, caseId],
  );
  const l = rows[0];
  if (!l) return "sem_conversa";
  if (l.item_kind !== "case_stale" || !ITEM_ABERTO.includes(l.item_status) || l.status !== "awaiting_human") {
    return "origem_encerrada";
  }
  const dono = l.responsavel_user_id ?? (await escolherDono(deps.db, org, l.kind, l.channel_session_id));
  if (!dono) return "sem_responsavel";

  await registrarAviso(deps, org, {
    origem: "lembrete",
    origemId: itemId,
    responsavel: dono,
    tarefaId: l.tarefa_id,
    conversationId: l.conversation_id,
  });
  return "registrado";
}

// ---------------------------------------------------------------- entregar

/**
 * Entrega UM aviso pendente. Reserva a linha por 10 min antes de qualquer
 * efeito: quem não consegue a reserva devolve "ocupado" e não envia.
 */
export async function entregar(
  deps: DepsDoAviso,
  org: string,
  avisoId: string,
): Promise<SituacaoDoAviso | "ocupado"> {
  const agora = deps.agora();
  const { rows } = await deps.db.query<AvisoReservado>(
    `update avisos_ao_responsavel
        set proxima_tentativa_em = $3::timestamptz + interval '10 minutes', updated_at = now()
      where organization_id = $1 and id = $2
        and status = 'pendente' and proxima_tentativa_em <= $3::timestamptz
     returning id, origem, origem_id, responsavel_user_id, conversation_id`,
    [org, avisoId, agora.toISOString()],
  );
  const aviso = rows[0];
  if (!aviso) return "ocupado";

  const texto = await textoDoAviso(deps, org, aviso);
  if (texto === null) return encerrar(deps.db, org, aviso.id, ERRO_ORIGEM_ENCERRADA);

  const digitos = await numeroDoResponsavel(deps.db, org, aviso.responsavel_user_id);
  if (!digitos) {
    await deps.db.query(
      `update avisos_ao_responsavel set status = 'sem_whatsapp', updated_at = now()
        where organization_id = $1 and id = $2`,
      [org, aviso.id],
    );
    return "sem_whatsapp";
  }

  const canal = await canalDaConversa(deps.db, org, aviso.conversation_id);
  if (canal.tipo === "sem_suporte") return encerrar(deps.db, org, aviso.id, ERRO_CANAL_SEM_SUPORTE);
  if (canal.tipo === "caido") return falhar(deps.db, org, aviso.id, ERRO_CANAL_DESCONECTADO, agora);

  const passo = await deps.ritmo.comTrava(org, canal.id, async (porta) => {
    const ritmo = await porta.decidir(agora);
    if (!ritmo.liberado) return { tipo: "adiar" as const, quando: ritmo.proximaEm };
    if (ritmo.esperaMs > ESPERA_MAXIMA_NO_ENVIO_MS) {
      return { tipo: "adiar" as const, quando: new Date(agora.getTime() + ritmo.esperaMs) };
    }
    if (ritmo.esperaMs > 0) await deps.esperar(ritmo.esperaMs);
    const envio = await deps.enviar(org, canal.canal, digitos, texto);
    const enviadoEm = deps.agora();
    if (envio.ok) await porta.registrar(enviadoEm);
    return { tipo: "tentou" as const, envio, enviadoEm };
  });
  if (passo.tipo === "adiar") return adiar(deps.db, org, aviso.id, passo.quando);

  const { envio, enviadoEm } = passo;
  if (!envio.ok) {
    return envio.definitivo
      ? encerrar(deps.db, org, aviso.id, envio.erro)
      : falhar(deps.db, org, aviso.id, envio.erro, agora);
  }

  await deps.db.query(
    `update avisos_ao_responsavel
        set status = 'enviado', enviado_em = $3::timestamptz, tentativas = tentativas + 1,
            erro = null, updated_at = now()
      where organization_id = $1 and id = $2`,
    [org, aviso.id, enviadoEm.toISOString()],
  );
  // Entregue no WhatsApp sai da Central. O caso novo não tem aviso na Central.
  if (aviso.origem !== "caso") {
    await deps.db.query(
      `update agent_inbox_items set status = 'resolved', resolved_at = now()
        where organization_id = $1 and id = $2 and status in ('open', 'ack')`,
      [org, aviso.origem_id],
    );
  }
  await deps.registro.avisoEntregue(org, {
    id: aviso.id,
    origem: aviso.origem,
    responsavel_user_id: aviso.responsavel_user_id,
  });
  return "enviado";
}

/** A rodada de hora em hora: tenta os pendentes vencidos de todas as organizações. */
export async function esvaziarAvisosPendentes(
  deps: DepsDoAviso,
  limite = 50,
): Promise<{ tentados: number; enviados: number }> {
  const { rows } = await deps.db.query<{ organization_id: string; id: string }>(
    `select organization_id, id from avisos_ao_responsavel
      where status = 'pendente' and proxima_tentativa_em <= $1::timestamptz
      order by proxima_tentativa_em
      limit $2`,
    [deps.agora().toISOString(), limite],
  );
  let enviados = 0;
  for (const r of rows) {
    try {
      if ((await entregar(deps, r.organization_id, r.id)) === "enviado") enviados += 1;
    } catch (err) {
      // Um aviso quebrado não segura os outros; a reserva de 10 min o devolve à fila.
      logger.warn("[avisos-ao-responsavel] entrega falhou na rodada", {
        aviso_id: r.id,
        organization_id: r.organization_id,
        error: err instanceof Error ? err.message.slice(0, 200) : "erro desconhecido",
      });
    }
  }
  return { tentados: rows.length, enviados };
}

// ---------------------------------------------------------------- internos

async function escolherDono(
  db: Queryable,
  org: string,
  assunto: string,
  canalId: string,
): Promise<string | null> {
  // Só conta quem ainda é membro ativo DESTA organização, com papel de atender.
  const { rows: donos } = await db.query<{ assunto: string; user_id: string }>(
    `select r.assunto, r.user_id
       from responsaveis_por_assunto r
       join user_organizations uo
         on uo.organization_id = r.organization_id and uo.user_id = r.user_id
        and uo.revoked_at is null and uo.role in ('agent', 'manager', 'admin')
      where r.organization_id = $1 and r.assunto = any($2::text[])`,
    [org, [assunto, ASSUNTO_PADRAO]],
  );
  // A mesma régua de loadEligibleAttendants: sem policy, sem restrição;
  // policy sem ninguém, ninguém.
  const { rows: politica } = await db.query<{ user_id: string | null }>(
    `select rr.user_id
       from channel_routing_policies p
       left join channel_routing_responsibles rr
         on rr.organization_id = p.organization_id and rr.policy_id = p.id
      where p.organization_id = $1 and p.channel_session_id = $2`,
    [org, canalId],
  );
  const permitidos =
    politica.length === 0 ? null : new Set(politica.flatMap((l) => (l.user_id ? [l.user_id] : [])));
  return escolherResponsavel({
    assunto,
    donos: new Map(donos.map((d) => [d.assunto, d.user_id])),
    permitidos,
  });
}

async function criarTarefa(
  deps: DepsDoAviso,
  org: string,
  t: {
    titulo: string;
    leadId: string | null;
    contactId: string | null;
    responsavel: string;
    caseId: string | null;
    avisoId: string | null;
  },
): Promise<{ tarefa: TarefaGravada; nova: boolean }> {
  const prazo = new Date(deps.agora().getTime() + PRAZO_DA_TAREFA_HORAS * UMA_HORA_MS).toISOString();
  // lead e contato relidos filtrando a organização (Decisão do plano 17).
  const { rows } = await deps.db.query<TarefaGravada>(
    `insert into crm_tasks
       (organization_id, title, due_date, priority, status, lead_id, contact_id,
        assigned_to, created_by, case_id, aviso_id)
     values ($1, $2, $3::timestamptz, 'high', 'pending',
             (select id from crm_leads where organization_id = $1 and id = $4),
             (select id from contacts where organization_id = $1 and id = $5),
             $6, null, $7, $8)
     on conflict do nothing
     returning ${COLUNAS_DA_TAREFA}`,
    [org, t.titulo, prazo, t.leadId, t.contactId, t.responsavel, t.caseId, t.avisoId],
  );
  if (rows[0]) return { tarefa: rows[0], nova: true };

  const { rows: existentes } = await deps.db.query<TarefaGravada>(
    `select ${COLUNAS_DA_TAREFA} from crm_tasks
      where organization_id = $1
        and (($2::uuid is not null and case_id = $2::uuid) or ($3::uuid is not null and aviso_id = $3::uuid))
      limit 1`,
    [org, t.caseId, t.avisoId],
  );
  if (!existentes[0]) throw new Error("avisos_ao_responsavel: tarefa não gravada e não encontrada");
  return { tarefa: existentes[0], nova: false };
}

async function registrarAviso(
  deps: DepsDoAviso,
  org: string,
  a: {
    origem: OrigemDoAviso;
    origemId: string;
    responsavel: string;
    tarefaId: string | null;
    conversationId: string;
  },
): Promise<void> {
  const { rows } = await deps.db.query<{ id: string; status: SituacaoDoAviso }>(
    `insert into avisos_ao_responsavel
       (organization_id, origem, origem_id, responsavel_user_id, tarefa_id, conversation_id,
        status, proxima_tentativa_em)
     values ($1, $2, $3, $4, $5, $6,
             case when exists (select 1 from user_organizations
                                where organization_id = $1 and user_id = $4
                                  and revoked_at is null and whatsapp_avisos is not null)
                  then 'pendente' else 'sem_whatsapp' end,
             $7::timestamptz)
     on conflict (organization_id, origem, origem_id) do update set updated_at = now()
     returning id, status`,
    [org, a.origem, a.origemId, a.responsavel, a.tarefaId, a.conversationId, deps.agora().toISOString()],
  );
  const aviso = rows[0];
  if (aviso?.status === "pendente") await entregar(deps, org, aviso.id);
}

/** O texto remontado agora. Nulo = a origem já terminou e nada deve sair. */
async function textoDoAviso(deps: DepsDoAviso, org: string, aviso: AvisoReservado): Promise<string | null> {
  if (aviso.origem === "caso") {
    const { rows } = await deps.db.query<{ title: string; kind: string; status: string; paciente: string | null }>(
      `select c.title, c.kind, c.status, ct.name as paciente
         from agent_cases c
         join conversations cv on cv.organization_id = c.organization_id and cv.id = c.conversation_id
         left join contacts ct on ct.organization_id = c.organization_id and ct.id = cv.contact_id
        where c.organization_id = $1 and c.id = $2`,
      [org, aviso.origem_id],
    );
    const c = rows[0];
    if (!c || !CASO_VIVO.includes(c.status)) return null;
    return textoDoCasoNovo({
      assunto: tipoDeCasoLabel(c.kind),
      titulo: c.title,
      paciente: primeiroNome(c.paciente),
      link: linkDoCaso(deps.urlDoApp, aviso.origem_id),
    });
  }

  if (aviso.origem === "lembrete") {
    // N = lembretes desta espera até este (Decisão do plano 12).
    const { rows } = await deps.db.query<{
      item_status: string;
      case_id: string;
      title: string;
      status: string;
      teto: number;
      n: number;
      horas: number;
    }>(
      `select i.status as item_status, c.id as case_id, c.title, c.status,
              o.lembrete_caso_teto::int as teto,
              (select count(*)::int from agent_inbox_items x
                where x.organization_id = i.organization_id and x.kind = 'case_stale'
                  and x.ref_kind = 'agent_case' and x.ref_id = c.id
                  and x.created_at >= coalesce(c.espera_desde, c.opened_at)
                  and x.created_at <= i.created_at) as n,
              (extract(epoch from ($3::timestamptz - coalesce(c.espera_desde, c.opened_at))) / 3600)::float8 as horas
         from agent_inbox_items i
         join agent_cases c on c.organization_id = i.organization_id and c.id = i.ref_id
         join organizations o on o.id = i.organization_id
        where i.organization_id = $1 and i.id = $2`,
      [org, aviso.origem_id, deps.agora().toISOString()],
    );
    const l = rows[0];
    if (!l || !ITEM_ABERTO.includes(l.item_status) || l.status !== "awaiting_human") return null;
    return textoDoLembrete({
      n: l.n,
      teto: l.teto,
      titulo: l.title,
      horas: l.horas,
      link: linkDoCaso(deps.urlDoApp, l.case_id),
    });
  }

  if (!aviso.conversation_id) return null;
  const { rows } = await deps.db.query<{ item_status: string; paciente: string | null }>(
    `select i.status as item_status, ct.name as paciente
       from agent_inbox_items i
       left join contacts ct on ct.organization_id = i.organization_id and ct.id = i.ref_id
      where i.organization_id = $1 and i.id = $2`,
    [org, aviso.origem_id],
  );
  const h = rows[0];
  if (!h || !ITEM_ABERTO.includes(h.item_status)) return null;
  return textoDoHandoff({
    paciente: primeiroNome(h.paciente),
    link: linkDaConversa(deps.urlDoApp, aviso.conversation_id),
  });
}

async function numeroDoResponsavel(db: Queryable, org: string, userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const { rows } = await db.query<{ whatsapp_avisos: string | null }>(
    `select whatsapp_avisos from user_organizations
      where organization_id = $1 and user_id = $2 and revoked_at is null`,
    [org, userId],
  );
  return rows[0]?.whatsapp_avisos ?? null;
}

/**
 * O número da clínica por onde a conversa anda. Só sai por canal que manda
 * texto livre sem modelo (Decisão do plano 6); os outros terminam em
 * `canal_sem_suporte` e o aviso fica na Central.
 */
async function canalDaConversa(db: Queryable, org: string, conversationId: string | null): Promise<CanalDaConversa> {
  if (!conversationId) return { tipo: "sem_suporte" };
  const { rows } = await db.query<Record<string, unknown> & { id: string; status: string; arquivado: boolean; provider: string }>(
    `select id, status, archived_at is not null as arquivado, ${CHANNEL_SESSION_REF_COLUMNS}
       from channel_sessions
      where organization_id = $1
        and id = (select channel_session_id from conversations where organization_id = $1 and id = $2)`,
    [org, conversationId],
  );
  const linha = rows[0];
  if (!linha || !transportaMensagem(linha.provider)) return { tipo: "sem_suporte" };
  const provider = linha.provider as ChannelProvider;
  const caps = capabilitiesOf(provider);
  if (!caps.canSend || !caps.iaResponde || caps.requiresTemplates) return { tipo: "sem_suporte" };
  if (linha.arquivado || linha.status !== "WORKING") return { tipo: "caido" };
  try {
    return { tipo: "pronto", id: linha.id, canal: { provider, sessionRef: resolveSessionRef(linha as unknown as ChannelSessionRef) } };
  } catch {
    return { tipo: "sem_suporte" };
  }
}

async function encerrar(db: Queryable, org: string, avisoId: string, erro: string): Promise<SituacaoDoAviso> {
  await db.query(
    `update avisos_ao_responsavel set status = 'falhou', erro = $3, updated_at = now()
      where organization_id = $1 and id = $2`,
    [org, avisoId, erro],
  );
  return "falhou";
}

async function falhar(
  db: Queryable,
  org: string,
  avisoId: string,
  erro: string,
  agora: Date,
): Promise<SituacaoDoAviso> {
  const { rows } = await db.query<{ status: SituacaoDoAviso }>(
    `update avisos_ao_responsavel
        set tentativas = tentativas + 1,
            status = case when tentativas + 1 >= $4 then 'falhou' else 'pendente' end,
            proxima_tentativa_em = $5::timestamptz,
            erro = $3,
            updated_at = now()
      where organization_id = $1 and id = $2
     returning status`,
    [org, avisoId, erro, TENTATIVAS_MAXIMAS, new Date(agora.getTime() + UMA_HORA_MS).toISOString()],
  );
  return rows[0]?.status ?? "falhou";
}

async function adiar(db: Queryable, org: string, avisoId: string, quando: Date): Promise<SituacaoDoAviso> {
  await db.query(
    `update avisos_ao_responsavel set proxima_tentativa_em = $3::timestamptz, updated_at = now()
      where organization_id = $1 and id = $2`,
    [org, avisoId, quando.toISOString()],
  );
  return "pendente";
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm test:db tests/invariants/avisos-ao-responsavel-motor.test.ts`
Expected: PASS (13 casos).

Run: `pnpm lint:channels && NODE_OPTIONS=--max-old-space-size=6144 pnpm typecheck`
Expected: PASS. O motor não nomeia provider; a comparação com `"WORKING"` é do status genérico de `channel_sessions`, como em `lib/campanhas/rodada.ts`.

- [ ] **Step 5: Commit**

```bash
git add lib/avisos-ao-responsavel/motor.ts tests/invariants/avisos-ao-responsavel-motor.test.ts
git commit -m "feat(avisos): motor — tarefa, fila de avisos e entrega pelo número da clínica"
```

---


### Task 5: Fechamento da tarefa e fiação (event_log, cron, auditoria)

**Files:**
- Modify: `lib/avisos-ao-responsavel/motor.ts` (import de `statusDaTarefaPeloDesfecho` + três funções de fechamento no fim da seção "entregar")
- Create: `lib/avisos-ao-responsavel/handler.ts`
- Modify: `lib/event-log/register-handlers.ts` (import + registro no fim)
- Modify: `app/api/v1/cron/case-stale-watcher/route.ts` e `app/api/v1/cron/case-stale-watcher/route.test.ts`
- Modify: `lib/tarefas/atividade.ts`
- Modify: `lib/audit/actions.ts` (três códigos antes do `] as const;`, linha ~947)
- Test: `tests/invariants/avisos-ao-responsavel-fechamento.test.ts` (arquivo NOVO: a cerca `freeze-invariants` impede editar o da Task 4), `lib/avisos-ao-responsavel/handler.test.ts`, `lib/tarefas/atividade.test.ts`, `tests/unit/avisos-ao-responsavel-registrado.test.ts`

**Interfaces:**
- Consumes:
  - Task 3: `statusDaTarefaPeloDesfecho`;
  - Task 4: `DepsDoAviso`, `PortaDoRitmo`, `DecisaoDeRitmo`, `CanalDoAviso`, `ResultadoDoEnvio`, `TarefaGravada`, `processarCasoAberto`, `processarHandoff`, `processarLembrete`, `esvaziarAvisosPendentes` e a constante interna `COLUNAS_DA_TAREFA`;
  - `EventHandler` e `EventRow` (`@/lib/event-log/dispatcher`);
  - `getRequestPool` (`@/lib/agent-engine/db/request-pool`);
  - `loadChannelKnobs`, `loadPacingState`, `recordSend` (`@/lib/agent-engine/pacing/store`) e `decidePacing` (`@/lib/agent-engine/pacing/engine`);
  - `getAdapter` (`@/lib/channels`) e `capabilitiesOf` (`@/lib/channels/capabilities`);
  - `audit` (`@/lib/audit`), `env` (`@/lib/env`), `createAdminClient` (`@/lib/supabase/admin`), `registraAtividadeDaTarefa` (`@/lib/tarefas/atividade`).
- Produces:
  - em `motor.ts`: `fecharTarefaDoCaso(deps, org, caseId, statusDoCaso): Promise<number>`, `fecharTarefasDoHandoff(deps, org, conversationId): Promise<number>` e `fecharTarefasDeHandoffRespondidas(deps): Promise<number>`;
  - em `handler.ts`: `CHAVE_DOS_AVISOS = "avisos-ao-responsavel"`, `EVENTOS_DOS_AVISOS`, `depsDeProducao(): DepsDoAviso`, `enviarPeloCanal`, `registroDeProducao()`, `tratarEvento(deps, row): Promise<string | null>`, `avisosAoResponsavelHandler: EventHandler` e `rodadaDeHoraEmHora(deps?): Promise<{ tentados: number; enviados: number; tarefas_fechadas: number }>`;
  - em `atividade.ts`: `actorUserId: string | null`;
  - em `actions.ts`: `"team.whatsapp_avisos_changed"`, `"ai.responsaveis_por_assunto_configurados"`, `"ai.aviso_ao_responsavel_entregue"`;
  - o `ok()` do `case-stale-watcher` ganha `avisos_ao_responsavel: { tentados, enviados, tarefas_fechadas } | null`.

- [ ] **Step 1: Escrever os testes que falham**

Crie `tests/invariants/avisos-ao-responsavel-fechamento.test.ts`:

```ts
/**
 * Avisos ao responsável — como a tarefa FECHA (spec 2026-12-05).
 *
 * A tarefa do caso acompanha o desfecho do caso; a do pedido de atendente fecha
 * quando a conversa volta para a IA ou quando a equipe escreve ao paciente
 * (Decisão do plano 4). O contrário não vale: concluir a tarefa NÃO fecha o caso.
 *
 * Arquivo próprio, e não mais casos no do motor: `tests/invariants/**` existente
 * é congelado pela cerca `freeze-invariants`; acrescentar arquivo é permitido.
 */
import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  fecharTarefaDoCaso,
  fecharTarefasDeHandoffRespondidas,
  fecharTarefasDoHandoff,
  processarCasoAberto,
  processarHandoff,
  type DepsDoAviso,
} from "@/lib/avisos-ao-responsavel/motor";

const pool = new pg.Pool({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:${process.env.TEST_DB_PORT ?? 54329}/postgres`,
  max: 4,
});
afterAll(() => pool.end());

const ORG = randomUUID();
const OUTRA = randomUUID();
const DONO = randomUUID();
const CANAL = randomUUID();

function deps() {
  const registros: string[] = [];
  const d: DepsDoAviso = {
    db: pool,
    agora: () => new Date(),
    urlDoApp: "https://crm.clinica.test",
    esperar: async () => {},
    ritmo: {
      comTrava: async (_org, _canalId, acao) =>
        acao({ decidir: async () => ({ liberado: true, esperaMs: 0 }), registrar: async () => {} }),
    },
    enviar: async () => ({ ok: true }),
    registro: {
      tarefaCriada: async () => {},
      tarefaFechada: async (_org, t, status) => {
        registros.push(`fechada:${t.id}:${status}`);
      },
      avisoEntregue: async () => {},
    },
  };
  return { d, registros };
}

async function conversa(): Promise<{ contato: string; conversa: string }> {
  const contato = randomUUID();
  const id = randomUUID();
  await pool.query(
    "insert into contacts(id, organization_id, name, phone_number) values ($1, $2, 'Vagner Fictício', $3)",
    [contato, ORG, `+55279${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`],
  );
  await pool.query(
    `insert into conversations(id, organization_id, contact_id, channel_session_id, status, is_group)
     values ($1, $2, $3, $4, 'open', false)`,
    [id, ORG, contato, CANAL],
  );
  return { contato, conversa: id };
}

async function casoComTarefa(): Promise<{ caso: string; conversa: string }> {
  const { conversa: cv } = await conversa();
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_cases(organization_id, conversation_id, title, summary, blocker, kind)
     values ($1, $2, 'Pedido de receita', 'resumo', 'bloqueio', 'clinico') returning id`,
    [ORG, cv],
  );
  await processarCasoAberto(deps().d, ORG, rows[0]!.id);
  return { caso: rows[0]!.id, conversa: cv };
}

async function handoffComTarefa(): Promise<{ contato: string; conversa: string; item: string }> {
  const { contato, conversa: cv } = await conversa();
  await pool.query("update conversations set last_handoff_at = now() where id = $1", [cv]);
  const { rows } = await pool.query<{ id: string }>(
    `insert into agent_inbox_items(organization_id, kind, severity, title, ref_kind, ref_id)
     values ($1, 'handoff', 'critical', 'Pediu uma pessoa', 'contact', $2) returning id`,
    [ORG, contato],
  );
  await processarHandoff(deps().d, ORG, rows[0]!.id, contato);
  return { contato, conversa: cv, item: rows[0]!.id };
}

async function statusDaTarefa(coluna: "case_id" | "aviso_id", id: string): Promise<string> {
  const { rows } = await pool.query<{ status: string }>(
    `select status from crm_tasks where organization_id = $1 and ${coluna} = $2`,
    [ORG, id],
  );
  return rows[0]!.status;
}

async function mensagem(contato: string, cv: string, m: { direction: string; sent_via: string; sent_by_user_id: string | null }) {
  await pool.query(
    `insert into messages(organization_id, conversation_id, channel_session_id, contact_id, type, direction,
                          status, body, sent_via, sent_by_user_id)
     values ($1, $2, $3, $4, 'text', $5, 'sent', 'oi', $6, $7)`,
    [ORG, cv, CANAL, contato, m.direction, m.sent_via, m.sent_by_user_id],
  );
}

beforeAll(async () => {
  for (const [id, nome] of [
    [ORG, "Avisos fechamento"],
    [OUTRA, "Outra fechamento"],
  ]) {
    await pool.query(
      "insert into organizations(id,slug,legal_name,display_name) values($1::uuid,$1::text,$2,$2)",
      [id, nome],
    );
  }
  await pool.query("insert into auth.users(id,email) values($1,$2)", [DONO, `${DONO}@fechamento.test`]);
  await pool.query(
    `insert into user_organizations(user_id, organization_id, role, accepted_at, whatsapp_avisos)
     values ($1, $2, 'agent', now(), '5527990001301')`,
    [DONO, ORG],
  );
  await pool.query(
    `insert into channel_sessions(id, organization_id, provider, waha_session_name, status, webhook_secret_encrypted)
     values ($1, $2, 'waha', $3, 'WORKING', '\\x00'::bytea)`,
    [CANAL, ORG, `fechamento-${CANAL.slice(0, 8)}`],
  );
  for (const assunto of ["clinico", "padrao"]) {
    await pool.query(
      "insert into responsaveis_por_assunto(organization_id, assunto, user_id) values ($1, $2, $3)",
      [ORG, assunto, DONO],
    );
  }
});

describe("avisos ao responsável — a tarefa fecha", () => {
  it("o desfecho do caso fecha a tarefa: resolvido e escalado → done, cancelado → cancelled, esperando o cliente → continua aberta", async () => {
    for (const [statusDoCaso, esperado] of [
      ["resolved", "done"],
      ["escalated", "done"],
      ["cancelled", "cancelled"],
      ["awaiting_lead", "pending"],
    ] as const) {
      const { caso } = await casoComTarefa();
      const { d, registros } = deps();
      const fechadas = await fecharTarefaDoCaso(d, ORG, caso, statusDoCaso);
      expect(await statusDaTarefa("case_id", caso), statusDoCaso).toBe(esperado);
      expect(fechadas).toBe(esperado === "pending" ? 0 : 1);
      expect(registros).toHaveLength(fechadas);
    }
  });

  it("concluir a tarefa na tela de Tarefas não fecha o caso", async () => {
    const { caso } = await casoComTarefa();
    await pool.query("update crm_tasks set status = 'done' where organization_id = $1 and case_id = $2", [ORG, caso]);
    const { rows } = await pool.query<{ status: string }>("select status from agent_cases where id = $1", [caso]);
    expect(rows[0]!.status).toBe("awaiting_human");
  });

  it("a conversa que volta para a IA fecha a tarefa do pedido de atendente", async () => {
    const { conversa: cv, item } = await handoffComTarefa();
    expect(await fecharTarefasDoHandoff(deps().d, ORG, cv)).toBe(1);
    expect(await statusDaTarefa("aviso_id", item)).toBe("done");
  });

  it("mensagem do paciente ou da IA não fecha a tarefa; a primeira da equipe fecha na rodada de hora em hora", async () => {
    const { contato, conversa: cv, item } = await handoffComTarefa();
    await mensagem(contato, cv, { direction: "inbound", sent_via: "crm", sent_by_user_id: null });
    await mensagem(contato, cv, { direction: "outbound", sent_via: "ai", sent_by_user_id: null });
    await fecharTarefasDeHandoffRespondidas(deps().d);
    expect(await statusDaTarefa("aviso_id", item)).toBe("pending");

    await mensagem(contato, cv, { direction: "outbound", sent_via: "user", sent_by_user_id: DONO });
    expect(await fecharTarefasDeHandoffRespondidas(deps().d)).toBeGreaterThanOrEqual(1);
    expect(await statusDaTarefa("aviso_id", item)).toBe("done");
  });

  it("id de outra organização não fecha nada", async () => {
    const { caso } = await casoComTarefa();
    const { conversa: cv, item } = await handoffComTarefa();
    expect(await fecharTarefaDoCaso(deps().d, OUTRA, caso, "resolved")).toBe(0);
    expect(await fecharTarefasDoHandoff(deps().d, OUTRA, cv)).toBe(0);
    expect(await statusDaTarefa("case_id", caso)).toBe("pending");
    expect(await statusDaTarefa("aviso_id", item)).toBe("pending");
  });
});
```

Crie `lib/avisos-ao-responsavel/handler.test.ts`. Nenhum nome de provider aqui: `pnpm lint:channels` varre os testes de `lib/`.

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_APP_URL: "https://crm.clinica.test" } }));
vi.mock("@/lib/agent-engine/db/request-pool", () => ({ getRequestPool: vi.fn(() => ({ query: vi.fn() })) }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn(async () => undefined) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(() => ({})) }));
vi.mock("@/lib/tarefas/atividade", () => ({ registraAtividadeDaTarefa: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/channels", () => ({ getAdapter: vi.fn() }));
vi.mock("@/lib/avisos-ao-responsavel/motor", () => ({
  processarCasoAberto: vi.fn(async () => "registrado"),
  processarHandoff: vi.fn(async () => "registrado"),
  processarLembrete: vi.fn(async () => "registrado"),
  fecharTarefaDoCaso: vi.fn(async () => 1),
  fecharTarefasDoHandoff: vi.fn(async () => 1),
  fecharTarefasDeHandoffRespondidas: vi.fn(async () => 0),
  esvaziarAvisosPendentes: vi.fn(async () => ({ tentados: 0, enviados: 0 })),
}));

import { audit } from "@/lib/audit";
import { getAdapter } from "@/lib/channels";
import type { EventRow } from "@/lib/event-log/dispatcher";
import {
  avisosAoResponsavelHandler,
  enviarPeloCanal,
  registroDeProducao,
  tratarEvento,
} from "@/lib/avisos-ao-responsavel/handler";
import {
  fecharTarefaDoCaso,
  fecharTarefasDoHandoff,
  processarCasoAberto,
  processarHandoff,
  processarLembrete,
  type DepsDoAviso,
} from "@/lib/avisos-ao-responsavel/motor";
import { registraAtividadeDaTarefa } from "@/lib/tarefas/atividade";

const ORG = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const REF = "33333333-3333-4333-8333-333333333333";
const deps = {} as DepsDoAviso;

function linha(event_type: string, payload: Record<string, unknown>): EventRow {
  return {
    id: "ev-1",
    organization_id: ORG,
    event_type,
    entity_kind: "x",
    entity_id: null,
    payload,
    metadata: {},
    consumed_by: [],
    attempts: 0,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("tratarEvento — cada evento vai à sua porta, com a organização da linha", () => {
  it("caso aberto chama o motor com o id do caso", async () => {
    expect(await tratarEvento(deps, linha("ai.case_opened", { case_id: ID }))).toBe("registrado");
    expect(processarCasoAberto).toHaveBeenCalledWith(deps, ORG, ID);
  });

  it("aviso da Central: handoff de contato e lembrete de caso entram; urgência de conversa e outros kinds não", async () => {
    await tratarEvento(deps, linha("central.aviso_criado", { item_id: ID, kind: "handoff", ref_kind: "contact", ref_id: REF }));
    await tratarEvento(deps, linha("central.aviso_criado", { item_id: ID, kind: "case_stale", ref_kind: "agent_case", ref_id: REF }));
    expect(
      await tratarEvento(deps, linha("central.aviso_criado", { item_id: ID, kind: "handoff", ref_kind: "conversation", ref_id: REF })),
    ).toBeNull();
    expect(
      await tratarEvento(deps, linha("central.aviso_criado", { item_id: ID, kind: "routing_unassigned", ref_kind: "conversation", ref_id: REF })),
    ).toBeNull();
    expect(processarHandoff).toHaveBeenCalledTimes(1);
    expect(processarHandoff).toHaveBeenCalledWith(deps, ORG, ID, REF);
    expect(processarLembrete).toHaveBeenCalledWith(deps, ORG, ID, REF);
  });

  it("caso fechado e conversa devolvida à IA fecham as tarefas", async () => {
    expect(await tratarEvento(deps, linha("ai.case_closed", { case_id: ID, status: "resolved" }))).toBe("tarefas_fechadas:1");
    expect(fecharTarefaDoCaso).toHaveBeenCalledWith(deps, ORG, ID, "resolved");
    expect(await tratarEvento(deps, linha("ai.handoff_resolved", { conversation_id: REF }))).toBe("tarefas_fechadas:1");
    expect(fecharTarefasDoHandoff).toHaveBeenCalledWith(deps, ORG, REF);
  });

  it("id que não é uuid não chega ao banco", async () => {
    expect(await tratarEvento(deps, linha("ai.case_opened", { case_id: "1; drop table x" }))).toBeNull();
    expect(processarCasoAberto).not.toHaveBeenCalled();
  });
});

describe("o handler do event_log", () => {
  it("nulo vira skipped; erro vira error com a mensagem curta", async () => {
    expect(await avisosAoResponsavelHandler.handle(linha("ai.case_opened", {}))).toMatchObject({
      consumer_key: "avisos-ao-responsavel",
      status: "skipped",
    });
    vi.mocked(processarCasoAberto).mockRejectedValueOnce(new Error("x".repeat(500)));
    const r = await avisosAoResponsavelHandler.handle(linha("ai.case_opened", { case_id: ID }));
    expect(r.status).toBe("error");
    expect(r.detail!.length).toBeLessThanOrEqual(200);
  });
});

describe("enviarPeloCanal — fala com o canal só pela costura de lib/channels", () => {
  const canal = { provider: "x" as never, sessionRef: "sessao-1" };
  function adaptador(o: { configurado?: boolean; destino?: string | null; envio?: () => Promise<unknown> } = {}) {
    const send = vi.fn(o.envio ?? (async () => ({ externalId: "e1" })));
    const resolveRecipient = vi.fn(() => (o.destino === undefined ? "destino-1" : o.destino));
    vi.mocked(getAdapter).mockReturnValue({
      isConfigured: () => o.configurado ?? true,
      resolveRecipient,
      send,
      codes: { notConfigured: "nao_configurado", sendFailed: "envio_falhou", unknownError: "desconhecido" },
    } as never);
    return { send, resolveRecipient };
  }

  it("envia texto para o número em E.164 pela sessão da clínica", async () => {
    const { send, resolveRecipient } = adaptador();
    expect(await enviarPeloCanal(ORG, canal, "5527990001201", "oi")).toEqual({ ok: true });
    expect(resolveRecipient).toHaveBeenCalledWith({
      isGroup: false,
      groupChatId: null,
      phoneNumber: "+5527990001201",
      waIdentity: null,
    });
    expect(send).toHaveBeenCalledWith({ organizationId: ORG, sessionRef: "sessao-1", to: "destino-1", kind: "text", body: "oi" });
  });

  it("canal não configurado e envio que lança tentam de novo; destino que não resolve, não", async () => {
    adaptador({ configurado: false });
    expect(await enviarPeloCanal(ORG, canal, "5527990001201", "oi")).toEqual({ ok: false, erro: "nao_configurado", definitivo: false });
    adaptador({ destino: null });
    expect(await enviarPeloCanal(ORG, canal, "5527990001201", "oi")).toEqual({ ok: false, erro: "envio_falhou", definitivo: true });
    adaptador({ envio: async () => Promise.reject(new Error("timeout")) });
    expect(await enviarPeloCanal(ORG, canal, "5527990001201", "oi")).toEqual({ ok: false, erro: "envio_falhou", definitivo: false });
  });
});

describe("registroDeProducao — a tarefa do sistema audita sem ator", () => {
  const tarefa = { id: ID, title: "Pedido", due_date: "2026-12-06T12:00:00Z", priority: "high", lead_id: REF, contact_id: null } as never;

  it("tarefa criada: crm_task.created sem ator e a linha do tempo como sistema", async () => {
    await registroDeProducao().tarefaCriada(ORG, tarefa);
    expect(audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "crm_task.created", organizationId: ORG, resourceType: "crm_tasks", resourceId: ID }),
    );
    expect(vi.mocked(audit).mock.calls[0]![0]).not.toHaveProperty("actorUserId");
    expect(registraAtividadeDaTarefa).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ tipo: "task_created", actorUserId: null }),
    );
  });

  it("tarefa cancelada audita, mas não vira 'tarefa concluída' na linha do tempo", async () => {
    await registroDeProducao().tarefaFechada(ORG, tarefa, "cancelled");
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: "crm_task.updated" }));
    expect(registraAtividadeDaTarefa).not.toHaveBeenCalled();
  });
});
```

Crie `lib/tarefas/atividade.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";

const emit = vi.hoisted(() => vi.fn(async (_s: unknown, _i: Record<string, unknown>) => ({ ok: true })));
vi.mock("@/lib/leads/activity-emitter", () => ({ emitLeadActivity: emit }));

import { registraAtividadeDaTarefa } from "@/lib/tarefas/atividade";

const tarefa = {
  id: "t1",
  title: "Pedido de receita",
  due_date: "2026-12-06T12:00:00Z",
  priority: "high" as const,
  lead_id: "l1",
  contact_id: "c1",
};

beforeEach(() => emit.mockClear());

describe("registraAtividadeDaTarefa — quem fez", () => {
  it("pessoa: o ator é o usuário", async () => {
    await registraAtividadeDaTarefa({} as never, { organizationId: "o1", tarefa, tipo: "task_created", actorUserId: "u1" });
    expect(emit.mock.calls[0]![1]).toMatchObject({ actor: { type: "user", id: "u1" } });
  });

  it("sistema (avisos ao responsável): sem usuário, o ator é o próprio produto", async () => {
    await registraAtividadeDaTarefa({} as never, { organizationId: "o1", tarefa, tipo: "task_created", actorUserId: null });
    expect(emit.mock.calls[0]![1]).toMatchObject({ actor: { type: "webhook_source", id: "sistema" } });
  });
});
```

Crie `tests/unit/avisos-ao-responsavel-registrado.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { getRegisteredHandlers } from "@/lib/event-log/dispatcher";
import { ensureHandlersRegistered } from "@/lib/event-log/register-handlers";

describe("avisos ao responsável — consumidor registrado", () => {
  it("o handler está no registro, por último, e escuta os quatro eventos", () => {
    ensureHandlersRegistered();
    const handlers = getRegisteredHandlers();
    expect(handlers.at(-1)?.key).toBe("avisos-ao-responsavel");
    expect([...handlers.at(-1)!.events].sort()).toEqual(
      ["ai.case_closed", "ai.case_opened", "ai.handoff_resolved", "central.aviso_criado"],
    );
  });
});
```

Em `app/api/v1/cron/case-stale-watcher/route.test.ts`, depois da linha `vi.mock("@/lib/supabase/admin", ...)`, acrescente:

```ts
vi.mock("@/lib/avisos-ao-responsavel/handler", () => ({
  rodadaDeHoraEmHora: vi.fn(async () => ({ tentados: 2, enviados: 1, tarefas_fechadas: 1 })),
}));
```

ao lado dos outros imports:

```ts
import { rodadaDeHoraEmHora } from "@/lib/avisos-ao-responsavel/handler";
```

e, no fim do `describe("case-stale-watcher", ...)`:

```ts
  it("a mesma rodada entrega os avisos pendentes e fecha as tarefas de pedido de atendente respondidas", async () => {
    vi.mocked(createAdminClient).mockReturnValue(admin([], false, vazio()) as never);
    const { POST } = await import("./route");
    const corpo = await (await POST(req())).json();
    expect(rodadaDeHoraEmHora).toHaveBeenCalledTimes(1);
    expect(corpo.data.avisos_ao_responsavel).toEqual({ tentados: 2, enviados: 1, tarefas_fechadas: 1 });
  });

  it("a rodada dos avisos quebrada não derruba a do lembrete", async () => {
    vi.mocked(rodadaDeHoraEmHora).mockRejectedValueOnce(new Error("banco fora"));
    vi.mocked(createAdminClient).mockReturnValue(admin([], false, vazio()) as never);
    const { POST } = await import("./route");
    const r = await POST(req());
    expect(r.status).toBe(200);
    expect((await r.json()).data.avisos_ao_responsavel).toBeNull();
  });
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm vitest run lib/avisos-ao-responsavel/handler.test.ts lib/tarefas/atividade.test.ts tests/unit/avisos-ao-responsavel-registrado.test.ts app/api/v1/cron/case-stale-watcher/route.test.ts`
Expected: FAIL. `handler.ts` não existe (`Failed to load url @/lib/avisos-ao-responsavel/handler`); em `atividade.test.ts`, o ator sai `{ type: "user", id: null }`.

Run: `pnpm test:db tests/invariants/avisos-ao-responsavel-fechamento.test.ts`
Expected: FAIL. `fecharTarefaDoCaso is not a function`.

- [ ] **Step 3: Implementar**

Em `lib/tarefas/atividade.ts`, o parâmetro passa a aceitar o sistema:

```ts
    tipo: "task_created" | "task_completed";
    /** Nulo = a tarefa nasceu ou fechou pelo sistema (avisos ao responsável, Decisão do plano 14). */
    actorUserId: string | null;
```

e o ator do `emitLeadActivity` vira:

```ts
    actor: args.actorUserId ? { type: "user", id: args.actorUserId } : { type: "webhook_source", id: "sistema" },
```

Em `lib/audit/actions.ts`, logo antes do `] as const;` (depois de `"ai.organization_resumed",`):

```ts
  // Avisos ao responsável (migration 0456, spec 2026-12-05). O metadata do
  // primeiro diz só `preenchido`, nunca o número.
  "team.whatsapp_avisos_changed",
  "ai.responsaveis_por_assunto_configurados",
  "ai.aviso_ao_responsavel_entregue",
```

Em `lib/avisos-ao-responsavel/motor.ts`, acrescente `statusDaTarefaPeloDesfecho,` ao import de `./regras` (em ordem alfabética, depois de `primeiroNome,`) e, logo depois de `esvaziarAvisosPendentes`, as três funções:

```ts
// ---------------------------------------------------------------- fechar

/**
 * `ai.case_closed`: a tarefa do caso acompanha o desfecho (Decisão do plano 4).
 * Só fecha tarefa ainda aberta. O caminho inverso não existe de propósito:
 * concluir a tarefa na tela de Tarefas NÃO fecha o caso.
 */
export async function fecharTarefaDoCaso(
  deps: DepsDoAviso,
  org: string,
  caseId: string,
  statusDoCaso: string,
): Promise<number> {
  const novo = statusDaTarefaPeloDesfecho(statusDoCaso);
  if (!novo) return 0;
  const { rows } = await deps.db.query<TarefaGravada>(
    `update crm_tasks set status = $3
      where organization_id = $1 and case_id = $2 and status in ('pending', 'in_progress')
     returning ${COLUNAS_DA_TAREFA}`,
    [org, caseId, novo],
  );
  for (const tarefa of rows) await deps.registro.tarefaFechada(org, tarefa, novo);
  return rows.length;
}

/** `ai.handoff_resolved`: a conversa voltou para a IA, e a tarefa do pedido de atendente fecha. */
export async function fecharTarefasDoHandoff(
  deps: DepsDoAviso,
  org: string,
  conversationId: string,
): Promise<number> {
  const { rows } = await deps.db.query<TarefaGravada>(
    `update crm_tasks set status = 'done'
      where organization_id = $1 and status in ('pending', 'in_progress')
        and id in (select tarefa_id from avisos_ao_responsavel
                    where organization_id = $1 and origem = 'handoff' and conversation_id = $2)
     returning ${COLUNAS_DA_TAREFA}`,
    [org, conversationId],
  );
  for (const tarefa of rows) await deps.registro.tarefaFechada(org, tarefa, "done");
  return rows.length;
}

/**
 * A rodada de hora em hora: fecha a tarefa do pedido de atendente quando a
 * EQUIPE já escreveu ao paciente depois do aviso — mensagem `outbound` com
 * autor humano (`sent_by_user_id`) ou digitada no celular da clínica
 * (`sent_via` 'user'/'external_device'). A IA e o paciente não contam. Não há
 * evento drenável de "primeira mensagem" (Decisão do plano 4), por isso a
 * varredura. Todas as organizações, cada uma casando só consigo mesma.
 */
export async function fecharTarefasDeHandoffRespondidas(deps: DepsDoAviso): Promise<number> {
  const { rows } = await deps.db.query<TarefaGravada & { organization_id: string }>(
    `update crm_tasks t set status = 'done'
      where t.status in ('pending', 'in_progress')
        and exists (
          select 1 from avisos_ao_responsavel a
           where a.organization_id = t.organization_id and a.tarefa_id = t.id
             and a.origem = 'handoff' and a.conversation_id is not null
             and exists (
               select 1 from messages m
                where m.organization_id = a.organization_id and m.conversation_id = a.conversation_id
                  and m.direction = 'outbound' and m.created_at > a.created_at
                  and (m.sent_by_user_id is not null or m.sent_via in ('user', 'external_device'))))
     returning organization_id, ${COLUNAS_DA_TAREFA}`,
  );
  for (const { organization_id, ...tarefa } of rows) {
    await deps.registro.tarefaFechada(organization_id, tarefa, "done");
  }
  return rows.length;
}
```

Crie `lib/avisos-ao-responsavel/handler.ts`:

```ts
/**
 * AVISOS AO RESPONSÁVEL — o consumidor do event_log e as portas de produção
 * (spec 2026-12-05).
 *
 * Escuta quatro eventos que JÁ existem — nenhum gatilho novo, nenhum HTTP em
 * transação de banco:
 *   - `ai.case_opened`       → tarefa + WhatsApp ao dono do assunto;
 *   - `ai.case_closed`       → a tarefa do caso acompanha o desfecho;
 *   - `central.aviso_criado` → pedido de atendente (handoff de contato) e
 *                              lembrete de caso parado (`case_stale`);
 *   - `ai.handoff_resolved`  → a tarefa do pedido de atendente fecha.
 *
 * O envio fala com o canal SÓ por `getAdapter` (nenhum nome de provider aqui,
 * `pnpm lint:channels`) e NUNCA por `sendMessageHandler`, que criaria conversa
 * e mensagem com o número da equipe.
 */
import type pg from "pg";
import { z } from "zod";

import { getRequestPool } from "@/lib/agent-engine/db/request-pool";
import { decidePacing } from "@/lib/agent-engine/pacing/engine";
import { loadChannelKnobs, loadPacingState, recordSend } from "@/lib/agent-engine/pacing/store";
import type { Queryable } from "@/lib/agent-engine/queue/queue";
import { audit } from "@/lib/audit";
import { getAdapter } from "@/lib/channels";
import { capabilitiesOf } from "@/lib/channels/capabilities";
import type { ChannelProvider } from "@/lib/channels/types";
import { env } from "@/lib/env";
import type { EventHandler, EventRow } from "@/lib/event-log/dispatcher";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { registraAtividadeDaTarefa } from "@/lib/tarefas/atividade";

import {
  esvaziarAvisosPendentes,
  fecharTarefaDoCaso,
  fecharTarefasDeHandoffRespondidas,
  fecharTarefasDoHandoff,
  processarCasoAberto,
  processarHandoff,
  processarLembrete,
  type CanalDoAviso,
  type DecisaoDeRitmo,
  type DepsDoAviso,
  type PortaDoRitmo,
  type ResultadoDoEnvio,
} from "./motor";

export const CHAVE_DOS_AVISOS = "avisos-ao-responsavel";
export const EVENTOS_DOS_AVISOS = [
  "ai.case_opened",
  "ai.case_closed",
  "central.aviso_criado",
  "ai.handoff_resolved",
] as const;

const UMA_HORA_MS = 3_600_000;
const uuid = z.string().uuid();

/** O id do payload só segue se for uuid: o motor o passa a `$n::uuid`. */
function idDe(valor: unknown): string | null {
  return uuid.safeParse(valor).success ? (valor as string) : null;
}

function mensagemDe(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).slice(0, 200);
}

/** Nulo = nada a fazer com este evento. A organização vem SEMPRE da linha do event_log. */
export async function tratarEvento(deps: DepsDoAviso, row: EventRow): Promise<string | null> {
  const org = row.organization_id;
  const p = row.payload;
  switch (row.event_type) {
    case "ai.case_opened": {
      const caseId = idDe(p.case_id);
      return caseId ? processarCasoAberto(deps, org, caseId) : null;
    }
    case "ai.case_closed": {
      const caseId = idDe(p.case_id);
      if (!caseId || typeof p.status !== "string") return null;
      const fechadas = await fecharTarefaDoCaso(deps, org, caseId, p.status);
      return fechadas > 0 ? `tarefas_fechadas:${fechadas}` : null;
    }
    case "central.aviso_criado": {
      const itemId = idDe(p.item_id);
      const refId = idDe(p.ref_id);
      if (!itemId || !refId) return null;
      // Só o pedido de atendente de `performHumanHandoff` (ref no contato); o
      // alerta de urgência (ref na conversa) fica só na Central (Decisão do plano 5).
      if (p.kind === "handoff" && p.ref_kind === "contact") return processarHandoff(deps, org, itemId, refId);
      if (p.kind === "case_stale" && p.ref_kind === "agent_case") return processarLembrete(deps, org, itemId, refId);
      return null;
    }
    case "ai.handoff_resolved": {
      const conversationId = idDe(p.conversation_id);
      if (!conversationId) return null;
      const fechadas = await fecharTarefasDoHandoff(deps, org, conversationId);
      return fechadas > 0 ? `tarefas_fechadas:${fechadas}` : null;
    }
    default:
      return null;
  }
}

/**
 * O ritmo do número com a MESMA trava de `runBeforeSend`
 * (`pg_advisory_xact_lock(hashtext(<canal>))`): o aviso à equipe e a fala da IA
 * entram na mesma fila do número e não furam o intervalo um do outro.
 * ponytail: o envio HTTP acontece com a transação aberta, como no runBeforeSend;
 * separar pede reservar o horário e soltar a trava antes do envio.
 */
async function comTravaDoNumero<T>(
  pool: pg.Pool,
  org: string,
  canalId: string,
  acao: (porta: PortaDoRitmo) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [canalId]);
    const resultado = await acao({
      decidir: (agora) => decidirRitmo(client, org, canalId, agora),
      // RESPOSTA, como a decisão: não gasta o teto de prospecção (Decisão do plano 11).
      registrar: (quando) => recordSend(client, org, canalId, quando, { resposta: true }),
    });
    await client.query("commit");
    return resultado;
  } catch (err) {
    await client.query("rollback").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Mesmo cálculo de `aviso-fora-do-horario.ts`. Sem ritmo legível, não sai e volta em 1 h. */
async function decidirRitmo(db: Queryable, org: string, canalId: string, agora: Date): Promise<DecisaoDeRitmo> {
  try {
    const cfg = await loadChannelKnobs(db, org, canalId);
    const { rows } = await db.query<{ provider: string; daily_message_limit: number | null }>(
      "select provider, daily_message_limit from channel_sessions where organization_id = $1 and id = $2",
      [org, canalId],
    );
    const state = await loadPacingState(db, org, canalId, {
      now: agora,
      timezone: cfg.knobs.timezone,
      numberActivatedAt: cfg.numberActivatedAt,
    });
    const decisao = decidePacing({
      now: agora,
      knobs: cfg.knobs,
      state,
      crmDailyLimit: rows[0]?.daily_message_limit ?? null,
      banRisk: rows[0] ? capabilitiesOf(rows[0].provider as ChannelProvider).banRisk : true,
      resposta: true,
    });
    return decisao.allow
      ? { liberado: true, esperaMs: decisao.waitMs }
      : { liberado: false, proximaEm: decisao.nextAllowedAt };
  } catch (err) {
    logger.warn("[avisos-ao-responsavel] ritmo indisponível — aviso adiado", {
      organization_id: org,
      error: mensagemDe(err),
    });
    return { liberado: false, proximaEm: new Date(agora.getTime() + UMA_HORA_MS) };
  }
}

/** O texto vai ao celular da pessoa pelo número da clínica, pela costura de `lib/channels`. */
export async function enviarPeloCanal(
  org: string,
  canal: CanalDoAviso,
  digitos: string,
  texto: string,
): Promise<ResultadoDoEnvio> {
  const adapter = getAdapter(canal.provider);
  if (!adapter.isConfigured()) return { ok: false, erro: adapter.codes.notConfigured, definitivo: false };
  const to = adapter.resolveRecipient({ isGroup: false, groupChatId: null, phoneNumber: `+${digitos}`, waIdentity: null });
  if (!to) return { ok: false, erro: adapter.codes.sendFailed, definitivo: true };
  try {
    await adapter.send({ organizationId: org, sessionRef: canal.sessionRef, to, kind: "text", body: texto });
    return { ok: true };
  } catch (err) {
    logger.warn("[avisos-ao-responsavel] envio falhou", { organization_id: org, error: mensagemDe(err) });
    return { ok: false, erro: adapter.codes.sendFailed, definitivo: false };
  }
}

async function semLancar(nome: string, org: string, efeito: () => Promise<unknown>): Promise<void> {
  try {
    await efeito();
  } catch (err) {
    logger.warn(`[avisos-ao-responsavel] ${nome} falhou`, { organization_id: org, error: mensagemDe(err) });
  }
}

/** Auditoria e linha do tempo. A tarefa do sistema não tem ator (Decisão do plano 14). */
export function registroDeProducao(): DepsDoAviso["registro"] {
  return {
    tarefaCriada: (org, tarefa) =>
      semLancar("registro da tarefa criada", org, async () => {
        await audit({
          action: "crm_task.created",
          organizationId: org,
          resourceType: "crm_tasks",
          resourceId: tarefa.id,
          metadata: { origem: "avisos_ao_responsavel", due_date: tarefa.due_date, priority: tarefa.priority },
        });
        await registraAtividadeDaTarefa(createAdminClient(), {
          organizationId: org,
          tarefa,
          tipo: "task_created",
          actorUserId: null,
        });
      }),
    tarefaFechada: (org, tarefa, status) =>
      semLancar("registro da tarefa fechada", org, async () => {
        await audit({
          action: "crm_task.updated",
          organizationId: org,
          resourceType: "crm_tasks",
          resourceId: tarefa.id,
          metadata: { origem: "avisos_ao_responsavel", campos: ["status"], status },
        });
        if (status === "done") {
          await registraAtividadeDaTarefa(createAdminClient(), {
            organizationId: org,
            tarefa,
            tipo: "task_completed",
            actorUserId: null,
          });
        }
      }),
    avisoEntregue: (org, aviso) =>
      semLancar("registro do aviso entregue", org, () =>
        audit({
          action: "ai.aviso_ao_responsavel_entregue",
          organizationId: org,
          resourceType: "avisos_ao_responsavel",
          resourceId: aviso.id,
          metadata: { origem: aviso.origem, responsavel_user_id: aviso.responsavel_user_id },
        }),
      ),
  };
}

export function depsDeProducao(): DepsDoAviso {
  const pool = getRequestPool();
  return {
    db: pool,
    agora: () => new Date(),
    urlDoApp: env.NEXT_PUBLIC_APP_URL,
    esperar: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    ritmo: { comTrava: (org, canalId, acao) => comTravaDoNumero(pool, org, canalId, acao) },
    enviar: enviarPeloCanal,
    registro: registroDeProducao(),
  };
}

export const avisosAoResponsavelHandler: EventHandler = {
  key: CHAVE_DOS_AVISOS,
  events: [...EVENTOS_DOS_AVISOS],
  async handle(row) {
    try {
      const detalhe = await tratarEvento(depsDeProducao(), row);
      return detalhe === null
        ? { consumer_key: CHAVE_DOS_AVISOS, status: "skipped" }
        : { consumer_key: CHAVE_DOS_AVISOS, status: "ok", detail: detalhe };
    } catch (err) {
      // O motor é idempotente (índices únicos + reserva de 10 min): o retry do dreno é seguro.
      return { consumer_key: CHAVE_DOS_AVISOS, status: "error", detail: mensagemDe(err) };
    }
  },
};

/** A rodada do cron de hora em hora (`case-stale-watcher`). */
export async function rodadaDeHoraEmHora(
  deps: DepsDoAviso = depsDeProducao(),
): Promise<{ tentados: number; enviados: number; tarefas_fechadas: number }> {
  const tarefas_fechadas = await fecharTarefasDeHandoffRespondidas(deps);
  const { tentados, enviados } = await esvaziarAvisosPendentes(deps);
  return { tentados, enviados, tarefas_fechadas };
}
```

Em `lib/event-log/register-handlers.ts`, acrescente o import (depois do de `clinicorpSincroniaHandler`):

```ts
import { avisosAoResponsavelHandler } from "@/lib/avisos-ao-responsavel/handler";
```

e, depois de `registerHandler(clinicorpSincroniaHandler);`:

```ts
  // Avisos ao responsável (migration 0456): tarefa + WhatsApp a quem resolve o
  // assunto. Por último: manda mensagem pela rede, como a Clinicorp acima.
  registerHandler(avisosAoResponsavelHandler);
```

Em `app/api/v1/cron/case-stale-watcher/route.ts`, acrescente o import:

```ts
import { rodadaDeHoraEmHora } from "@/lib/avisos-ao-responsavel/handler";
```

e troque o `return ok(...)` final por:

```ts
  // A mesma rodada de hora em hora entrega os avisos ao responsável que
  // esperavam a janela ou uma nova tentativa, e fecha as tarefas de pedido de
  // atendente que a equipe já respondeu (Decisão do plano 4). Quem audita é o
  // `registro` do motor, item a item, só quando houve efeito. Quebrar aqui não
  // derruba o lembrete, que já foi gravado acima.
  let avisosAoResponsavel: Awaited<ReturnType<typeof rodadaDeHoraEmHora>> | null = null;
  try {
    avisosAoResponsavel = await rodadaDeHoraEmHora();
  } catch (err) {
    logger.error("[case-stale-watcher] rodada dos avisos ao responsável falhou", {
      error: err instanceof Error ? err.message.slice(0, 200) : "erro desconhecido",
      requestId,
    });
  }

  return ok(
    {
      examinados: casos.length,
      avisados,
      ja_avisados: jaAvisados,
      avisos_ao_responsavel: avisosAoResponsavel,
    },
    { requestId },
  );
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm vitest run lib/avisos-ao-responsavel lib/tarefas/atividade.test.ts tests/unit/avisos-ao-responsavel-registrado.test.ts tests/unit/evento-comando-tem-consumidor.test.ts tests/unit/cron-audita-so-quando-ha-efeito.test.ts app/api/v1/cron/case-stale-watcher/route.test.ts app/api/v1/tasks`
Expected: PASS. `cron-audita-so-quando-ha-efeito` continua verde: a rota não ganhou `audit()` incondicional.

Run: `pnpm test:db tests/invariants/avisos-ao-responsavel-motor.test.ts tests/invariants/avisos-ao-responsavel-fechamento.test.ts`
Expected: PASS (13 + 5 casos).

Run: `pnpm lint:channels && NODE_OPTIONS=--max-old-space-size=6144 pnpm typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/avisos-ao-responsavel/motor.ts lib/avisos-ao-responsavel/handler.ts lib/avisos-ao-responsavel/handler.test.ts \
  lib/event-log/register-handlers.ts app/api/v1/cron/case-stale-watcher/route.ts app/api/v1/cron/case-stale-watcher/route.test.ts \
  lib/tarefas/atividade.ts lib/tarefas/atividade.test.ts lib/audit/actions.ts \
  tests/invariants/avisos-ao-responsavel-fechamento.test.ts tests/unit/avisos-ao-responsavel-registrado.test.ts
git commit -m "feat(avisos): consumidor do event_log, fechamento da tarefa e rodada de hora em hora"
```

---

### Task 6: A ingestão ignora o WhatsApp de aviso da equipe

**Files:**
- Create: `lib/avisos-ao-responsavel/numero-da-equipe.ts`
- Modify: `lib/waha/ingest.ts` (import; guarda depois do `ehEnderecavel` do inbound, ~linha 793, e do outbound, ~linha 1105)
- Test: `lib/avisos-ao-responsavel/numero-da-equipe.test.ts`, `lib/waha/ingest-numero-da-equipe.test.ts`

**Interfaces:**
- Consumes: `samePhone` (`@/lib/channels/phone-variants`); a coluna `user_organizations.whatsapp_avisos` (Task 1).
- Produces: `numeroEstaNaLista(telefone: string, numeros: ReadonlyArray<string>): boolean` e `ehNumeroDeAvisoDaEquipe(admin: SupabaseClient, org: string, telefone: string | null): Promise<boolean>`, que nunca lança.

- [ ] **Step 1: Escrever os testes que falham**

Crie `lib/avisos-ao-responsavel/numero-da-equipe.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";

import { ehNumeroDeAvisoDaEquipe, numeroEstaNaLista } from "@/lib/avisos-ao-responsavel/numero-da-equipe";

function banco(resposta: { data: unknown; error: { message: string } | null }) {
  const filtros: Array<[string, string, unknown]> = [];
  const from = vi.fn(() => {
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => (filtros.push(["eq", c, v]), q),
      is: (c: string, v: unknown) => (filtros.push(["is", c, v]), q),
      not: (c: string, _op: string, v: unknown) => (filtros.push(["not", c, v]), q),
      then: (ok: (r: unknown) => unknown, falha?: (e: unknown) => unknown) => Promise.resolve(resposta).then(ok, falha),
    };
    return q;
  });
  return { cliente: { from } as never, filtros, from };
}

describe("numeroEstaNaLista", () => {
  it("casa com e sem o nono dígito, e só com o número da lista", () => {
    expect(numeroEstaNaLista("+5527990002201", ["5527990002201"])).toBe(true);
    expect(numeroEstaNaLista("+552790002201", ["5527990002201"])).toBe(true);
    expect(numeroEstaNaLista("+5527990009999", ["5527990002201"])).toBe(false);
  });
});

describe("ehNumeroDeAvisoDaEquipe", () => {
  it("lê só os membros ativos desta organização", async () => {
    const b = banco({ data: [{ whatsapp_avisos: "5527990002201" }, { whatsapp_avisos: null }], error: null });
    expect(await ehNumeroDeAvisoDaEquipe(b.cliente, "org-1", "+5527990002201")).toBe(true);
    expect(b.from).toHaveBeenCalledWith("user_organizations");
    expect(b.filtros).toContainEqual(["eq", "organization_id", "org-1"]);
    expect(b.filtros).toContainEqual(["is", "revoked_at", null]);
  });

  it("na dúvida a mensagem passa: sem telefone ou com erro de leitura, não é da equipe", async () => {
    const vazio = banco({ data: [], error: null });
    expect(await ehNumeroDeAvisoDaEquipe(vazio.cliente, "org-1", null)).toBe(false);
    expect(vazio.from).not.toHaveBeenCalled();
    const quebrado = banco({ data: null, error: { message: "fora do ar" } });
    expect(await ehNumeroDeAvisoDaEquipe(quebrado.cliente, "org-1", "+5527990002201")).toBe(false);
  });
});
```

Crie `lib/waha/ingest-numero-da-equipe.test.ts` (dentro de `lib/waha/`, que `lint:channels` permite):

```ts
/**
 * O "ok" do responsável e o eco do próprio aviso (spec 2026-12-05).
 *
 * O WhatsApp que a clínica manda à equipe volta pelo webhook duas vezes: como
 * eco do envio (fromMe) e, se a pessoa responde, como mensagem que chega.
 * Nenhuma das duas é paciente: não vira contato, conversa nem turno da IA.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));
vi.mock("@/lib/avisos-ao-responsavel/numero-da-equipe", () => ({
  ehNumeroDeAvisoDaEquipe: vi.fn(async (_admin: unknown, _org: string, tel: string | null) => tel === "+5527990002201"),
}));

import { ehNumeroDeAvisoDaEquipe } from "@/lib/avisos-ao-responsavel/numero-da-equipe";
import { dispatchWahaEvent, type WahaEnvelope, type WahaPayload } from "@/lib/waha/ingest";

function bancoDeMentira() {
  const rpcs: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const messages: Array<Record<string, unknown>> = [];
  const consulta = () => {
    const q = { eq: () => q, in: () => q, limit: () => q, maybeSingle: async () => ({ data: null, error: null }) };
    return q;
  };
  const admin = {
    from: () => ({
      select: () => consulta(),
      insert: (linha: Record<string, unknown>) => ({
        select: () => ({
          maybeSingle: async () => {
            messages.push(linha);
            return { data: { id: `msg-${messages.length}` }, error: null };
          },
        }),
      }),
    }),
    rpc: async (fn: string, args: Record<string, unknown>) => {
      rpcs.push({ fn, args });
      if (fn === "fn_upsert_wa_contact") return { data: "contato-1", error: null };
      if (fn === "fn_upsert_wa_conversation") return { data: "conversa-1", error: null };
      return { data: null, error: null };
    },
  };
  return { admin, rpcs, messages };
}

const SESSION = { id: "sessao-1", organization_id: "org-1" };
const envelope = (payload: WahaPayload): WahaEnvelope => ({ event: "message.any", session: "default", payload });
const upserts = (rpcs: Array<{ fn: string }>) => rpcs.filter((c) => c.fn === "fn_upsert_wa_contact");

describe("a ingestão ignora o WhatsApp de aviso da equipe", () => {
  it("o 'ok' do responsável não vira contato nem mensagem", async () => {
    const { admin, rpcs, messages } = bancoDeMentira();
    await dispatchWahaEvent(
      admin as never,
      SESSION as never,
      envelope({ id: "false_5527990002201@c.us_3EB0A1", from: "5527990002201@c.us", fromMe: false, body: "ok" }),
      "req-1",
    );
    expect(ehNumeroDeAvisoDaEquipe).toHaveBeenCalledWith(admin, "org-1", "+5527990002201");
    expect(upserts(rpcs)).toEqual([]);
    expect(messages).toHaveLength(0);
  });

  it("o eco do próprio aviso (fromMe) também não", async () => {
    const { admin, rpcs, messages } = bancoDeMentira();
    await dispatchWahaEvent(
      admin as never,
      SESSION as never,
      envelope({
        id: "true_5527990002201@c.us_3EB0B2",
        from: "5527990002201@c.us",
        fromMe: true,
        body: "Atendimento para você (Clínico)",
      }),
      "req-1",
    );
    expect(upserts(rpcs)).toEqual([]);
    expect(messages).toHaveLength(0);
  });

  it("controle: paciente de verdade continua entrando", async () => {
    const { admin, rpcs, messages } = bancoDeMentira();
    await dispatchWahaEvent(
      admin as never,
      SESSION as never,
      envelope({ id: "false_5527990009999@c.us_3EB0C3", from: "5527990009999@c.us", fromMe: false, body: "oi" }),
      "req-1",
    );
    expect(upserts(rpcs).map((c) => (c as { args: Record<string, unknown> }).args.p_kind)).toEqual(["phone"]);
    expect(messages).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm vitest run lib/avisos-ao-responsavel/numero-da-equipe.test.ts lib/waha/ingest-numero-da-equipe.test.ts`
Expected: FAIL. O primeiro não resolve o módulo `numero-da-equipe`. No segundo, `ehNumeroDeAvisoDaEquipe` nunca é chamado e o upsert de contato acontece (`expected [ { fn: 'fn_upsert_wa_contact', … } ] to deeply equal []`).

- [ ] **Step 3: Implementar**

Crie `lib/avisos-ao-responsavel/numero-da-equipe.ts`:

```ts
/**
 * O WhatsApp de aviso da equipe NÃO é paciente (spec 2026-12-05).
 *
 * A ingestão pergunta isto antes de criar contato, nos dois caminhos (o "ok"
 * que a pessoa responde e o eco do aviso que a clínica mandou). Na dúvida, a
 * mensagem PASSA: descartar um paciente é pior que deixar entrar um "ok"
 * (Decisão do plano 13).
 * ponytail: uma leitura por mensagem; cache por organização se a ingestão pesar.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { samePhone } from "@/lib/channels/phone-variants";
import { logger } from "@/lib/logger";

/** `numeros` são os dígitos com DDI gravados em `user_organizations.whatsapp_avisos`. */
export function numeroEstaNaLista(telefone: string, numeros: ReadonlyArray<string>): boolean {
  return numeros.some((n) => samePhone(telefone, `+${n}`));
}

export async function ehNumeroDeAvisoDaEquipe(
  admin: SupabaseClient,
  org: string,
  telefone: string | null,
): Promise<boolean> {
  if (!telefone) return false;
  try {
    const { data, error } = await admin
      .from("user_organizations")
      .select("whatsapp_avisos")
      .eq("organization_id", org)
      .is("revoked_at", null)
      .not("whatsapp_avisos", "is", null);
    if (error) throw new Error(error.message);
    const numeros = (data ?? []).flatMap((l: { whatsapp_avisos: unknown }) =>
      typeof l.whatsapp_avisos === "string" ? [l.whatsapp_avisos] : [],
    );
    return numeroEstaNaLista(telefone, numeros);
  } catch (err) {
    logger.warn("[avisos-ao-responsavel] números da equipe ilegíveis — a mensagem segue", {
      organization_id: org,
      error: err instanceof Error ? err.message.slice(0, 200) : "erro desconhecido",
    });
    return false;
  }
}
```

Em `lib/waha/ingest.ts`, acrescente o import junto dos outros de `@/lib/...`:

```ts
import { ehNumeroDeAvisoDaEquipe } from "@/lib/avisos-ao-responsavel/numero-da-equipe";
```

No caminho de entrada, logo depois do bloco `if (!ehEnderecavel(parsed)) { … "inbound"); return; }` e antes de `const contactId = await upsertContact(`:

```ts
  // O "ok" de quem recebe os avisos ao responsável não é paciente: não vira
  // contato, conversa nem turno da IA (spec 2026-12-05). Na dúvida, passa.
  if (await ehNumeroDeAvisoDaEquipe(admin, session.organization_id, parsed.phone ?? telefoneAlternativoDe(p))) {
    return;
  }
```

No caminho de saída (`handleOutboundFromUserPhone`), logo depois do bloco `if (!ehEnderecavel(parsed)) { … "outbound"); return; }` e antes do comentário `// ECO DO PRÓPRIO ENVIO`:

```ts
  // O eco do aviso que a clínica mandou à equipe (e o que alguém digitar no
  // celular da clínica para esse número) não é conversa com paciente.
  if (await ehNumeroDeAvisoDaEquipe(admin, session.organization_id, parsed.phone ?? telefoneAlternativoDe(p))) {
    return;
  }
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm vitest run lib/avisos-ao-responsavel/numero-da-equipe.test.ts lib/waha/ $(grep -rl 'waha/ingest"' tests/unit)`
Expected: PASS. São 26 arquivos que dirigem a ingestão com bancos de mentira. Nos que não têm `.is`/`.not`, a leitura nova lança, cai no `catch` e a mensagem passa. Se algum falhar porque o falso conta as chamadas de `from` ou recusa tabela desconhecida, conserte o falso para responder `{ data: [], error: null }` a `user_organizations`; não mude a guarda.

Run: `pnpm lint:channels`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/avisos-ao-responsavel/numero-da-equipe.ts lib/avisos-ao-responsavel/numero-da-equipe.test.ts \
  lib/waha/ingest.ts lib/waha/ingest-numero-da-equipe.test.ts
git commit -m "feat(avisos): a ingestão ignora o WhatsApp de aviso da equipe"
```

---

### Task 7: "Avisar a equipe" fica inerte

**Files:**
- Modify: `lib/followup/engine.ts` (linha 34, 231-236, 245-254, 511-512, 555-581, 1437-1466)
- Modify: `lib/followup/validate-publish.ts:586-594` e `:604`
- Modify: `lib/followup/graph-schema.ts:400-406` (comentário), `lib/followup/node-handlers.ts:1043` (comentário), `lib/notifications/push-dos-avisos.ts:109-110` (comentário)
- Modify: `lib/followup/prazo-vencido.test.ts:92`
- Modify: `app/app/ai/followups/[id]/_components/nodes/nodeVisuals.ts:121-130` e `:208-211`, `NodePalette.tsx:7` e `:33`, `forms/NotifyTeamForm.tsx`, `NodeConfigPanel.tsx:136-141`
- Modify: `lib/i18n/dicionario.ts`
- Test: `tests/unit/followup-avisar-equipe.test.ts` (reescrito), `app/app/ai/followups/[id]/_components/nodes/nodeVisuals.test.ts`

**Interfaces:**
- Consumes: a data fix da migration 0456 (Task 1), que resolve os `followup_notify_team` abertos.
- Produces: `NODOS_DA_PALETA` (exportado de `nodeVisuals.ts`); `NotifyTeamForm()` sem props. Some de `lib/followup/engine.ts`: `AvisoParaEquipe`, `AdminClient.avisarEquipe` e o carimbo `aviso_equipe`. O tipo `notify_team` continua no schema; o motor só avança.

- [ ] **Step 1: Escrever os testes que falham**

Substitua o conteúdo de `tests/unit/followup-avisar-equipe.test.ts` por:

```ts
/**
 * A caixa "Avisar a equipe" (`notify_team`) do follow-up — DESATIVADA
 * (spec 2026-12-05, avisos ao responsável).
 *
 * Quem recebe o atendimento agora é o responsável do assunto, pelo WhatsApp
 * (`lib/avisos-ao-responsavel/`). Fluxo publicado com a caixa não quebra:
 *  1. o nó parseia e segue pela aresta `always`, sem abrir aviso e sem enviar nada;
 *  2. o adaptador de produção não tem mais `avisarEquipe`;
 *  3. o grafo ainda aceita o texto (fluxo antigo) e o publish não o exige mais;
 *  4. os avisos antigos do kind continuam com som e push, e o histórico antigo
 *     continua legível.
 */
import { describe, expect, it, vi } from "vitest";

import { createSupabaseAdminClient, runFollowupTick, type AdminClient } from "@/lib/followup/engine";
import { descreveEvento, resumoDoNo } from "@/lib/followup/eventos-legiveis";
import { flowGraphSchema, type FlowGraph } from "@/lib/followup/graph-schema";
import type { EnrollmentRow } from "@/lib/followup/node-handlers";
import { validateFlowForPublish } from "@/lib/followup/validate-publish";
import { pushDoAvisoDaCentral } from "@/lib/notifications/push-dos-avisos";
import { somDoAviso } from "@/lib/notifications/sons-da-org";

const ORG = "11111111-1111-4111-8111-111111111111";
const OUTRA_ORG = "99999999-9999-4999-8999-999999999999";
const CONTATO = "22222222-2222-4222-8222-222222222222";
const CONVERSA = "33333333-3333-4333-8333-333333333333";
const TEXTO = "Paciente não respondeu ao pós-consulta do dia 15";

function enrollment(): EnrollmentRow {
  const agora = new Date().toISOString();
  return {
    id: "e1",
    organization_id: ORG,
    pointer_id: "p1",
    version_id: "v1",
    contact_id: CONTATO,
    conversation_id: CONVERSA,
    current_node_id: "aviso",
    status: "active",
    next_eval_at: agora,
    claimed_until: null,
    attempts: 0,
    max_attempts: 3,
    last_error: null,
    steps_taken: 4,
    outcome: null,
    cancel_reason: null,
    started_at: agora,
    completed_at: null,
    updated_at: agora,
  };
}

const pos = { x: 0, y: 0 };
function grafo(texto = TEXTO): FlowGraph {
  return {
    nodes: [
      { id: "t1", type: "trigger", label: "Início", position: pos, config: {} },
      { id: "aviso", type: "notify_team", label: "Avisar dia 15", position: pos, config: { texto } },
      { id: "fim", type: "end", label: "Fim", position: pos, config: { outcome: "exhausted" } },
    ],
    edges: [
      { id: "a", source: "t1", target: "aviso", priority: 0, condition: { type: "always" } },
      { id: "b", source: "aviso", target: "fim", priority: 0, condition: { type: "always" } },
    ],
  };
}

function cenario() {
  const eventos: Array<Record<string, unknown>> = [];
  const patches: Array<Record<string, unknown>> = [];
  const enqueueJob = vi.fn(async () => {});
  const fila = [enrollment()];
  const db: AdminClient = {
    claimDueEnrollments: async () => fila.splice(0, fila.length),
    loadFlowGraph: async () => flowGraphSchema.parse(grafo()),
    loadLeadFacts: async () => ({ lead_stage: null, tags: [], steps_taken: 0, last_outcome: null }),
    loadEnrollmentEvents: async () => [],
    insertEnrollmentEvent: async (e) => {
      eventos.push(e as unknown as Record<string, unknown>);
      return { inserted: true };
    },
    updateEnrollment: async (_id, _org, patch) => {
      patches.push(patch as Record<string, unknown>);
    },
    loadLastInboundBody: async () => null,
    loadFlowPointerName: async () => null,
    insertDeadInboxItem: async () => {},
    persistirRespostaFollowup: async () => {},
  };
  return { deps: { db, clock: () => new Date("2026-11-10T12:00:00Z"), enqueueJob }, eventos, patches, enqueueJob };
}

describe("motor: a caixa desativada só avança", () => {
  it("segue pela aresta always, sem carimbo de aviso e sem enviar nada ao cliente", async () => {
    const c = cenario();
    const r = await runFollowupTick(c.deps);
    expect(r).toMatchObject({ failed: 0, advanced: 1 });
    expect(c.patches[0]).toMatchObject({ current_node_id: "fim", status: "active", steps_taken: 5 });
    expect(c.eventos[0]).toMatchObject({ node_id: "aviso", event_type: "node_advanced", payload: { next_node_id: "fim" } });
    expect(c.eventos[0]!.payload).not.toHaveProperty("aviso_equipe");
    expect(c.enqueueJob).not.toHaveBeenCalled();
  });

  it("o adaptador de produção não abre mais aviso na Central", () => {
    expect("avisarEquipe" in createSupabaseAdminClient({} as never)).toBe(false);
  });
});

describe("grafo e publish: fluxo antigo continua válido", () => {
  it("o grafo ainda aceita o texto guardado, até 140 caracteres", () => {
    expect(flowGraphSchema.safeParse(grafo()).success).toBe(true);
    expect(flowGraphSchema.safeParse(grafo("x".repeat(141))).success).toBe(false);
  });

  it("o publish não exige mais o texto", () => {
    expect(validateFlowForPublish(grafo(""))).toEqual({ ok: true });
    expect(validateFlowForPublish(grafo())).toEqual({ ok: true });
  });
});

// ─── Os avisos antigos do kind ───────────────────────────────────────────────

type Linha = Record<string, unknown>;
function cliente(tabelas: Record<string, Linha[]>) {
  return {
    from(tabela: string) {
      const filtros: Array<[string, unknown]> = [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const q: any = {
        select: () => q,
        eq: (coluna: string, valor: unknown) => (filtros.push([coluna, valor]), q),
        maybeSingle: async () => ({
          data: (tabelas[tabela] ?? []).find((l) => filtros.every(([c, v]) => l[c] === v)) ?? null,
          error: null,
        }),
      };
      return q;
    },
  };
}

describe("os avisos antigos ainda pedem gente", () => {
  it("tocam o som de pessoa na Central", () => {
    expect(somDoAviso({ kind: "followup_notify_team", ref_kind: "conversation" })).toBe("pessoa");
  });

  it("o push leva o texto da caixa e abre a conversa", async () => {
    const tabelas = {
      agent_inbox_items: [
        { id: "i1", organization_id: ORG, kind: "followup_notify_team", ref_kind: "conversation", ref_id: CONVERSA, title: TEXTO, body: "x" },
      ],
      organizations: [{ id: ORG, locale: "pt-BR" }],
    };
    const push = await pushDoAvisoDaCentral(cliente(tabelas) as never, ORG, "i1");
    expect(push).toMatchObject({ title: TEXTO, tag: "aviso:i1", href: `/app/inbox/${CONVERSA}` });
    expect(await pushDoAvisoDaCentral(cliente(tabelas) as never, OUTRA_ORG, "i1")).toBeNull();
  });
});

describe("histórico legível", () => {
  it("o passo antigo continua dizendo que avisou a equipe", () => {
    const no = resumoDoNo(grafo().nodes[1]!);
    const ev = descreveEvento(
      { event_type: "node_advanced", node_id: "aviso", payload: { next_node_id: "fim", aviso_equipe: true }, created_at: "" } as never,
      { aviso: no },
      "pt-BR",
    );
    expect(ev.titulo).toBe("Avisou a equipe na Central");
  });
});
```

Em `app/app/ai/followups/[id]/_components/nodes/nodeVisuals.test.ts`, troque o import por:

```ts
import { describeNodeConfig, NODE_VISUAL_LIST, NODOS_DA_PALETA } from "./nodeVisuals";
```

e acrescente no fim:

```ts
describe("Avisar a equipe desativado (spec 2026-12-05)", () => {
  it("sai da paleta, mas o fluxo antigo ainda desenha a caixa, marcada como desativada", () => {
    expect(NODOS_DA_PALETA.map((v) => v.type)).not.toContain("notify_team");
    expect(NODE_VISUAL_LIST.map((v) => v.type)).toContain("notify_team");
    expect(NODE_VISUAL_LIST.find((v) => v.type === "notify_team")!.paletteLabel).toBe("Avisar a equipe (desativado)");
    expect(describeNodeConfig("notify_team", { texto: "Paciente sumiu" })).toBe(
      "desativado: só avança para o próximo passo",
    );
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm vitest run tests/unit/followup-avisar-equipe.test.ts "app/app/ai/followups/[id]/_components/nodes/nodeVisuals.test.ts"`
Expected: FAIL. O payload ainda traz `aviso_equipe: true`; `"avisarEquipe" in …` é `true`; o publish devolve `texto_do_aviso_ausente`; `NODOS_DA_PALETA` é `undefined`.

- [ ] **Step 3: Implementar**

Em `lib/followup/engine.ts`:

1. Linha 34: tire `TEXTO_DO_AVISO_MAX, ` do import de `./graph-schema`.
2. Apague, na interface `AdminClient`, o bloco do comentário `Nó \`notify_team\`: abre um aviso na Central…` e a linha `avisarEquipe?(item: AvisoParaEquipe): Promise<void>;`.
3. Apague a interface `export interface AvisoParaEquipe { … }` inteira.
4. No `insertEnrollmentEvent` do passo, apague as duas linhas:

```ts
      // O histórico legível diz "avisou a equipe" em vez de "seguiu em frente".
      ...(result.kind === "advance" && node.type === "notify_team" && result.reason !== "pulado_com_a_acao" ? { aviso_equipe: true } : {}),
```

5. Troque o bloco das ações sem mensagem (do comentário `// Ações sem mensagem: a escrita nasce DEPOIS…` até o fim do `if`) por:

```ts
  // Ações sem mensagem: a escrita nasce DEPOIS do evento do passo, porque o
  // `idempotency_key` (`${nó}:${passo}`) é a trava — replay do tick não move o
  // card nem mexe na etiqueta duas vezes. Falha de gravação não reverte o
  // avanço: o warn é o que o suporte lê.
  //
  // `notify_team` NÃO está aqui: a caixa foi desativada (spec 2026-12-05, avisos
  // ao responsável). Fluxo antigo com ela só avança.
  if (
    result.kind === "advance" &&
    !isReplay &&
    result.reason !== "pulado_com_a_acao" &&
    (node.type === "move_lead" || node.type === "edit_lead_tag")
  ) {
    try {
      const item = {
        organization_id: enrollment.organization_id,
        contact_id: enrollment.contact_id,
        enrollment_id: enrollment.id,
      };
      if (node.type === "move_lead") await db.moverLeadNoFunil?.({ ...item, config: node.config });
      else await db.editarTagDoLead?.({ ...item, config: node.config });
    } catch (err) {
      logger.warn(`followup_${node.type}_failed`, {
        organization_id: enrollment.organization_id,
        enrollment_id: enrollment.id,
        node_id: node.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
```

6. No adaptador de produção (`createSupabaseAdminClient`), apague o método `async avisarEquipe(item) { … }` inteiro, com o comentário `/** Nó \`notify_team\`. Mesmo jeito de gravar… */` acima dele.
7. A linha `node.type === "notify_team" ||` de `precisaEventos` (~linha 820) fica: o nó ainda existe nos fluxos antigos.

Em `lib/followup/validate-publish.ts`, apague a função `conferirTextoDoAviso` inteira e a linha `if (node.type === 'notify_team') conferirTextoDoAviso(node, errors);`. O código `'texto_do_aviso_ausente'` fica na lista: nenhum publish o emite mais, e tirá-lo do tipo não traz ganho.

Em `lib/followup/graph-schema.ts`, troque o comentário de `notifyTeamConfigSchema` por:

```ts
/**
 * Nó `notify_team` — DESATIVADO (spec 2026-12-05, avisos ao responsável). O
 * tipo continua aceito para os fluxos publicados não quebrarem: a caixa só
 * segue pela aresta única, sem abrir aviso e sem enviar nada. O texto antigo é
 * guardado e ninguém mais o lê; o teto continua para o grafo antigo validar.
 */
```

Em `lib/followup/node-handlers.ts`, troque as duas últimas linhas do comentário do `case "notify_team"`:

```ts
      // (DeskcommCRM, PR #2181 de @webtecnica). `notify_team` é a mesma
      // passagem: quem abre o aviso na Central é o motor, sob a mesma trava.
```

por:

```ts
      // (DeskcommCRM, PR #2181 de @webtecnica). `notify_team` está desativado
      // (spec 2026-12-05): é a mesma passagem, e o motor não escreve nada.
```

Em `lib/notifications/push-dos-avisos.ts`, troque o comentário acima do `if (item.kind === "followup_notify_team")` por:

```ts
  // A caixa "Avisar a equipe" do follow-up (desativada em 2026-12-05): só
  // sobram os avisos antigos, cujo título é o texto que quem montou o fluxo escreveu.
```

Em `lib/followup/prazo-vencido.test.ts`, apague a linha 92:

```ts
    avisarEquipe: async () => void efeitos.push("aviso"),
```

Em `app/app/ai/followups/[id]/_components/nodes/nodeVisuals.ts`, o item `notify_team` vira:

```ts
  // Desativado (spec 2026-12-05): o fluxo antigo ainda desenha a caixa, que só
  // avança. Fora da paleta (`NODOS_DA_PALETA`): ninguém cria caixa nova.
  notify_team: {
    type: "notify_team",
    paletteLabel: "Avisar a equipe (desativado)",
    icon: Bell,
    chipClassName: "bg-warning-bg text-warning-fg",
    borderClassName: "border-l-warning",
    defaultLabel: "Avisar a equipe",
    defaultConfig: () => ({ texto: "" }),
  },
```

depois de `export const NODE_VISUAL_LIST = Object.values(NODE_VISUALS);` acrescente:

```ts
/** O que a paleta oferece: tudo, menos o que foi desativado. */
export const NODOS_DA_PALETA = NODE_VISUAL_LIST.filter((v) => v.type !== "notify_team");
```

e o `case "notify_team"` de `describeNodeConfig` vira:

```ts
    case "notify_team":
      return t("desativado: só avança para o próximo passo");
```

Em `app/app/ai/followups/[id]/_components/NodePalette.tsx`, troque `NODE_VISUAL_LIST` por `NODOS_DA_PALETA` no import (linha 7) e no `.map` (linha 33).

Substitua `app/app/ai/followups/[id]/_components/forms/NotifyTeamForm.tsx` por:

```tsx
"use client";

import { useT } from "@/hooks/i18n/useT";

/**
 * O nó `notify_team` está desativado (spec 2026-12-05): o aviso de atendimento
 * vai ao responsável do assunto, pelo WhatsApp. A caixa de um fluxo antigo
 * continua aberta no editor, só com esta nota.
 */
export function NotifyTeamForm() {
  const t = useT();
  return (
    <p className="text-xs text-text-muted" data-testid="notify-team-desativado">
      {t(
        "Este passo foi desativado e só avança para o próximo. Os avisos de atendimento agora vão ao responsável de cada assunto, pelo WhatsApp: configure em Distribuição de atendimento.",
      )}
    </p>
  );
}
```

Em `app/app/ai/followups/[id]/_components/NodeConfigPanel.tsx`, o bloco do `notify_team` vira:

```tsx
        {type === "notify_team" && <NotifyTeamForm />}
```

Em `lib/i18n/dicionario.ts`, antes do `};` final (depois da entrada de "Clínico" da Task 2). Confira antes que nenhuma existe: `grep -nE '^  "?(Avisar a equipe \(desativado\)|desativado: só avança|Este passo foi desativado)' lib/i18n/dicionario.ts` deve voltar vazio.

```ts
  // Avisos ao responsável (spec 2026-12-05) — "Avisar a equipe" desativado.
  "Avisar a equipe (desativado)": { es: "Avisar al equipo (desactivado)" },
  "desativado: só avança para o próximo passo": { es: "desactivado: solo avanza al siguiente paso" },
  "Este passo foi desativado e só avança para o próximo. Os avisos de atendimento agora vão ao responsável de cada assunto, pelo WhatsApp: configure em Distribuição de atendimento.":
    {
      es: "Este paso fue desactivado y solo avanza al siguiente. Los avisos de atención ahora van al responsable de cada asunto, por WhatsApp: configúralo en Distribución de atención.",
    },
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm vitest run tests/unit/followup-avisar-equipe.test.ts "app/app/ai/followups/[id]/_components" lib/followup tests/unit/i18n-espanhol-cobre-a-tela.test.ts`
Expected: PASS.

Run: `NODE_OPTIONS=--max-old-space-size=6144 pnpm typecheck && pnpm lint`
Expected: PASS. Sem `TEXTO_DO_AVISO_MAX` órfão no motor nem `avisarEquipe` sobrando em fixture.

- [ ] **Step 5: Commit**

```bash
git add lib/followup/engine.ts lib/followup/validate-publish.ts lib/followup/graph-schema.ts lib/followup/node-handlers.ts \
  lib/notifications/push-dos-avisos.ts lib/followup/prazo-vencido.test.ts tests/unit/followup-avisar-equipe.test.ts \
  "app/app/ai/followups/[id]/_components" lib/i18n/dicionario.ts
git commit -m "feat(followup): 'Avisar a equipe' desativado — sai da paleta e só avança"
```

---

### Task 8: Telas de configuração (WhatsApp para avisos e Quem resolve cada assunto)

**Files:**
- Create: `app/api/v1/team/[user_id]/whatsapp-avisos/route.ts` e `route.test.ts`
- Modify: `app/api/v1/team/route.ts:20-28` (`MembershipRow`) e `:47` (select)
- Modify: `hooks/team/useTeamMembers.ts:6-17` (`TeamMember`)
- Create: `app/app/team/_components/WhatsAppDeAvisosDialog.tsx`
- Modify: `app/app/team/_components/TeamMembersClient.tsx` e `app/app/team/page.tsx:69`
- Create: `app/actions/settings/salvarResponsaveisPorAssunto.ts`
- Create: `app/app/settings/atendimento/_responsaveis-por-assunto.tsx`
- Modify: `app/app/settings/atendimento/page.tsx` (leitura e render, depois do `LembreteDeCasoParado`)
- Modify: `lib/i18n/dicionario.ts`
- Test: `app/api/v1/team/[user_id]/whatsapp-avisos/route.test.ts`, `app/app/team/_components/WhatsAppDeAvisos.test.tsx`, `tests/unit/responsaveis-por-assunto-acao.test.ts`

**Interfaces:**
- Consumes:
  - Task 1: `user_organizations.whatsapp_avisos` e `responsaveis_por_assunto`;
  - Task 3: `ASSUNTO_PADRAO`; Task 2: `TIPOS_DE_CASO` com `clinico`;
  - Task 5: os códigos `team.whatsapp_avisos_changed` e `ai.responsaveis_por_assunto_configurados`;
  - `normalizePhoneBR` e `telefoneLegivel` (`@/lib/channels/phone-variants`); `loadChannelRoutingSettings` (já chamado pela página).
- Produces:
  - `PATCH /api/v1/team/{user_id}/whatsapp-avisos` com corpo `{ whatsapp_avisos: string | null }`, resposta `{ data: { user_id, whatsapp_avisos: string | null } }`;
  - `TeamMember.whatsapp_avisos?: string | null`;
  - `TeamMembersClient` aceita `podeEditarAvisos?: boolean`; botão `data-testid="whatsapp-avisos"`;
  - `salvarResponsaveisPorAssunto(input: Array<{ assunto: string; user_id: string | null }>): Promise<{ ok: true } | { ok: false; error: string }>`;
  - `ResponsaveisPorAssunto({ inicial, membros })` com `data-testid="responsaveis-por-assunto"`.

- [ ] **Step 1: Escrever os testes que falham**

Crie `app/api/v1/team/[user_id]/whatsapp-avisos/route.test.ts`:

```ts
import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ support: vi.fn(), role: vi.fn(), audit: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: mocks.support }));
vi.mock("@/lib/auth/require-role", () => ({ requireRole: mocks.role }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ from: mocks.from }) }));
vi.mock("@/lib/audit", () => ({ audit: mocks.audit }));

import { PATCH } from "./route";

const user = "f2210000-0000-4000-8000-000000000001";
const org = "f2210000-0000-4000-8000-000000000002";
const ctx = { params: Promise.resolve({ user_id: user }) };
const request = (whatsapp_avisos: unknown) =>
  new NextRequest("http://local/api/v1/team/member/whatsapp-avisos", {
    method: "PATCH",
    body: JSON.stringify({ whatsapp_avisos }),
  });
function cadeia(resultado: { data: unknown; error: unknown }) {
  const chain = {
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(resultado),
  };
  mocks.from.mockReturnValue(chain);
  return chain;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.support.mockResolvedValue(null);
  mocks.role.mockResolvedValue({ ok: true, user: { id: user }, org: { orgId: org } });
});

it("o gate é manager: atendente recebe 403 e nada é lido", async () => {
  mocks.role.mockResolvedValue({ ok: false, response: new Response(null, { status: 403 }) });
  expect((await PATCH(request("(27) 99000-2201"), ctx)).status).toBe(403);
  expect(mocks.role).toHaveBeenCalledWith("manager", expect.anything());
  expect(mocks.from).not.toHaveBeenCalled();
});

it("número sem DDD ou com letras não chega ao banco", async () => {
  for (const ruim of ["99000-2201", "abc", "1234"]) expect((await PATCH(request(ruim), ctx)).status).toBe(400);
  expect(mocks.from).not.toHaveBeenCalled();
});

it("grava só os dígitos com DDI, filtrando a organização da sessão e o membro ativo; a auditoria não leva o número", async () => {
  const chain = cadeia({ data: { id: "m1" }, error: null });
  const r = await PATCH(request("(27) 99000-2201"), ctx);
  expect(r.status).toBe(200);
  expect(mocks.from).toHaveBeenCalledWith("user_organizations");
  expect(chain.update).toHaveBeenCalledWith({ whatsapp_avisos: "5527990002201" });
  expect(chain.eq).toHaveBeenCalledWith("organization_id", org);
  expect(chain.eq).toHaveBeenCalledWith("user_id", user);
  expect(chain.is).toHaveBeenCalledWith("revoked_at", null);
  expect(mocks.audit).toHaveBeenCalledWith(
    expect.objectContaining({ action: "team.whatsapp_avisos_changed", metadata: { user_id: user, preenchido: true } }),
  );
  expect(JSON.stringify(mocks.audit.mock.calls)).not.toContain("99000");
});

it("vazio apaga o número", async () => {
  const chain = cadeia({ data: { id: "m1" }, error: null });
  expect((await PATCH(request(""), ctx)).status).toBe(200);
  expect(chain.update).toHaveBeenCalledWith({ whatsapp_avisos: null });
  expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ metadata: { user_id: user, preenchido: false } }));
});

it("membro de fora desta organização: 404 e nada auditado", async () => {
  cadeia({ data: null, error: null });
  expect((await PATCH(request(null), ctx)).status).toBe(404);
  expect(mocks.audit).not.toHaveBeenCalled();
});
```

Crie `app/app/team/_components/WhatsAppDeAvisos.test.tsx`:

```tsx
/**
 * "WhatsApp para avisos" em Equipe (spec 2026-12-05): manager edita o número
 * de cada pessoa; quem não é manager não vê o botão.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { TeamMember } from "@/hooks/team/useTeamMembers";

vi.mock("@/lib/api/client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), warning: vi.fn(), info: vi.fn(), success: vi.fn() } }));

import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import { TeamMembersClient } from "./TeamMembersClient";

window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const GERENTE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ERICK = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function membros(zapDoErick: string | null): TeamMember[] {
  const base = { invited_at: null, revoked_at: null, last_sign_in_at: null };
  return [
    { ...base, user_id: GERENTE, role: "manager", accepted_at: "2026-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z", email: "gerente@exemplo.test", full_name: "Gerente", whatsapp_avisos: null },
    { ...base, user_id: ERICK, role: "agent", accepted_at: "2026-01-02T00:00:00Z", created_at: "2026-01-02T00:00:00Z", email: "erick@exemplo.test", full_name: "Erick", whatsapp_avisos: zapDoErick },
  ];
}

function renderizar(podeEditarAvisos: boolean) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <TeamMembersClient currentUserId={GERENTE} canManage={false} podeEditarAvisos={podeEditarAvisos} />
    </QueryClientProvider>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("WhatsApp para avisos", () => {
  it("manager grava o número da pessoa", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: membros(null) });
    vi.mocked(apiClient.patch).mockResolvedValue({ data: { user_id: ERICK, whatsapp_avisos: "5527990002201" } });
    const user = userEvent.setup();
    renderizar(true);

    await user.click(await screen.findByRole("button", { name: "WhatsApp para avisos: Erick" }));
    await user.type(screen.getByRole("textbox"), "(27) 99000-2201");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith(`/api/v1/team/${ERICK}/whatsapp-avisos`, {
        whatsapp_avisos: "(27) 99000-2201",
      }),
    );
    expect(toast.success).toHaveBeenCalledWith("WhatsApp salvo.");
  });

  it("o número gravado aparece legível; sem número, diz que não tem", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: membros("5527990002201") });
    renderizar(true);
    expect(await screen.findByText("WhatsApp para avisos: (27) 99000-2201")).toBeInTheDocument();
    expect(screen.getByText("Sem WhatsApp para avisos")).toBeInTheDocument();
  });

  it("quem não é manager não vê o botão", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: membros(null) });
    renderizar(false);
    expect(await screen.findByText("erick@exemplo.test")).toBeInTheDocument();
    expect(screen.queryByTestId("whatsapp-avisos")).not.toBeInTheDocument();
  });
});
```

Crie `tests/unit/responsaveis-por-assunto-acao.test.ts`:

```ts
/**
 * A action de "Quem resolve cada assunto" (spec 2026-12-05).
 *
 * Mede: só quem administra grava; só membro ativo desta organização vira
 * responsável; assunto fora do vocabulário (ou repetido) nem chega ao banco;
 * "Ninguém" apaga a linha; a organização é a da SESSÃO e a mudança fica na trilha.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const ORG = "22222222-2222-4222-8222-222222222222";
const ERICK = "33333333-3333-4333-8333-333333333333";

interface Op {
  tabela: string;
  op: string;
  arg?: unknown;
  filtros: Array<[string, unknown]>;
}

const h = vi.hoisted(() => ({
  papel: "admin" as string,
  mfa: false,
  membros: [] as string[],
  ops: [] as Op[],
  auditou: vi.fn(async (_: Record<string, unknown>) => undefined),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/audit", () => ({ audit: h.auditou }));
vi.mock("@/lib/impersonate/support", () => ({ supportWriteError: () => null }));
vi.mock("@/lib/auth/server", () => ({
  loadAuthUser: async () => ({
    id: "11111111-1111-4111-8111-111111111111",
    is_platform_admin: false,
    platform_admin_scope: null,
    support: null,
  }),
  resolveActiveOrg: async () => ({ orgId: ORG, role: h.papel }),
  mfaEmDivida: async () => h.mfa,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (tabela: string) => {
      const registro: Op = { tabela, op: "select", filtros: [] };
      h.ops.push(registro);
      const q = {
        select: () => q,
        delete: () => ((registro.op = "delete"), q),
        upsert: async (linhas: unknown, opcoes: unknown) => {
          registro.op = "upsert";
          registro.arg = { linhas, opcoes };
          return { error: null };
        },
        eq: (c: string, v: unknown) => (registro.filtros.push([c, v]), q),
        is: (c: string, v: unknown) => (registro.filtros.push([c, v]), q),
        in: (c: string, v: unknown) => (registro.filtros.push([c, v]), q),
        then: (ok: (r: unknown) => unknown) =>
          Promise.resolve(
            tabela === "user_organizations"
              ? { data: h.membros.map((user_id) => ({ user_id })), error: null }
              : { error: null },
          ).then(ok),
      };
      return q;
    },
  }),
}));

import { salvarResponsaveisPorAssunto } from "@/app/actions/settings/salvarResponsaveisPorAssunto";

beforeEach(() => {
  h.papel = "admin";
  h.mfa = false;
  h.membros = [];
  h.ops = [];
  h.auditou.mockClear();
});

describe("salvarResponsaveisPorAssunto", () => {
  it("grava o dono, apaga o 'Ninguém', na organização da sessão, e deixa a trilha", async () => {
    h.membros = [ERICK];
    const r = await salvarResponsaveisPorAssunto([
      { assunto: "clinico", user_id: ERICK },
      { assunto: "padrao", user_id: null },
    ]);

    expect(r).toEqual({ ok: true });
    expect(h.ops[0]).toMatchObject({ tabela: "user_organizations", op: "select" });
    expect(h.ops[0]!.filtros).toContainEqual(["organization_id", ORG]);
    expect(h.ops[0]!.filtros).toContainEqual(["revoked_at", null]);
    expect(h.ops.find((o) => o.op === "delete")).toMatchObject({
      tabela: "responsaveis_por_assunto",
      filtros: [
        ["organization_id", ORG],
        ["assunto", ["padrao"]],
      ],
    });
    expect(h.ops.find((o) => o.op === "upsert")!.arg).toEqual({
      linhas: [{ organization_id: ORG, assunto: "clinico", user_id: ERICK, updated_at: expect.any(String) }],
      opcoes: { onConflict: "organization_id,assunto" },
    });
    expect(h.auditou).toHaveBeenCalledWith(
      expect.objectContaining({ action: "ai.responsaveis_por_assunto_configurados", organizationId: ORG }),
    );
  });

  it("quem não é membro ativo desta organização é recusado e nada é gravado", async () => {
    h.membros = [];
    expect(await salvarResponsaveisPorAssunto([{ assunto: "clinico", user_id: ERICK }])).toEqual({
      ok: false,
      error: "validation_failed",
    });
    expect(h.ops.filter((o) => o.op !== "select")).toEqual([]);
  });

  it("assunto inventado, ou repetido, nem chega ao banco", async () => {
    for (const ruim of [
      [{ assunto: "inventado", user_id: null }],
      [
        { assunto: "clinico", user_id: null },
        { assunto: "clinico", user_id: null },
      ],
    ]) {
      expect(await salvarResponsaveisPorAssunto(ruim)).toEqual({ ok: false, error: "validation_failed" });
    }
    expect(h.ops).toEqual([]);
  });

  it("atendente recebe forbidden_role; dívida de MFA, mfa_required; nada é gravado", async () => {
    h.papel = "agent";
    expect(await salvarResponsaveisPorAssunto([])).toEqual({ ok: false, error: "forbidden_role" });
    h.papel = "admin";
    h.mfa = true;
    expect(await salvarResponsaveisPorAssunto([])).toEqual({ ok: false, error: "mfa_required" });
    expect(h.ops).toEqual([]);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm vitest run "app/api/v1/team/[user_id]/whatsapp-avisos/route.test.ts" app/app/team/_components/WhatsAppDeAvisos.test.tsx tests/unit/responsaveis-por-assunto-acao.test.ts`
Expected: FAIL. A rota e a action não existem (`Failed to load url`); o botão "WhatsApp para avisos: Erick" não é encontrado.

- [ ] **Step 3: Implementar**

Crie `app/api/v1/team/[user_id]/whatsapp-avisos/route.ts`:

```ts
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { NextRequest } from "next/server";

import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { normalizePhoneBR } from "@/lib/channels/phone-variants";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * "WhatsApp para avisos" da pessoa NESTA organização (spec 2026-12-05).
 *
 * `manager` ou acima edita (Decisão do plano 8). A policy de UPDATE de
 * `user_organizations` é só de `admin`, por isso a escrita vai pelo admin
 * client — com a organização da SESSÃO (`requireRole`) e o membro filtrados à
 * mão. Grava só dígitos com DDI, o formato da CHECK da migration 0456. A
 * auditoria diz só se ficou preenchido: o número é dado pessoal.
 */
const corpo = z.object({ whatsapp_avisos: z.string().max(40).nullable() }).strict();

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ user_id: string }> }) {
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "team" });
  if (!authz.ok) return authz.response;
  const { user_id } = await ctx.params;
  const parsed = corpo.safeParse(await req.json().catch(() => null));
  if (!z.string().uuid().safeParse(user_id).success || !parsed.success)
    return fail("validation_error", "Confira o número.", 400, { requestId });

  const bruto = parsed.data.whatsapp_avisos?.trim() ?? "";
  const digitos = bruto === "" ? null : (normalizePhoneBR(bruto)?.slice(1) ?? "");
  if (digitos !== null && !/^[0-9]{10,15}$/.test(digitos))
    return fail("validation_error", "Número inválido. Use DDD e número, ex.: (27) 99000-2201.", 400, { requestId });

  const { data, error } = await createAdminClient()
    .from("user_organizations")
    .update({ whatsapp_avisos: digitos })
    .eq("organization_id", authz.org.orgId)
    .eq("user_id", user_id)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();
  if (error) return fail("internal_error", "Não foi possível salvar o WhatsApp.", 500, { requestId });
  if (!data) return fail("not_found", "Membro ativo não encontrado.", 404, { requestId });

  void audit({
    action: "team.whatsapp_avisos_changed",
    organizationId: authz.org.orgId,
    actorUserId: authz.user.id,
    resourceType: "membership",
    resourceId: data.id,
    requestId,
    metadata: { user_id, preenchido: digitos !== null },
  });
  return ok({ user_id, whatsapp_avisos: digitos }, { requestId });
}
```

Em `app/api/v1/team/route.ts`, `MembershipRow` ganha `whatsapp_avisos?: string | null;` (depois de `interface_settings?`) e o select da linha 47 vira:

```ts
    .select("user_id, role, interface_settings, whatsapp_avisos, invited_at, accepted_at, revoked_at, created_at")
```

Em `hooks/team/useTeamMembers.ts`, `TeamMember` ganha, depois de `interface_settings?`:

```ts
  /** Dígitos com DDI (migration 0456). Só manager+ lê esta lista. */
  whatsapp_avisos?: string | null;
```

Crie `app/app/team/_components/WhatsAppDeAvisosDialog.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useT } from "@/hooks/i18n/useT";
import type { TeamMember } from "@/hooks/team/useTeamMembers";
import { apiClient } from "@/lib/api/client";
import { telefoneLegivel } from "@/lib/channels/phone-variants";

/**
 * O celular que recebe os avisos de atendimento pelo WhatsApp da clínica
 * (spec 2026-12-05). Vazio apaga. O servidor normaliza e recusa sem DDD.
 */
export function WhatsAppDeAvisosDialog({ member, onClose }: { member: TeamMember; onClose: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const [valor, setValor] = useState(member.whatsapp_avisos ? telefoneLegivel(`+${member.whatsapp_avisos}`) : "");
  const salvar = useMutation({
    mutationFn: () =>
      apiClient.patch(`/api/v1/team/${member.user_id}/whatsapp-avisos`, {
        whatsapp_avisos: valor.trim() === "" ? null : valor,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["team"] });
      toast.success(t("WhatsApp salvo."));
      onClose();
    },
    onError: () => toast.error(t("Não foi possível salvar o WhatsApp. Confira o número com DDD.")),
  });
  return (
    <Dialog open onOpenChange={(open) => !open && !salvar.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("WhatsApp para avisos")}</DialogTitle>
          <DialogDescription>
            {t(
              "Celular que recebe os avisos de atendimento pelo WhatsApp da clínica. Quem cadastrar o próprio número não consegue mais testar a clínica como paciente com ele: as mensagens desse número deixam de entrar no CRM.",
            )}
          </DialogDescription>
        </DialogHeader>
        <Label htmlFor="whatsapp-avisos-numero">{member.full_name ?? member.email ?? t("membro")}</Label>
        <Input
          id="whatsapp-avisos-numero"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="(27) 99000-2201"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          disabled={salvar.isPending}
        />
        <Button disabled={salvar.isPending} onClick={() => salvar.mutate()}>
          {salvar.isPending ? t("Salvando…") : t("Salvar")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
```

Em `app/app/team/_components/TeamMembersClient.tsx`:

1. Imports: `import { telefoneLegivel } from "@/lib/channels/phone-variants";` e `import { WhatsAppDeAvisosDialog } from "./WhatsAppDeAvisosDialog";`.
2. `Props` ganha `podeEditarAvisos?: boolean;` e a assinatura vira `export function TeamMembersClient({ currentUserId, canManage, podeEditarAvisos = false }: Props)`.
3. Ao lado dos outros `useState`: `const [avisosMember, setAvisosMember] = useState<TeamMember | null>(null);`.
4. Na célula "Membro", depois da linha do e-mail:

```tsx
                  {podeEditarAvisos && !m.revoked_at ? (
                    <Button
                      variant="link"
                      size="sm"
                      className="h-auto p-0 text-xs"
                      data-testid="whatsapp-avisos"
                      aria-label={`${t("WhatsApp para avisos")}: ${m.full_name ?? m.email ?? m.user_id}`}
                      onClick={() => setAvisosMember(m)}
                    >
                      {m.whatsapp_avisos
                        ? `${t("WhatsApp para avisos")}: ${telefoneLegivel(`+${m.whatsapp_avisos}`)}`
                        : t("Sem WhatsApp para avisos")}
                    </Button>
                  ) : null}
```

5. Depois do `{interfaceMember && (…)}`:

```tsx
      {avisosMember && (
        <WhatsAppDeAvisosDialog
          key={avisosMember.user_id}
          member={avisosMember}
          onClose={() => setAvisosMember(null)}
        />
      )}
```

Em `app/app/team/page.tsx:69`:

```tsx
          <TeamMembersClient currentUserId={user.id} canManage={isAdmin} podeEditarAvisos={isManager} />
```

Crie `app/actions/settings/salvarResponsaveisPorAssunto.ts`:

```ts
"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { TIPOS_DE_CASO } from "@/lib/ai/case-copy";
import { audit } from "@/lib/audit";
import { podeAdministrarEmpresa } from "@/lib/auth/pode-administrar-empresa";
import { loadAuthUser, mfaEmDivida, resolveActiveOrg } from "@/lib/auth/server";
import { ASSUNTO_PADRAO } from "@/lib/avisos-ao-responsavel/regras";
import { ipDoCliente } from "@/lib/http/ip-do-cliente";
import { supportWriteError } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

/** O vocabulário vem das constantes; `assunto` não tem CHECK no banco (vocabulário aberto). */
const ASSUNTOS = [ASSUNTO_PADRAO, ...Object.keys(TIPOS_DE_CASO)] as [string, ...string[]];

const responsaveisSchema = z
  .array(z.object({ assunto: z.enum(ASSUNTOS), user_id: z.string().uuid().nullable() }).strict())
  .max(ASSUNTOS.length)
  .refine((l) => new Set(l.map((r) => r.assunto)).size === l.length);

export type ResponsavelPorAssunto = { assunto: string; user_id: string | null };
export type SalvarResponsaveisResult = { ok: true } | { ok: false; error: string };

/**
 * Grava "Quem resolve cada assunto" (spec 2026-12-05). Gates de
 * `atualizarLembreteDeCasoParado` (Decisão do plano 8): suporte não escreve,
 * `podeAdministrarEmpresa`, dívida de MFA. Escreve pelo admin client — as
 * tabelas novas só dão SELECT a `authenticated` (Decisão do plano 3) — com a
 * organização da SESSÃO. Responsável tem de ser membro ativo desta organização
 * com papel de atender (Decisão do plano 19). `user_id` nulo = "Ninguém".
 */
export async function salvarResponsaveisPorAssunto(
  input: ResponsavelPorAssunto[],
): Promise<SalvarResponsaveisResult> {
  const parsed = responsaveisSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "validation_failed" };

  const authUser = await loadAuthUser();
  if (!authUser) return { ok: false, error: "unauthenticated" };
  if (supportWriteError(authUser.support)) return { ok: false, error: "forbidden" };
  const activeOrg = await resolveActiveOrg(authUser);
  if (!activeOrg) return { ok: false, error: "forbidden_tenant" };
  if (!podeAdministrarEmpresa(authUser, activeOrg)) return { ok: false, error: "forbidden_role" };
  if (await mfaEmDivida()) return { ok: false, error: "mfa_required" };

  const org = activeOrg.orgId;
  const admin = createAdminClient();
  const escolhidos = [...new Set(parsed.data.flatMap((r) => (r.user_id ? [r.user_id] : [])))];
  if (escolhidos.length > 0) {
    const { data, error } = await admin
      .from("user_organizations")
      .select("user_id")
      .eq("organization_id", org)
      .is("revoked_at", null)
      .in("role", ["agent", "manager", "admin"])
      .in("user_id", escolhidos);
    if (error) return { ok: false, error: "internal_error" };
    if ((data ?? []).length !== escolhidos.length) return { ok: false, error: "validation_failed" };
  }

  const apagar = parsed.data.filter((r) => !r.user_id).map((r) => r.assunto);
  if (apagar.length > 0) {
    const { error } = await admin
      .from("responsaveis_por_assunto")
      .delete()
      .eq("organization_id", org)
      .in("assunto", apagar);
    if (error) return { ok: false, error: "internal_error" };
  }
  const agora = new Date().toISOString();
  const gravar = parsed.data.flatMap((r) =>
    r.user_id ? [{ organization_id: org, assunto: r.assunto, user_id: r.user_id, updated_at: agora }] : [],
  );
  if (gravar.length > 0) {
    const { error } = await admin
      .from("responsaveis_por_assunto")
      .upsert(gravar, { onConflict: "organization_id,assunto" });
    if (error) return { ok: false, error: "internal_error" };
  }

  const hdrs = await headers();
  await audit({
    action: "ai.responsaveis_por_assunto_configurados",
    organizationId: org,
    actorUserId: authUser.id,
    resourceType: "organization",
    resourceId: org,
    requestId: hdrs.get("x-request-id"),
    ip: ipDoCliente(hdrs),
    userAgent: hdrs.get("user-agent") ?? null,
    metadata: { responsaveis: parsed.data },
  });

  revalidatePath("/app/settings/atendimento");
  return { ok: true };
}
```

Crie `app/app/settings/atendimento/_responsaveis-por-assunto.tsx`:

```tsx
"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { salvarResponsaveisPorAssunto } from "@/app/actions/settings/salvarResponsaveisPorAssunto";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useT } from "@/hooks/i18n/useT";
import { TIPOS_DE_CASO } from "@/lib/ai/case-copy";
import { ASSUNTO_PADRAO } from "@/lib/avisos-ao-responsavel/regras";

/** O Select do sistema não aceita valor vazio: "Ninguém" é esta sentinela. */
const NINGUEM = "ninguem";
const ASSUNTOS = [ASSUNTO_PADRAO, ...Object.keys(TIPOS_DE_CASO)] as const;

/**
 * "Quem resolve cada assunto" (spec 2026-12-05). Mora em Distribuição de
 * atendimento, ao lado do lembrete de caso parado, com a mesma régua
 * (`podeAdministrarEmpresa`, decidida pela página). O padrão recebe o pedido
 * de atendente e todo assunto sem dono.
 */
export function ResponsaveisPorAssunto({
  inicial,
  membros,
}: {
  inicial: Record<string, string | null>;
  membros: Array<{ id: string; name: string; temWhatsApp: boolean }>;
}) {
  const t = useT();
  const [valor, setValor] = useState<Record<string, string | null>>(inicial);
  const [isPending, startTransition] = useTransition();

  function rotulo(assunto: string): string {
    return assunto === ASSUNTO_PADRAO
      ? t("Pedido de atendente e o que não tiver dono")
      : t((TIPOS_DE_CASO as Record<string, string>)[assunto] ?? assunto);
  }

  function salvar() {
    startTransition(async () => {
      const r = await salvarResponsaveisPorAssunto(ASSUNTOS.map((assunto) => ({ assunto, user_id: valor[assunto] ?? null })));
      if (r.ok) {
        toast.success(t("Responsáveis salvos."));
        return;
      }
      if (r.error === "mfa_required") {
        toast.error(t("Confirme o segundo fator nesta sessão e tente de novo."));
        return;
      }
      toast.error(t("Não foi possível salvar os responsáveis."));
    });
  }

  return (
    <Card className="space-y-3 p-4" data-testid="responsaveis-por-assunto">
      <h2 className="text-sm font-medium">{t("Quem resolve cada assunto")}</h2>
      <p className="text-xs text-muted-foreground">
        {t("Quando a IA abre um atendimento, a pessoa do assunto recebe a tarefa e o aviso no WhatsApp da clínica.")}
      </p>
      <div className="space-y-3">
        {ASSUNTOS.map((assunto) => {
          const escolhido = membros.find((m) => m.id === valor[assunto]);
          return (
            <div key={assunto} className="space-y-1 text-sm">
              <span id={`assunto-${assunto}`}>{rotulo(assunto)}</span>
              <Select
                value={valor[assunto] ?? NINGUEM}
                onValueChange={(v) => setValor({ ...valor, [assunto]: v === NINGUEM ? null : v })}
              >
                <SelectTrigger aria-labelledby={`assunto-${assunto}`} className="w-64 max-md:w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NINGUEM}>{t("Ninguém")}</SelectItem>
                  {membros.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {escolhido && !escolhido.temWhatsApp ? (
                <p className="text-xs text-muted-foreground">{t("sem WhatsApp: não recebe aviso no celular")}</p>
              ) : null}
            </div>
          );
        })}
      </div>
      <Button type="button" size="sm" disabled={isPending} onClick={salvar}>
        {t("Salvar")}
      </Button>
    </Card>
  );
}
```

Em `app/app/settings/atendimento/page.tsx`:

1. Import: `import { ResponsaveisPorAssunto } from "./_responsaveis-por-assunto";`.
2. Depois de `const channels = await loadChannelRoutingSettings(supabase, activeOrg.orgId);`:

```ts
  // Avisos ao responsável (spec 2026-12-05). `authenticated` lê as duas pela RLS.
  const [{ data: donos }, { data: zaps }] = await Promise.all([
    supabase.from("responsaveis_por_assunto").select("assunto, user_id").eq("organization_id", activeOrg.orgId),
    supabase
      .from("user_organizations")
      .select("user_id, whatsapp_avisos")
      .eq("organization_id", activeOrg.orgId)
      .is("revoked_at", null),
  ]);
  const comWhatsApp = new Set((zaps ?? []).filter((z) => z.whatsapp_avisos).map((z) => String(z.user_id)));
```

3. Logo depois do `{data && podeAdministrarEmpresa(user, activeOrg) ? (<LembreteDeCasoParado … />) : null}`:

```tsx
            {podeAdministrarEmpresa(user, activeOrg) ? (
              <ResponsaveisPorAssunto
                inicial={Object.fromEntries((donos ?? []).map((d) => [String(d.assunto), String(d.user_id)]))}
                membros={channels.members.map((m) => ({ ...m, temWhatsApp: comWhatsApp.has(m.id) }))}
              />
            ) : null}
```

Em `lib/i18n/dicionario.ts`, antes do `};` final (depois das entradas da Task 7). Confira antes: `grep -nE '^  "?(WhatsApp para avisos|Sem WhatsApp para avisos|WhatsApp salvo|Quem resolve cada assunto|Pedido de atendente e o que|sem WhatsApp: o aviso|Não foi possível salvar o WhatsApp|Não foi possível salvar os responsáveis|Celular que recebe os avisos|Quando a IA abre um atendimento, a pessoa)' lib/i18n/dicionario.ts` deve voltar vazio, e `grep -nE '^  "?(Ninguém|Salvar|Responsáveis salvos\.|membro|Salvando…)"?:' lib/i18n/dicionario.ts` deve achar as cinco (já existem; não as duplique).

```ts
  // Avisos ao responsável (spec 2026-12-05) — telas de configuração.
  "WhatsApp para avisos": { es: "WhatsApp para avisos" },
  "Sem WhatsApp para avisos": { es: "Sin WhatsApp para avisos" },
  "Celular que recebe os avisos de atendimento pelo WhatsApp da clínica. Quem cadastrar o próprio número não consegue mais testar a clínica como paciente com ele: as mensagens desse número deixam de entrar no CRM.":
    {
      es: "Celular que recibe los avisos de atención por el WhatsApp de la clínica. Quien registre su propio número ya no podrá probar la clínica como paciente con él: los mensajes de ese número dejan de entrar en el CRM.",
    },
  "WhatsApp salvo.": { es: "WhatsApp guardado." },
  "Não foi possível salvar o WhatsApp. Confira o número com DDD.": {
    es: "No se pudo guardar el WhatsApp. Revisa el número con el código de área.",
  },
  "Quem resolve cada assunto": { es: "Quién resuelve cada asunto" },
  "Quando a IA abre um atendimento, a pessoa do assunto recebe a tarefa e o aviso no WhatsApp da clínica.": {
    es: "Cuando la IA abre una atención, la persona del asunto recibe la tarea y el aviso en el WhatsApp de la clínica.",
  },
  "Pedido de atendente e o que não tiver dono": { es: "Pedido de agente y lo que no tenga responsable" },
  "sem WhatsApp: não recebe aviso no celular": { es: "sin WhatsApp: no recibe aviso en el celular" },
  "Não foi possível salvar os responsáveis.": { es: "No se pudieron guardar los responsables." },
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm vitest run "app/api/v1/team" app/app/team tests/unit/responsaveis-por-assunto-acao.test.ts tests/unit/lembrete-de-caso-parado-acao.test.ts tests/unit/i18n-espanhol-cobre-a-tela.test.ts`
Expected: PASS. `TeamMembersClient.test.tsx` continua verde: sem `podeEditarAvisos`, o botão não aparece.

Run: `NODE_OPTIONS=--max-old-space-size=6144 pnpm typecheck && pnpm lint && pnpm lint:channels`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "app/api/v1/team/[user_id]/whatsapp-avisos" app/api/v1/team/route.ts hooks/team/useTeamMembers.ts \
  app/app/team/_components/WhatsAppDeAvisosDialog.tsx app/app/team/_components/WhatsAppDeAvisos.test.tsx \
  app/app/team/_components/TeamMembersClient.tsx app/app/team/page.tsx \
  app/actions/settings/salvarResponsaveisPorAssunto.ts tests/unit/responsaveis-por-assunto-acao.test.ts \
  app/app/settings/atendimento/_responsaveis-por-assunto.tsx app/app/settings/atendimento/page.tsx lib/i18n/dicionario.ts
git commit -m "feat(avisos): WhatsApp para avisos em Equipe e Quem resolve cada assunto"
```

---

### Task 9: Atendimentos e Tarefas mostram o responsável e de onde veio

**Files:**
- Modify: `lib/escalacao/chamados.ts` (`ChamadoDaLista`, `COLUNAS_LISTA`, `COLUNAS_DETALHE`, `LinhaComContato`, `achatarContato`)
- Create: `lib/avisos-ao-responsavel/na-lista.ts`
- Modify: `app/api/v1/ai/cases/route.ts:82-104`, `hooks/ai/useCases.ts:46-48`, `app/app/ai/cases/_components/CaseList.tsx:12` e `:149-153`
- Modify: `lib/tarefas/tipos.ts:44-66`, `app/api/v1/tasks/route.ts:43-46`, `app/api/v1/tasks/[id]/route.ts:31-34`, `app/app/tasks/_components/ListaDeTarefas.tsx` (import e depois do link `negocio-da-tarefa`, ~linha 182)
- Modify: `lib/i18n/dicionario.ts`
- Test: `tests/unit/avisos-ao-responsavel-nas-telas.test.tsx`

**Interfaces:**
- Consumes: Task 3 (`EntregaDoAviso`, `rotuloDaEntrega`, `linkDaTarefa`); Task 1 (`agent_cases.responsavel_user_id`, `crm_tasks.case_id`/`aviso_id`, `avisos_ao_responsavel`); `nomesDosAtendentes` (`@/lib/users/nome-do-atendente`).
- Produces:
  - `ChamadoDaLista.responsavel_user_id?: string | null` (opcional: os fixtures de `case-list.test.tsx` e `case-detail.test.tsx` seguem compilando; `achatarContato` sempre preenche);
  - `interface ChamadoComResponsavel extends ChamadoDaLista { responsavel_nome: string | null; entrega: EntregaDoAviso | null }` e `anexarEntregas(supabase, org, chamados): Promise<ChamadoComResponsavel[]>`;
  - `CaseListItem` ganha `responsavel_nome?` e `entrega?`; a linha do caso ganha `data-testid="responsavel-do-caso"`;
  - `Tarefa` ganha `case_id?`, `aviso_id?` e `avisos_ao_responsavel?`; a linha da tarefa ganha `data-testid="origem-da-tarefa"`.

- [ ] **Step 1: Escrever o teste que falha**

Crie `tests/unit/avisos-ao-responsavel-nas-telas.test.tsx`:

```tsx
/**
 * Avisos ao responsável nas telas (spec 2026-12-05): Atendimentos diz quem
 * ficou com o caso e se a pessoa foi avisada; Tarefas diz de onde a tarefa veio.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { anexarEntregas } from "@/lib/avisos-ao-responsavel/na-lista";
import { listarChamados } from "@/lib/escalacao/chamados";
import type { Tarefa } from "@/lib/tarefas/tipos";

vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/i18n/useLocaleDeData", () => ({ useLocaleDeData: () => undefined, useTagDeIdioma: () => "pt-BR" }));
vi.mock("@/app/app/ai/cases/_components/CaseDetail", () => ({ CaseDetail: () => null }));
vi.mock("@/lib/users/nome-do-atendente", () => ({
  nomesDosAtendentes: vi.fn(async () => new Map([["erick", "Erick Fictício"]])),
}));

const { CaseList } = await import("@/app/app/ai/cases/_components/CaseList");
const { ListaDeTarefas } = await import("@/app/app/tasks/_components/ListaDeTarefas");

const ORG = "aaaaaaaa-0000-4000-8000-00000000000a";
const LINHA = {
  id: "case-1",
  title: "Pedido de receita",
  summary: "s",
  blocker: "b",
  status: "awaiting_human",
  kind: "clinico",
  opened_at: "2026-12-05T10:00:00.000Z",
  conversation_id: "conv-1",
  responsavel_user_id: "erick",
  conversations: { contacts: { name: "Vagner Fictício", phone_number: "+5527990009901" } },
};
// 14h02 no fuso de quem roda o teste: o rótulo usa a hora local de quem vê a tela.
const ENVIADO = new Date(2026, 11, 5, 14, 2).toISOString();

function banco(entregas: Array<Record<string, unknown>>) {
  const consultas: Array<{ tabela: string; select: string; filtros: Array<[string, string, unknown]> }> = [];
  const cliente = {
    from: (tabela: string) => ({
      select: (colunas: string, opts?: { head?: boolean }) => {
        const registro = { tabela, select: colunas, filtros: [] as Array<[string, string, unknown]> };
        consultas.push(registro);
        const cadeia: Record<string, unknown> = {};
        for (const m of ["eq", "in", "order", "limit"]) {
          cadeia[m] = (c: string, v: unknown) => (registro.filtros.push([m, c, v]), cadeia);
        }
        const resposta = () =>
          opts?.head
            ? { data: null, error: null, count: 1 }
            : { data: tabela === "agent_cases" ? [LINHA] : entregas, error: null };
        cadeia.then = (r: (v: unknown) => unknown) => r(resposta());
        return cadeia;
      },
    }),
  } as unknown as SupabaseClient;
  return { cliente, consultas };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Atendimentos: quem ficou com o caso e se foi avisado", () => {
  it("a consulta traz o responsável, e a entrega é lida só desta organização", async () => {
    const b = banco([{ origem_id: "case-1", status: "enviado", enviado_em: ENVIADO, erro: null }]);
    const { chamados } = await listarChamados(b.cliente, ORG, { estado: "abertos" });
    expect(b.consultas[0]!.select).toContain("responsavel_user_id");
    expect(chamados[0]!.responsavel_user_id).toBe("erick");

    const [caso] = await anexarEntregas(b.cliente, ORG, chamados);
    const leitura = b.consultas.find((c) => c.tabela === "avisos_ao_responsavel")!;
    expect(leitura.filtros).toEqual(
      expect.arrayContaining([
        ["eq", "organization_id", ORG],
        ["eq", "origem", "caso"],
        ["in", "origem_id", ["case-1"]],
      ]),
    );
    expect(caso).toMatchObject({ responsavel_nome: "Erick Fictício", entrega: { status: "enviado" } });
  });

  it.each([
    [{ status: "enviado", enviado_em: ENVIADO, erro: null }, "Responsável: Erick Fictício · avisado às 14h02"],
    [{ status: "sem_whatsapp", enviado_em: null, erro: null }, "Responsável: Erick Fictício · não avisado: sem WhatsApp"],
    [{ status: "pendente", enviado_em: null, erro: null }, "Responsável: Erick Fictício · aviso na fila do WhatsApp"],
    [{ status: "falhou", enviado_em: null, erro: "envio_falhou" }, "Responsável: Erick Fictício · não avisado: o WhatsApp falhou"],
  ])("a linha do caso diz o estado real do aviso (%o)", async (entrega, esperado) => {
    const b = banco([{ origem_id: "case-1", ...entrega }]);
    const { chamados, abertos } = await listarChamados(b.cliente, ORG, { estado: "abertos" });
    const corpo = { cases: await anexarEntregas(b.cliente, ORG, chamados), open_count: abertos };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ data: corpo }), { status: 200, headers: { "content-type": "application/json" } })),
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <CaseList />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("responsavel-do-caso")).toBeInTheDocument());
    expect(screen.getByTestId("responsavel-do-caso").textContent).toBe(esperado);
  });
});

describe("Tarefas: de onde a tarefa veio", () => {
  function tarefa(resto: Partial<Tarefa>): Tarefa {
    return {
      id: "t-1",
      organization_id: ORG,
      title: "Pedido de receita",
      description: null,
      due_date: null,
      priority: "high",
      status: "pending",
      lead_id: null,
      contact_id: null,
      assigned_to: "erick",
      created_by: null,
      created_at: "2026-12-05T12:00:00Z",
      updated_at: "2026-12-05T12:00:00Z",
      ...resto,
    };
  }
  const base = {
    podeEditar: true,
    aoEditar: vi.fn(),
    aoAlternarConcluida: vi.fn(),
    aoApagar: vi.fn(),
    nomeDoResponsavel: () => null,
    mostrarNegocio: false,
  };

  it("a do caso abre o atendimento; a do pedido de atendente abre a conversa; a comum não tem link", () => {
    render(
      <ListaDeTarefas
        {...base}
        tarefas={[
          tarefa({ id: "t-caso", case_id: "case-1" }),
          tarefa({ id: "t-handoff", aviso_id: "i1", avisos_ao_responsavel: [{ origem: "handoff", conversation_id: "conv-9" }] }),
          tarefa({ id: "t-comum", title: "Ligar para o fornecedor" }),
        ]}
      />,
    );
    // A lista agrupa por prazo: a ordem das linhas não é contrato deste teste.
    const links = screen.getAllByTestId("origem-da-tarefa");
    expect(links.map((l) => `${l.textContent} → ${l.getAttribute("href")}`).sort()).toEqual([
      "Abrir atendimento → /app/ai/cases?caso=case-1",
      "Abrir conversa → /app/inbox/conv-9",
    ]);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm vitest run tests/unit/avisos-ao-responsavel-nas-telas.test.tsx`
Expected: FAIL. `@/lib/avisos-ao-responsavel/na-lista` não existe; depois dele, `expected '…' to contain 'responsavel_user_id'`.

- [ ] **Step 3: Implementar**

Em `lib/escalacao/chamados.ts`:

1. `ChamadoDaLista` ganha, depois de `contact_phone`:

```ts
  /**
   * Quem ficou com o caso (avisos ao responsável, migration 0456). Opcional no
   * tipo só para os fixtures antigos; `achatarContato` sempre o preenche.
   */
  responsavel_user_id?: string | null;
```

2. As duas listas de colunas ganham a coluna:

```ts
const COLUNAS_LISTA =
  "id, title, summary, blocker, status, kind, opened_at, conversation_id, responsavel_user_id, " +
  "conversations:conversation_id(contacts:contact_id(name, phone_number))";

const COLUNAS_DETALHE =
  "id, title, summary, blocker, status, kind, source, opened_at, closed_at, conversation_id, responsavel_user_id, " +
  "conversations:conversation_id(contacts:contact_id(name, phone_number))";
```

3. `LinhaComContato` ganha `responsavel_user_id?: string | null;` e `achatarContato` ganha, depois de `contact_phone`:

```ts
    responsavel_user_id: r.responsavel_user_id ?? null,
```

Crie `lib/avisos-ao-responsavel/na-lista.ts`:

```ts
/**
 * Atendimentos diz quem ficou com o caso e se a pessoa foi avisada (spec
 * 2026-12-05). Lido pela SESSÃO (a RLS de `avisos_ao_responsavel` dá SELECT à
 * organização) e filtrado pela organização. Fica fora de `listarChamados` de
 * propósito: a ferramenta MCP usa a mesma lista e não precisa disto.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { ChamadoDaLista } from "@/lib/escalacao/chamados";
import { nomesDosAtendentes } from "@/lib/users/nome-do-atendente";

import type { EntregaDoAviso } from "./regras";

export interface ChamadoComResponsavel extends ChamadoDaLista {
  responsavel_nome: string | null;
  entrega: EntregaDoAviso | null;
}

export async function anexarEntregas(
  supabase: SupabaseClient,
  org: string,
  chamados: ChamadoDaLista[],
): Promise<ChamadoComResponsavel[]> {
  const entregas = new Map<string, EntregaDoAviso>();
  if (chamados.length > 0) {
    // Erro de leitura não derruba a lista: sem a linha, a tela só não mostra o rótulo.
    const { data } = await supabase
      .from("avisos_ao_responsavel")
      .select("origem_id, status, enviado_em, erro")
      .eq("organization_id", org)
      .eq("origem", "caso")
      .in("origem_id", chamados.map((c) => c.id));
    for (const l of (data ?? []) as Array<EntregaDoAviso & { origem_id: string }>) {
      entregas.set(l.origem_id, { status: l.status, enviado_em: l.enviado_em, erro: l.erro });
    }
  }
  const nomes = await nomesDosAtendentes(chamados.map((c) => c.responsavel_user_id));
  return chamados.map((c) => ({
    ...c,
    responsavel_nome: c.responsavel_user_id ? (nomes.get(c.responsavel_user_id) ?? null) : null,
    entrega: entregas.get(c.id) ?? null,
  }));
}
```

Em `app/api/v1/ai/cases/route.ts`, acrescente o import `import { anexarEntregas } from "@/lib/avisos-ao-responsavel/na-lista";` e troque o corpo do `try` por:

```ts
  try {
    const supabase = await createClient();
    if (parsed.data.status === "open") {
      const { chamados, abertos } = await listarChamados(supabase, org.orgId, { estado: "abertos" });
      return ok({ cases: await anexarEntregas(supabase, org.orgId, chamados), open_count: abertos }, { requestId });
    }

    // Um a mais que a página: é ele que diz se existe a próxima.
    const { chamados, abertos } = await listarChamados(supabase, org.orgId, {
      estado: "fechados",
      limite: LIMITE_DE_CONCLUIDOS + 1,
      depoisDe,
    });
    const temMais = chamados.length > LIMITE_DE_CONCLUIDOS;
    const pagina = temMais ? chamados.slice(0, LIMITE_DE_CONCLUIDOS) : chamados;
    const ultimo = pagina.at(-1);
    return ok(
      { cases: await anexarEntregas(supabase, org.orgId, pagina), open_count: abertos },
      {
        requestId,
        meta: { cursor: temMais && ultimo ? codificarPonto(ultimo) : null, has_more: temMais },
      },
    );
  } catch {
```

Em `hooks/ai/useCases.ts`, acrescente `import type { EntregaDoAviso } from "@/lib/avisos-ao-responsavel/regras";` e:

```ts
export interface CaseListItem extends ChamadoDaLista {
  status: CaseStatus;
  /** Avisos ao responsável (spec 2026-12-05): anexados pela rota da lista. */
  responsavel_nome?: string | null;
  entrega?: EntregaDoAviso | null;
}
```

Em `app/app/ai/cases/_components/CaseList.tsx`, acrescente `import { rotuloDaEntrega } from "@/lib/avisos-ao-responsavel/regras";` e, no `CaseRow`, logo depois do `<p>` do assunto:

```tsx
        {item.responsavel_user_id ? (
          <p className="text-xs text-muted-foreground" data-testid="responsavel-do-caso">
            {t("Responsável")}: {item.responsavel_nome ?? t("Atendente sem nome")}
            {(() => {
              const rotulo = rotuloDaEntrega(item.entrega ?? null);
              return rotulo ? ` · ${t(rotulo.chave).replace("{hora}", rotulo.hora ?? "")}` : null;
            })()}
          </p>
        ) : null}
```

Em `lib/tarefas/tipos.ts`, `Tarefa` ganha, depois de `lead?`:

```ts
  /** Avisos ao responsável (migration 0456): o caso que gerou a tarefa. */
  case_id?: string | null;
  /** O aviso da Central (pedido de atendente) que gerou a tarefa. */
  aviso_id?: string | null;
  /** Embutido pela rota: de onde o link "Abrir conversa" sai. */
  avisos_ao_responsavel?: Array<{ origem: string; conversation_id: string | null }> | null;
```

Nos dois `COLUNAS` de `app/api/v1/tasks/route.ts` e `app/api/v1/tasks/[id]/route.ts`, acrescente ao fim da string `, case_id, aviso_id, avisos_ao_responsavel(origem, conversation_id)`:

```ts
  "id, organization_id, title, description, due_date, priority, status, lead_id, contact_id, assigned_to, created_by, created_at, updated_at, lead:crm_leads(id, title), case_id, aviso_id, avisos_ao_responsavel(origem, conversation_id)";
```

Em `app/app/tasks/_components/ListaDeTarefas.tsx`, acrescente `import { linkDaTarefa } from "@/lib/avisos-ao-responsavel/regras";` e, logo depois do `{mostrarNegocio && tarefa.lead ? (…) : null}`:

```tsx
          {(() => {
            const origem = linkDaTarefa(tarefa);
            return origem ? (
              <Link
                href={origem.href}
                data-testid="origem-da-tarefa"
                className="rounded-md text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t(origem.rotulo)}
              </Link>
            ) : null;
          })()}
```

Em `lib/i18n/dicionario.ts`, antes do `};` final (depois das da Task 8). Confira antes que nenhuma existe: `grep -nE '^  "?(avisado às|não avisado:|aviso na fila do WhatsApp)' lib/i18n/dicionario.ts` deve voltar vazio. "Responsável", "Atendente sem nome", "Abrir atendimento" e "Abrir conversa" já existem.

```ts
  // Avisos ao responsável (spec 2026-12-05) — Atendimentos.
  "avisado às {hora}": { es: "avisado a las {hora}" },
  "não avisado: sem WhatsApp": { es: "no avisado: sin WhatsApp" },
  "aviso na fila do WhatsApp": { es: "aviso en la cola de WhatsApp" },
  "não avisado: o WhatsApp falhou": { es: "no avisado: falló el WhatsApp" },
```

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm vitest run tests/unit/avisos-ao-responsavel-nas-telas.test.tsx tests/unit/caso-tem-tipo-da-rota-ate-a-tela.test.tsx tests/unit/case-list.test.tsx tests/unit/case-detail.test.tsx tests/unit/tarefas-no-card-rotas.test.ts tests/unit/tarefas-lista-confirmacoes.test.tsx tests/unit/i18n-espanhol-cobre-a-tela.test.ts`
Expected: PASS.

Run: `NODE_OPTIONS=--max-old-space-size=6144 pnpm typecheck && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/escalacao/chamados.ts lib/avisos-ao-responsavel/na-lista.ts app/api/v1/ai/cases/route.ts hooks/ai/useCases.ts \
  app/app/ai/cases/_components/CaseList.tsx lib/tarefas/tipos.ts app/api/v1/tasks/route.ts "app/api/v1/tasks/[id]/route.ts" \
  app/app/tasks/_components/ListaDeTarefas.tsx lib/i18n/dicionario.ts tests/unit/avisos-ao-responsavel-nas-telas.test.tsx
git commit -m "feat(avisos): Atendimentos mostra o responsável e o aviso; Tarefas mostra de onde veio"
```

---

### Task 10: Prova pela tela, registro e fechamento

**Files:**
- Create: `tests/e2e/avisos-ao-responsavel.spec.ts`
- Modify: `.github/workflows/e2e.yml` (`SPECS_PARTE_6`, depois de `inbox-enviar-exame-ao-prontuario.spec.ts`, linha ~847)
- Create: `.changes/avisos-ao-responsavel.md`
- Create: `docs/architecture/avisos-ao-responsavel.architecture.json`
- Modify: `docs/architecture/README.md` (linha na tabela), `tests/unit/mapas-de-arquitetura.test.ts` (caso novo)
- Modify: `docs/testing/user-journey-map.md` (seção J46 no fim)

**Interfaces:**
- Consumes: tudo das Tasks 1–9, pela tela e pelos endpoints de cron (`/api/v1/cron/event-log-drain`) e de webhook (`/api/v1/webhooks/waha/{token}`).
- Produces: a spec `avisos-ao-responsavel.spec.ts` no CI; o fragmento de versão; o mapa vivo; a J46.

- [ ] **Step 1: Escrever a spec e2e que falha**

Crie `tests/e2e/avisos-ao-responsavel.spec.ts`:

```ts
import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";

import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { credenciaisSupabaseDeTeste } from "../../scripts/lib/env-de-teste";

/**
 * AVISOS AO RESPONSÁVEL — pela tela (spec 2026-12-05, migration 0456).
 *
 *   1. o gerente cadastra o WhatsApp do Erick em Equipe;
 *   2. escolhe o Erick para o assunto Clínico em Distribuição de atendimento;
 *   3. a IA abre um caso clínico (linha em `agent_cases`, como o motor grava;
 *      a IA não roda no e2e) e o dreno do event_log manda o WhatsApp — o
 *      RECEPTOR na porta do WAHA prova o texto que saiu;
 *   4. Atendimentos diz "Responsável: Erick … · avisado às HHhMM";
 *   5. Tarefas mostra a tarefa com o link "Abrir atendimento";
 *   6. o Erick responde "ok" pelo webhook de produção, e o número dele não vira contato;
 *   7. o caso resolvido fecha a tarefa.
 *
 * Organização própria, criada aqui e apagada no fim. Receptor como em
 * `agenda-paciente-confirma.spec.ts`: o `.env.e2e` aponta o WAHA para
 * `127.0.0.1:3999`, onde não há ninguém.
 */
const credenciais = credenciaisSupabaseDeTeste();
const db = createClient(credenciais.url, credenciais.serviceRole, { auth: { persistSession: false } });
const senha = `Local-${randomUUID()}!`;
const ZAP_ERICK = "5527990001401";
const TITULO = "Pedido de receita e exames laboratoriais";

test.describe.configure({ timeout: 240_000 });

const orgs: string[] = [];
const usuarios: string[] = [];

async function inserir(tabela: string, valor: Record<string, unknown>): Promise<string> {
  const { data, error } = await db.from(tabela).insert(valor).select("id").single();
  if (error) throw new Error(`${tabela}: ${error.message}`);
  return (data as { id: string }).id;
}

async function usuario(nome: string, email: string): Promise<string> {
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { full_name: nome },
  });
  if (error || !data.user) throw error ?? new Error("usuário não criado");
  usuarios.push(data.user.id);
  return data.user.id;
}

async function fixture() {
  const gerenteEmail = `avisos-gerente-${randomUUID()}@invariant.test`;
  const gerente = await usuario("Gerente Avisos Teste", gerenteEmail);
  const erick = await usuario("Erick Avisos Teste", `avisos-erick-${randomUUID()}@invariant.test`);
  const org = await inserir("organizations", {
    slug: `avisos-${randomUUID()}`,
    display_name: "Clínica Avisos ao Responsável",
    legal_name: "Clínica Avisos ao Responsável",
    onboarded_at: new Date().toISOString(),
  });
  orgs.push(org);
  for (const [user_id, role] of [
    [gerente, "admin"],
    [erick, "agent"],
  ]) {
    await inserir("user_organizations", { organization_id: org, user_id, role, accepted_at: new Date().toISOString() });
  }
  const webhookToken = `e2e-avisos-${randomUUID()}`;
  const sessao = `e2e-avisos-${randomUUID()}`;
  const canal = await inserir("channel_sessions", {
    organization_id: org,
    waha_session_name: sessao,
    display_name: "Número da clínica E2E",
    status: "WORKING",
    webhook_secret_encrypted: "\\x00",
    webhook_path_token: webhookToken,
  });
  // Janela 0h–24h: a hora do CI não pode decidir a spec.
  const janela = await db
    .from("channel_knobs")
    .upsert(
      { organization_id: org, channel_session_id: canal, window_start_hour: 0, window_end_hour: 24, allow_sunday: true },
      { onConflict: "organization_id,channel_session_id" },
    );
  if (janela.error) throw janela.error;
  const contato = await inserir("contacts", { organization_id: org, name: "Vagner Fictício", phone_number: "+5527990009901" });
  const conversa = await inserir("conversations", {
    organization_id: org,
    contact_id: contato,
    channel_session_id: canal,
    status: "open",
    is_group: false,
  });
  return { org, gerenteEmail, erick, webhookToken, sessao, conversa };
}

interface Receptor {
  envios: Array<{ chatId: string; text: string }>;
  fechar: () => Promise<void>;
}

async function subirReceptor(numeros: string[]): Promise<Receptor> {
  const base = new URL(process.env.WAHA_API_BASE_URL ?? "");
  expect(["127.0.0.1", "localhost"], "o receptor só sobe em loopback").toContain(base.hostname);
  const envios: Receptor["envios"] = [];
  const server: Server = createServer((req, res) => {
    let corpo = "";
    req.on("data", (c: Buffer) => (corpo += c.toString("utf8")));
    req.on("end", () => {
      const url = new URL(req.url ?? "/", base);
      let resposta: unknown = {};
      if (url.pathname === "/api/contacts/check-exists") {
        const fone = url.searchParams.get("phone") ?? "";
        resposta = numeros.includes(fone) ? { numberExists: true, chatId: `${fone}@c.us` } : { numberExists: false };
      } else if (url.pathname === "/api/sendText" && req.method === "POST") {
        const { chatId, text } = JSON.parse(corpo || "{}") as { chatId?: string; text?: string };
        envios.push({ chatId: chatId ?? "", text: text ?? "" });
        resposta = { id: `3EB0E2E${randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}` };
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(resposta));
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(Number(base.port), base.hostname, resolve);
  });
  return { envios, fechar: () => new Promise<void>((resolve) => server.close(() => resolve())) };
}

function segredoDoCron(): string {
  const s = process.env.INTERNAL_CRON_SECRET || process.env.INTERNAL_SECRET;
  if (!s) throw new Error("O e2e precisa da credencial local do cron (INTERNAL_SECRET).");
  return s;
}

async function drenar(page: Page) {
  const r = await page.request.post("/api/v1/cron/event-log-drain", {
    headers: { authorization: `Bearer ${segredoDoCron()}` },
  });
  expect(r.status(), await r.text()).toBe(200);
}

async function entrar(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel(/e-?mail/i).fill(email);
  await page.getByLabel(/senha/i).fill(senha);
  await page.getByRole("button", { name: /entrar/i }).click();
  await page.waitForURL(/\/app(?:\/|$)/, { timeout: 60_000 });
}

async function evidencia(page: Page, info: TestInfo, nome: string) {
  await page.screenshot({ path: info.outputPath(`${nome}.png`), fullPage: true });
}

test.afterAll(async () => {
  test.setTimeout(120_000);
  for (const org of orgs) {
    const r = await db.from("organizations").delete().eq("id", org);
    if (r.error) throw r.error;
  }
  for (const id of usuarios) {
    const r = await db.auth.admin.deleteUser(id);
    if (r.error) throw r.error;
  }
});

test("o caso clínico vira tarefa e WhatsApp para quem resolve o assunto", async ({ page }, info) => {
  const f = await fixture();
  const receptor = await subirReceptor([ZAP_ERICK]);
  try {
    await entrar(page, f.gerenteEmail);

    await test.step("1 · o gerente cadastra o WhatsApp do Erick em Equipe", async () => {
      await page.goto("/app/team");
      await page.getByRole("button", { name: "WhatsApp para avisos: Erick Avisos Teste" }).click();
      await page.getByLabel("Erick Avisos Teste").fill("(27) 99000-1401");
      await page.getByRole("button", { name: "Salvar" }).click();
      await expect(page.getByText("WhatsApp salvo.")).toBeVisible();
      await expect(page.getByText("WhatsApp para avisos: (27) 99000-1401")).toBeVisible();
      await evidencia(page, info, "1-whatsapp-para-avisos");
    });

    await test.step("2 · escolhe o Erick para o assunto Clínico", async () => {
      await page.goto("/app/settings/atendimento");
      await page.getByText("Quando uma pessoa responde o cliente").click();
      const cartao = page.getByTestId("responsaveis-por-assunto");
      await cartao.getByRole("combobox", { name: "Clínico" }).click();
      await page.getByRole("option", { name: "Erick Avisos Teste" }).click();
      await cartao.getByRole("button", { name: "Salvar" }).click();
      await expect(page.getByText("Responsáveis salvos.")).toBeVisible();
      await evidencia(page, info, "2-quem-resolve-cada-assunto");
    });

    const caso = await inserir("agent_cases", {
      organization_id: f.org,
      conversation_id: f.conversa,
      title: TITULO,
      summary: "Resumo que não pode sair no WhatsApp",
      blocker: "Bloqueio que não pode sair no WhatsApp",
      kind: "clinico",
    });

    await test.step("3 · a IA abre o caso, e o WhatsApp do Erick recebe as quatro linhas", async () => {
      await expect
        .poll(
          async () => {
            await drenar(page);
            return receptor.envios.filter((e) => e.chatId.startsWith(ZAP_ERICK)).length;
          },
          { timeout: 60_000, intervals: [1_000, 2_000, 5_000] },
        )
        .toBe(1);
      const linhas = receptor.envios.find((e) => e.chatId.startsWith(ZAP_ERICK))!.text.split("\n");
      expect(linhas.slice(0, 3)).toEqual(["Atendimento para você (Clínico)", TITULO, "Paciente: Vagner"]);
      expect(linhas[3]).toMatch(new RegExp(`^Abrir: https?://.+/app/ai/cases\\?caso=${caso}$`));
      expect(linhas.join("\n")).not.toContain("não pode sair");
    });

    await test.step("4 · Atendimentos diz quem ficou com o caso e que foi avisado", async () => {
      await page.goto("/app/ai/cases");
      const linha = page.getByTestId("case-item").filter({ hasText: TITULO });
      await expect(linha.getByTestId("responsavel-do-caso")).toHaveText(
        /^Responsável: Erick Avisos Teste · avisado às \d{2}h\d{2}$/,
      );
      await evidencia(page, info, "4-atendimentos");
    });

    await test.step("5 · Tarefas mostra a tarefa e o caminho para o atendimento", async () => {
      await page.goto("/app/tasks");
      await expect(page.getByText(TITULO)).toBeVisible();
      await expect(page.getByTestId("origem-da-tarefa").first()).toHaveAttribute("href", `/app/ai/cases?caso=${caso}`);
      await evidencia(page, info, "5-tarefas");
    });

    await test.step("6 · o 'ok' do Erick não vira contato", async () => {
      const r = await page.request.post(`/api/v1/webhooks/waha/${f.webhookToken}`, {
        data: {
          event: "message",
          session: f.sessao,
          payload: {
            id: `e2e-avisos-${randomUUID()}`,
            from: `${ZAP_ERICK}@c.us`,
            fromMe: false,
            body: "ok",
            timestamp: Math.floor(Date.now() / 1000),
            _data: { notifyName: "Erick" },
          },
        },
      });
      expect(r.status(), await r.text()).toBe(200);
      const { count } = await db
        .from("contacts")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", f.org)
        .like("phone_number", "%990001401");
      expect(count, "o número de aviso da equipe virou contato").toBe(0);
    });

    await test.step("7 · o caso resolvido fecha a tarefa", async () => {
      const fim = await db
        .from("agent_cases")
        .update({ status: "resolved", closed_at: new Date().toISOString() })
        .eq("id", caso);
      if (fim.error) throw fim.error;
      await expect
        .poll(
          async () => {
            await drenar(page);
            const { data } = await db.from("crm_tasks").select("status").eq("organization_id", f.org).eq("case_id", caso).single();
            return (data as { status: string } | null)?.status;
          },
          { timeout: 60_000, intervals: [1_000, 2_000, 5_000] },
        )
        .toBe("done");
    });
  } finally {
    await receptor.fechar();
  }
});
```

Em `.github/workflows/e2e.yml`, em `SPECS_PARTE_6`, depois da linha `        inbox-enviar-exame-ao-prontuario.spec.ts`:

```yaml
        avisos-ao-responsavel.spec.ts
```

- [ ] **Step 2: Rodar e ver passar (as Tasks 1–9 já estão no ar)**

Receita de ambiente fresco do CLAUDE.md: Supabase local pg15 com o `baseline.sql` aplicado, `next build` + `next start`, worktree com `node_modules` real, fora de `/tmp`.

Run: `pnpm test:e2e tests/e2e/avisos-ao-responsavel.spec.ts`
Expected: PASS, com as cinco evidências em `test-results/`. Copie-as para `.superpowers/evidence/avisos-ao-responsavel/`.

Se falhar no passo 3 com o envio vazio, olhe o `detail` do consumidor no `event_log`:

```bash
psql "$SUPABASE_DB_URL" -c "select event_type, consumed_by, attempts, last_error from event_log
  where organization_id = '<org da spec>' order by created_at desc limit 10;"
```

Run: `pnpm vitest run tests/unit/e2e-cobertura-completa.test.ts`
Expected: PASS. A spec nova está em `SPECS_PARTE_6`.

- [ ] **Step 3: Fragmento de versão, mapa vivo e jornada**

Crie `.changes/avisos-ao-responsavel.md`:

```markdown
---
impacto: exige_acao
secao: adicionado
titulo: Cada assunto tem um responsável, que recebe a tarefa e um WhatsApp
---

Em Configurações › Distribuição de atendimento, "Quem resolve cada assunto"
escolhe a pessoa de cada assunto (Horário, Pagamento, Clínico…) e o responsável
padrão, que recebe os pedidos de atendente e o que não tiver dono. Em Equipe, o
campo "WhatsApp para avisos" guarda o celular de cada pessoa. Quando a IA abre
um atendimento, a pessoa do assunto recebe uma tarefa e uma mensagem pelo
WhatsApp da clínica, dentro da janela de envio do número. O pedido de atendente
e o lembrete de caso parado também chegam pelo WhatsApp, e o que foi entregue
sai da Central. O passo "Avisar a equipe" dos follow-ups foi desativado: os
fluxos que o usam continuam funcionando, e ele só avança para o próximo passo.
Sem ninguém configurado, o resto não muda.

## Requer atenção

O passo "Avisar a equipe" dos follow-ups não cria mais aviso na Central. Se a
sua equipe dependia dele, cadastre em Equipe o "WhatsApp para avisos" de quem
atende e escolha os responsáveis em Configurações › Distribuição de atendimento.
```

Confira: `pnpm release:conferir` deve listar o fragmento como `exige_acao` sem erro de forma.

Crie `docs/architecture/avisos-ao-responsavel.architecture.json`:

```json
{
  "schema_version": 1,
  "diagram_type": "architecture",
  "meta": {
    "title": "Avisos ao responsável",
    "subtitle": "o caso, o pedido de atendente e o lembrete viram tarefa e WhatsApp para quem resolve o assunto",
    "output": "avisos-ao-responsavel.html",
    "quality_profile": "standard"
  },
  "lanes": [
    { "id": "humano", "label": "O que a equipe vê" },
    { "id": "borda", "label": "Borda HTTP e cron" },
    { "id": "regra", "label": "Motor" },
    { "id": "dados", "label": "Banco" },
    { "id": "canal", "label": "Canal" }
  ],
  "mainPath": ["caso", "eventos", "consumidor", "motor", "fila", "envio", "zap"],
  "nodes": [
    { "id": "tela_equipe", "lane": "humano", "col": 1, "type": "frontend", "label": "Equipe › WhatsApp para avisos", "sublabel": "manager edita" },
    { "id": "tela_distribuicao", "lane": "humano", "col": 2, "type": "frontend", "label": "Distribuição › Quem resolve cada assunto", "sublabel": "podeAdministrarEmpresa" },
    { "id": "tela_atendimentos", "lane": "humano", "col": 3, "type": "frontend", "label": "Atendimentos", "sublabel": "Responsável · avisado às" },
    { "id": "tela_tarefas", "lane": "humano", "col": 4, "type": "frontend", "label": "Tarefas", "sublabel": "Abrir atendimento / Abrir conversa" },
    { "id": "central", "lane": "humano", "col": 5, "type": "frontend", "label": "Central de avisos", "sublabel": "só o que não foi entregue" },
    { "id": "rota_zap", "lane": "borda", "col": 1, "type": "api", "label": "PATCH /api/v1/team/{id}/whatsapp-avisos", "sublabel": "audita sem o número" },
    { "id": "acao_donos", "lane": "borda", "col": 2, "type": "api", "label": "salvarResponsaveisPorAssunto", "sublabel": "server action" },
    { "id": "consumidor", "lane": "borda", "col": 3, "type": "worker", "label": "consumidor avisos-ao-responsavel", "sublabel": "case_opened/closed · aviso_criado · handoff_resolved" },
    { "id": "cron", "lane": "borda", "col": 4, "type": "worker", "label": "cron case-stale-watcher", "sublabel": "pendentes e tarefas de handoff respondidas" },
    { "id": "ingestao", "lane": "borda", "col": 5, "type": "worker", "label": "ingestão do WhatsApp", "sublabel": "ignora o número da equipe" },
    { "id": "motor", "lane": "regra", "col": 2, "type": "service", "label": "motor.ts", "sublabel": "quem recebe · tarefa · fila · fechar" },
    { "id": "regras", "lane": "regra", "col": 3, "type": "service", "label": "regras.ts", "sublabel": "textos sem resumo · rótulos" },
    { "id": "ritmo", "lane": "regra", "col": 4, "type": "service", "label": "ritmo do número", "sublabel": "trava do canal · janela · resposta" },
    { "id": "caso", "lane": "dados", "col": 1, "type": "database", "label": "agent_cases", "sublabel": "responsavel_user_id" },
    { "id": "eventos", "lane": "dados", "col": 2, "type": "database", "label": "event_log", "sublabel": "eventos que já existiam" },
    { "id": "donos", "lane": "dados", "col": 3, "type": "database", "label": "responsaveis_por_assunto + user_organizations.whatsapp_avisos" },
    { "id": "fila", "lane": "dados", "col": 4, "type": "database", "label": "avisos_ao_responsavel", "sublabel": "um por origem · sem o texto" },
    { "id": "tarefas", "lane": "dados", "col": 5, "type": "database", "label": "crm_tasks", "sublabel": "case_id / aviso_id únicos" },
    { "id": "inbox", "lane": "dados", "col": 6, "type": "database", "label": "agent_inbox_items", "sublabel": "handoff · case_stale" },
    { "id": "envio", "lane": "canal", "col": 3, "type": "service", "label": "getAdapter(provider).send", "sublabel": "nunca sendMessageHandler" },
    { "id": "zap", "lane": "canal", "col": 4, "type": "external", "label": "WhatsApp do responsável" }
  ],
  "edges": [
    { "id": "e1", "from": "tela_equipe", "to": "rota_zap", "label": "salva o número" },
    { "id": "e2", "from": "rota_zap", "to": "donos", "label": "grava dígitos com DDI" },
    { "id": "e3", "from": "tela_distribuicao", "to": "acao_donos", "label": "salva os donos" },
    { "id": "e4", "from": "acao_donos", "to": "donos", "label": "upsert / apaga" },
    { "id": "e5", "from": "caso", "to": "eventos", "label": "gatilho emite case_opened/closed" },
    { "id": "e6", "from": "inbox", "to": "eventos", "label": "gatilho emite aviso_criado" },
    { "id": "e7", "from": "eventos", "to": "consumidor", "label": "dreno" },
    { "id": "e8", "from": "consumidor", "to": "motor", "label": "processar / fechar" },
    { "id": "e9", "from": "cron", "to": "motor", "label": "pendentes + varredura" },
    { "id": "e10", "from": "motor", "to": "donos", "label": "escolhe quem recebe" },
    { "id": "e11", "from": "motor", "to": "regras", "label": "texto e quem" },
    { "id": "e12", "from": "motor", "to": "tarefas", "label": "cria e fecha a tarefa" },
    { "id": "e13", "from": "motor", "to": "fila", "label": "registra e entrega" },
    { "id": "e14", "from": "motor", "to": "caso", "label": "responsavel_user_id" },
    { "id": "e15", "from": "motor", "to": "ritmo", "label": "decidir e registrar" },
    { "id": "e16", "from": "ritmo", "to": "envio", "label": "liberado" },
    { "id": "e17", "from": "envio", "to": "zap", "label": "texto pelo número da clínica" },
    { "id": "e18", "from": "motor", "to": "inbox", "label": "entregue → resolved" },
    { "id": "e19", "from": "inbox", "to": "central", "label": "o que não foi entregue fica" },
    { "id": "e20", "from": "fila", "to": "tela_atendimentos", "label": "avisado às / falhou" },
    { "id": "e21", "from": "caso", "to": "tela_atendimentos", "label": "Responsável" },
    { "id": "e22", "from": "tarefas", "to": "tela_tarefas", "label": "Abrir atendimento / conversa" },
    { "id": "e23", "from": "zap", "to": "ingestao", "label": "o 'ok' e o eco voltam" },
    { "id": "e24", "from": "ingestao", "to": "donos", "label": "é número da equipe? descarta" },
    { "id": "e25", "from": "regras", "to": "tela_atendimentos", "label": "rótulo da entrega" },
    { "id": "e26", "from": "regras", "to": "tela_tarefas", "label": "linkDaTarefa" },
    { "id": "e27", "from": "tela_atendimentos", "to": "caso", "label": "abre o caso" },
    { "id": "e28", "from": "central", "to": "inbox", "label": "resolver à mão" },
    { "id": "e29", "from": "tela_tarefas", "to": "tarefas", "label": "concluir (não fecha o caso)" }
  ]
}
```

Em `docs/architecture/README.md`, acrescente à tabela:

```markdown
| `avisos-ao-responsavel.architecture.json` | avisos ao responsável (migration 0456) — 21 peças, 29 arestas, 5 faixas; o caso, o pedido de atendente e o lembrete viram tarefa + WhatsApp a quem resolve o assunto, pelos eventos que já existiam; a fila sem o texto (LGPD), a trava do número e o laço de retorno (falhou → fica na Central; Atendimentos diz "não avisado") |
```

Em `tests/unit/mapas-de-arquitetura.test.ts`, depois do caso do bônus da equipe:

```ts
  it("os avisos ao responsável estão no mapa, e toda peça tem ≥2 arestas", () => {
    const m = JSON.parse(
      fs.readFileSync(path.join(DIR, "avisos-ao-responsavel.architecture.json"), "utf8"),
    ) as Mapa;
    const grau = (id: string) => (m.edges ?? []).filter((e) => e.from === id || e.to === id).length;
    for (const { id } of m.nodes ?? []) {
      expect(grau(id), `${id} com menos de 2 arestas — é ilha pelo invariante 1`).toBeGreaterThanOrEqual(2);
    }
    // O laço de retorno: o que não foi entregue volta à Central e à tela de Atendimentos.
    expect((m.edges ?? []).filter((e) => e.from === "fila").map((e) => e.to)).toContain("tela_atendimentos");
  });
```

No fim de `docs/testing/user-journey-map.md`:

```markdown
## J46 — Avisos ao responsável pelo WhatsApp `[P1]` (2026-12-05)

Pedido do André: o atendimento que a IA abre tem de ter DONO, e o dono tem de ficar sabendo sem abrir o CRM. Migration 0456. Spec `docs/superpowers/specs/2026-12-05-avisos-ao-responsavel-design.md`.

| Caso | O que a pessoa faz | Resultado esperado | Situação |
|---|---|---|---|
| J46.1 `[P1]` | Em Equipe, cadastra o WhatsApp de uma pessoa | "WhatsApp salvo." e a linha mostra "WhatsApp para avisos: (27) 99000-1401" | PROVADO NA TELA |
| J46.2 `[P1]` | Em Distribuição, escolhe a pessoa do assunto Clínico | "Responsáveis salvos." | PROVADO NA TELA |
| J46.3 `[P0]` | A IA abre um caso clínico | A pessoa recebe as quatro linhas pelo número da clínica, sem resumo nem bloqueio | PROVADO NA TELA (receptor) |
| J46.4 `[P1]` | Abre Atendimentos | "Responsável: … · avisado às HHhMM" | PROVADO NA TELA |
| J46.5 `[P1]` | Abre Tarefas | A tarefa com "Abrir atendimento" | PROVADO NA TELA |
| J46.6 `[P1]` | A pessoa responde "ok" | O número dela não vira contato nem conversa | PROVADO NA TELA (webhook) |
| J46.7 `[P1]` | O caso é resolvido | A tarefa fecha | PROVADO NA TELA |
| J46.8 `[P1]` | Fora da janela, sem número, número caído, 3 falhas | O aviso espera ou fica na Central | INVARIANTE (`avisos-ao-responsavel-motor`) |

**O que esta jornada NÃO tem:** WhatsApp real (o receptor faz o papel do WAHA), Safari de verdade e o pedido de atendente pela tela (coberto no invariante).
```

- [ ] **Step 4: Rodar a Definition of Done inteira**

Run (cada um, e leia o exit code):

```bash
NODE_OPTIONS=--max-old-space-size=6144 pnpm typecheck
pnpm lint
pnpm lint:channels
pnpm test:unit > /tmp/vt.log 2>&1; echo "exit=$?"
grep -aE "Test Files|Tests |Errors " /tmp/vt.log | tail -3
pnpm test:db
pnpm test:shell
pnpm test:e2e tests/e2e/avisos-ao-responsavel.spec.ts tests/e2e/followup-journey.spec.ts
pnpm release:conferir
```

Expected: todos com exit 0. No `test:unit`, o exit code é a autoridade; a linha `Errors` tem de estar vazia. `followup-journey` entra porque a paleta do editor de follow-up mudou.

Afirmações de estado (DoD 16), só sobre o que mudou:

```bash
grep -rn "Avisar a equipe\|notify_team\|followup_notify_team" docs/current-state.md docs/index.md AGENTS.md CLAUDE.md docs/prd docs/specs 2>/dev/null
```

Toda frase que diga que a caixa abre aviso na Central passa a dizer que ela foi desativada em 2026-12-05 e aponta para esta spec.

- [ ] **Step 5: Commit e corpo do PR**

```bash
git add tests/e2e/avisos-ao-responsavel.spec.ts .github/workflows/e2e.yml .changes/avisos-ao-responsavel.md \
  docs/architecture/avisos-ao-responsavel.architecture.json docs/architecture/README.md tests/unit/mapas-de-arquitetura.test.ts \
  docs/testing/user-journey-map.md
git commit -m "test(avisos): jornada pela tela, mapa vivo, fragmento de versão e J46"
```

No corpo do PR, o Living System Checklist (`docs/doctrine/sistema-vivo.md`), nomeando o artefato de cada resposta:

- **entrada:** `ai.case_opened`, `central.aviso_criado` (handoff de contato, `case_stale`), `ai.case_closed`, `ai.handoff_resolved` → `avisosAoResponsavelHandler`; telas de Equipe e Distribuição;
- **saída:** `crm_tasks` com `case_id`/`aviso_id`; WhatsApp ao responsável por `getAdapter(...).send`; `agent_inbox_items` resolvido quando entregue;
- **atividade/log:** `crm_task.created`/`crm_task.updated` (sem ator), `ai.aviso_ao_responsavel_entregue`, `team.whatsapp_avisos_changed`, `ai.responsaveis_por_assunto_configurados`; `task_created`/`task_completed` na linha do tempo do negócio;
- **aparece na tela:** Atendimentos ("Responsável · avisado às"), Tarefas ("Abrir atendimento"/"Abrir conversa");
- **porta na navegação:** nenhuma tela nova; Equipe, Distribuição de atendimento, Atendimentos e Tarefas já estão em `lib/navigation/catalogo.ts`;
- **anti-morte:** a rodada de hora em hora do `case-stale-watcher` (pendentes, 3 tentativas, tarefas de handoff respondidas);
- **laço de retorno (invariante 7):** aviso que falha fica na Central e Atendimentos diz "não avisado: …"; quem vê ajusta o número em Equipe ou o dono em Distribuição;
- **mapa vivo:** `docs/architecture/avisos-ao-responsavel.architecture.json`, toda peça com ≥2 arestas.

---

## Self-Review

**1. Cobertura da spec**

| Item da spec | Onde |
|---|---|
| Responsável por assunto + responsável padrão; tela "Quem resolve cada assunto" | Task 1 (tabela), Task 4 (`escolherDono`), Task 8 (action + tela) |
| "WhatsApp para avisos" em Equipe, editável por manager+, com o texto de ajuda | Task 1 (coluna), Task 8 (rota PATCH + diálogo) |
| Caso novo → tarefa + WhatsApp de 4 linhas; só título e primeiro nome | Task 3 (textos), Task 4 (motor), Task 5 (consumidor) |
| Pedido de atendente → tarefa de título fixo + WhatsApp com link da conversa | Task 3, Task 4 (`processarHandoff`), Task 5 |
| Lembrete "N de teto … há X" ao responsável, sem tarefa nova | Task 3, Task 4 (`processarLembrete`), Decisão 12 |
| Tarefa fecha pelo desfecho; concluir a tarefa não fecha o caso | Task 5 (`fecharTarefaDoCaso`, invariante de fechamento) |
| Tarefa do handoff fecha na primeira mensagem da equipe ou na volta para a IA | Task 5 (`fecharTarefasDoHandoff`, varredura), Decisão 4 |
| Ritmo do lembrete inalterado | nenhuma mudança no `case-stale-watcher` além da rodada nova |
| Central só com o não entregue; caso novo continua sem aviso na Central | Task 4 (`entregar` resolve só `handoff`/`lembrete`) |
| Janela e throttle do número; tarefa criada na hora | Task 4 (adiar), Task 5 (`comTravaDoNumero`, `decidirRitmo`) |
| Ingestão ignora o número da equipe nos dois caminhos | Task 6 |
| "Avisar a equipe" fora da paleta, fluxos não quebram, rótulo "(desativado)", abertos resolvidos uma vez | Task 7, data fix na Task 1 |
| Rótulos de Atendimentos e Tarefas | Task 3 (`rotuloDaEntrega`, `linkDaTarefa`), Task 9 |
| Assunto "Clínico" e o fail-safe clínico | Task 2 |
| Nunca `sendMessageHandler` | Task 5 (`enviarPeloCanal` por `getAdapter`) |
| Tripla de migration, RLS, revoke, auditoria, i18n, vocabulário, `.changes`, DoD | Tasks 1, 5, 7, 8, 9, 10 |

Nenhum item da spec ficou sem tarefa.

**2. Placeholders.** Antes do commit do plano, `grep -nE "TBD|TODO|a definir|similar à Task|igual à Task" docs/superpowers/plans/2026-12-05-avisos-ao-responsavel.md` devolve só esta linha. Os únicos números "~" são linhas de arquivo que outro PR pode deslocar; cada um vem com o trecho de código que ancora a edição.

**3. Consistência de tipos e nomes**
- `DepsDoAviso.ritmo.comTrava(org, canalId, acao)` é o mesmo na Task 4 (motor e invariante), na Task 5 (`comTravaDoNumero` e o invariante de fechamento) e nos dublês.
- `statusDaTarefaPeloDesfecho` nasce na Task 3 e entra no import do motor na Task 5, junto de `fecharTarefaDoCaso`.
- `TarefaGravada` (Task 4) é o que `registro.tarefaCriada`/`tarefaFechada` recebem e o que `registraAtividadeDaTarefa` aceita (`Pick` dos mesmos seis campos).
- `EntregaDoAviso` e `rotuloDaEntrega` (Task 3) são os de `na-lista.ts`, `CaseListItem` e `CaseList` (Task 9); as chaves de `rotuloDaEntrega` são as do dicionário na Task 9.
- `linkDaTarefa` (Task 3) lê `case_id` e `avisos_ao_responsavel`, os mesmos campos opcionais que `Tarefa` e `COLUNAS` ganham na Task 9.
- `ASSUNTO_PADRAO` e `TIPOS_DE_CASO` são a fonte do vocabulário no motor (Task 4), na action e na tela (Task 8).
- `CHAVE_DOS_AVISOS = "avisos-ao-responsavel"` é a chave que o teste de registro (Task 5) procura.
- Os três códigos de auditoria nascem na Task 5 e são usados nas Tasks 5 e 8.

**4. Review Focus → teste**
1. Idempotência e concorrência → Task 4, "o mesmo evento duas vezes, e duas execuções ao mesmo tempo…".
2. WhatsApp que não sai → Task 4, "fora da janela…", "número da clínica desconectado…", "envio que falha 3 vezes…", "sem WhatsApp…".
3. Destinatário errado → Task 4, "responsável que não enxerga o número…" e "dono que não é membro desta organização…"; e Task 5, "id de outra organização não fecha nada".
4. O "ok" e o eco → Task 6, `lib/waha/ingest-numero-da-equipe.test.ts`; e a Task 10, passo 6.
5. LGPD → Task 4, "o WhatsApp nunca leva o resumo nem o bloqueio"; Task 1, "o título da tarefa acompanha o do caso"; Task 10, passo 3.

**5. Contradições achadas na spec** (decididas acima; ficam para o André confirmar)
- O exemplo "aviso na Central: sem WhatsApp" de Atendimentos contradiz a §4 ("caso novo não tem aviso na Central"). A tela diz o estado real (Decisão 7). O rótulo "sem WhatsApp: não recebe aviso no celular" da tela de Distribuição ficou como a spec pede, mas só é verdade para o pedido de atendente e o lembrete.
- `capacidade_nova` contradiz `docs/doctrine/versionamento.md`: o passo "Avisar a equipe" deixa de avisar, e algo que existia e some pede `exige_acao` (Decisão 16).
- A spec fecha a tarefa do handoff "na primeira mensagem da equipe", mas não existe evento drenável disso; fecha em até 1 h pela varredura (Decisão 4).
- As colunas que a spec dá a `avisos_ao_responsavel` não bastam para a fila (conversa, próxima tentativa, unicidade) (Decisão 2).
- Copiar o título do caso para a tarefa escaparia da cascata LGPD; um gatilho o mantém em sincronia (Decisão 9).
- O pedido de atendente "vai ao padrão", mas o alerta de urgência também é `handoff` (com ref na conversa); só o de ref no contato aciona o fluxo (Decisão 5).
- O cron atual conta "há X" a partir de `opened_at`; o WhatsApp conta a partir de `coalesce(espera_desde, opened_at)` (Decisão 12), então os dois podem divergir num caso que voltou do cliente.
- A trava do número fica presa durante o envio HTTP, como no `runBeforeSend` (marcado com `ponytail:` na Task 5).
