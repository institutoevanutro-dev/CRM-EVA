import { beforeAll, describe, expect, it } from "vitest";

import { sql } from "./gov-helpers";

/**
 * Migration 0449 — o funil, a linha do tempo e as tarefas não podem custar por
 * linha no RLS.
 *
 * A policy `crm_leads_select` chamava `fn_can_view_lead(organization_id,
 * owner_user_id)` em TODA linha candidata — função `stable security definer set
 * search_path = public`, que o Postgres não inlina e que refaz
 * `fn_is_platform_admin()` e `fn_user_role_in_org()` por linha. Medido numa
 * clínica em 01/12/2026: contar 1.472 negócios como administrador levava 228 ms
 * (155 µs por linha), contra 5 ms para contar 1.828 conversas, que já usam o
 * escopo por conjunto desde a 0420. As filhas pagavam em dobro, dentro do
 * `EXISTS`: 279 µs por atividade.
 *
 * Porte do original (migration 9313 de lá, issue #4323), no molde da 0420 deste
 * fork, com a mesma diferença: o papel `provider` (profissional) só vê o negócio
 * atribuído a ele, inclusive com `visibility_mode = 'all'`.
 *
 * Este arquivo prende as pontas do conserto:
 *
 *  1. a VISIBILIDADE é idêntica à da régua antiga — as DUAS formulações rodam
 *     sobre a MESMA fixture e o conjunto é comparado linha a linha, pessoa por
 *     pessoa. `fn_can_view_lead` segue sendo a fonte da verdade da escada para
 *     quem escreve; se as duas divergirem no futuro, este teste fica vermelho;
 *  2. as três FILHAS (`crm_lead_activities`, `crm_lead_links`, `crm_tasks`)
 *     seguem o MESMO conjunto do negócio-pai;
 *  3. o custo não voltou a ser por linha — gate no `qual` das policies, no plano
 *     e na contagem de execuções da função de escopo;
 *  4. a função nova não é alcançável por `anon` nem por `PUBLIC`.
 *
 * Namespace 9e5c (cada invariante tem banco próprio).
 */

const ORG_OWN = "9e5c0001-0000-4000-8000-000000000000"; // visibility_mode = 'own'
const ORG_FILA = "9e5c0002-0000-4000-8000-000000000000"; // visibility_mode = 'own_and_unassigned'
const ORG_ALHEIA = "9e5c0003-0000-4000-8000-000000000000"; // visibility_mode = 'own'
const ORG_PADRAO = "9e5c0004-0000-4000-8000-000000000000"; // settings {} ⇒ default 'own_and_unassigned'
const ORG_TUDO = "9e5c0005-0000-4000-8000-000000000000"; // visibility_mode = 'all'
const ORG_INVALIDO = "9e5c0006-0000-4000-8000-000000000000"; // visibility_mode = 'invalido'

const PLATAFORMA = "9e5c1000-0000-4000-8000-000000000001"; // platform admin
const ADMIN = "9e5c1000-0000-4000-8000-000000000002"; // admin de ORG_OWN
const AGENTE_OWN = "9e5c1000-0000-4000-8000-000000000003"; // agent de ORG_OWN (own)
const AGENTE_FILA = "9e5c1000-0000-4000-8000-000000000004"; // agent de ORG_FILA (own_and_unassigned)
const REVOGADO = "9e5c1000-0000-4000-8000-000000000005"; // vínculo revogado em ORG_OWN (papel nulo)
const FORASTEIRO = "9e5c1000-0000-4000-8000-000000000006"; // agent só de ORG_ALHEIA
const OUTRO = "9e5c1000-0000-4000-8000-000000000007"; // agent nas seis organizações
const VIEWER = "9e5c1000-0000-4000-8000-000000000008"; // viewer de ORG_TUDO ('all')
const GERENTE = "9e5c1000-0000-4000-8000-000000000009"; // manager de ORG_OWN ('own')
const AGENTE_TUDO = "9e5c1000-0000-4000-8000-00000000000a"; // agent de ORG_TUDO ('all')
const AGENTE_INVALIDO = "9e5c1000-0000-4000-8000-00000000000b"; // agent de ORG_INVALIDO
const SUPORTE = "9e5c1000-0000-4000-8000-00000000000c"; // platform admin com sessão de suporte
const VIEWER_OWN = "9e5c1000-0000-4000-8000-00000000000d"; // viewer de ORG_OWN ('own')
// As duas pessoas que só existem neste fork ou que a revisão pediu:
const PROVEDOR = "9e5c1000-0000-4000-8000-00000000000e"; // provider de ORG_TUDO ('all') e de ORG_FILA
const DUAS_ORGS = "9e5c1000-0000-4000-8000-00000000000f"; // admin de ORG_FILA e agent de ORG_OWN ('own')
const SESSAO_SUPORTE = "9e5c6000-0000-4000-8000-000000000001";

type Lead = { id: string; org: string; owner: string | null };

const ORGS = [
  { id: ORG_OWN, settings: `'{"visibility_mode":"own"}'::jsonb` },
  { id: ORG_FILA, settings: `'{"visibility_mode":"own_and_unassigned"}'::jsonb` },
  { id: ORG_ALHEIA, settings: `'{"visibility_mode":"own"}'::jsonb` },
  { id: ORG_PADRAO, settings: `'{}'::jsonb` },
  { id: ORG_TUDO, settings: `'{"visibility_mode":"all"}'::jsonb` },
  { id: ORG_INVALIDO, settings: `'{"visibility_mode":"invalido"}'::jsonb` },
] as const;

/** Id determinístico: a organização é o primeiro grupo, o ordinal é o último. */
function idLead(org: string, ordinal: number): string {
  return `${org.slice(0, 8)}-0000-4000-8000-${String(ordinal).padStart(12, "0")}`;
}

/**
 * 21 negócios. Em cada organização: o do agent, o sem responsável e o de outra
 * pessoa. Mais o do PROVEDOR em ORG_TUDO, o do DUAS_ORGS em ORG_OWN e os dois
 * de ORG_OWN atribuídos a quem NÃO é membro dela (ver LEADS_DE_QUEM_NAO_E_MEMBRO).
 */
const LEADS: Lead[] = [
  { id: idLead(ORG_OWN, 1), org: ORG_OWN, owner: AGENTE_OWN },
  { id: idLead(ORG_OWN, 2), org: ORG_OWN, owner: null },
  { id: idLead(ORG_OWN, 3), org: ORG_OWN, owner: OUTRO },
  { id: idLead(ORG_OWN, 4), org: ORG_OWN, owner: DUAS_ORGS },
  // A GUARDA DE ORGANIZAÇÃO do ramo do responsável. O negócio é DELE no papel
  // (`owner_user_id = auth.uid()`), mas ele não é membro de ORG_OWN: o vínculo
  // do REVOGADO foi revogado e o FORASTEIRO só pertence a ORG_ALHEIA. Sem o
  // `and organization_id in (select ... from fn_lead_scope())` ao lado do
  // `owner_user_id = auth.uid()`, os dois enxergariam estes negócios.
  { id: idLead(ORG_OWN, 5), org: ORG_OWN, owner: REVOGADO },
  { id: idLead(ORG_OWN, 6), org: ORG_OWN, owner: FORASTEIRO },
  { id: idLead(ORG_FILA, 1), org: ORG_FILA, owner: AGENTE_FILA },
  { id: idLead(ORG_FILA, 2), org: ORG_FILA, owner: null },
  { id: idLead(ORG_FILA, 3), org: ORG_FILA, owner: OUTRO },
  { id: idLead(ORG_ALHEIA, 1), org: ORG_ALHEIA, owner: FORASTEIRO },
  { id: idLead(ORG_ALHEIA, 2), org: ORG_ALHEIA, owner: null },
  { id: idLead(ORG_ALHEIA, 3), org: ORG_ALHEIA, owner: OUTRO },
  { id: idLead(ORG_PADRAO, 1), org: ORG_PADRAO, owner: null },
  { id: idLead(ORG_PADRAO, 2), org: ORG_PADRAO, owner: OUTRO },
  // `visibility_mode = 'all'`: quem abre a organização inteira é o MODO, não o
  // papel — menos para o provider, que continua só com o que é dele.
  { id: idLead(ORG_TUDO, 1), org: ORG_TUDO, owner: AGENTE_TUDO },
  { id: idLead(ORG_TUDO, 2), org: ORG_TUDO, owner: OUTRO },
  { id: idLead(ORG_TUDO, 3), org: ORG_TUDO, owner: null },
  { id: idLead(ORG_TUDO, 4), org: ORG_TUDO, owner: PROVEDOR },
  // Modo INVÁLIDO: cai no `else false` da escada antiga e, na nova, em nenhuma
  // das duas colunas — só o dono enxerga.
  { id: idLead(ORG_INVALIDO, 1), org: ORG_INVALIDO, owner: AGENTE_INVALIDO },
  { id: idLead(ORG_INVALIDO, 2), org: ORG_INVALIDO, owner: null },
  { id: idLead(ORG_INVALIDO, 3), org: ORG_INVALIDO, owner: OUTRO },
];

/** Atribuídos a quem não é membro da organização: invisíveis para o próprio dono. */
const LEADS_DE_QUEM_NAO_E_MEMBRO = [idLead(ORG_OWN, 5), idLead(ORG_OWN, 6)];

const FILHAS = ["crm_lead_activities", "crm_lead_links", "crm_tasks"] as const;

const POLICIES = [
  "crm_leads_select",
  "crm_lead_activities_select",
  "crm_lead_links_select",
  "crm_tasks_select",
] as const;

function lista(saida: string): string[] {
  const ultima = saida.split("\n").pop() ?? "-";
  return ultima === "-" ? [] : ultima.split(",").sort();
}

beforeAll(() => {
  const orgs = ORGS.map(
    (o, i) =>
      `('${o.id}', 's9e5c-${i + 1}', 'S9e5c Org ${i + 1}', 'S9e5c Org ${i + 1}', ${o.settings})`,
  ).join(",\n      ");

  const usuarios = [
    PLATAFORMA,
    ADMIN,
    AGENTE_OWN,
    AGENTE_FILA,
    REVOGADO,
    FORASTEIRO,
    OUTRO,
    VIEWER,
    GERENTE,
    AGENTE_TUDO,
    AGENTE_INVALIDO,
    SUPORTE,
    VIEWER_OWN,
    PROVEDOR,
    DUAS_ORGS,
  ]
    .map((u, i) => `('${u}', 'pessoa${i + 1}@s9e5c.test')`)
    .join(",\n      ");

  const vinculos = [
    `('${ADMIN}', '${ORG_OWN}', 'admin')`,
    `('${AGENTE_OWN}', '${ORG_OWN}', 'agent')`,
    `('${AGENTE_FILA}', '${ORG_FILA}', 'agent')`,
    `('${FORASTEIRO}', '${ORG_ALHEIA}', 'agent')`,
    `('${OUTRO}', '${ORG_OWN}', 'agent')`,
    `('${OUTRO}', '${ORG_FILA}', 'agent')`,
    `('${OUTRO}', '${ORG_ALHEIA}', 'agent')`,
    `('${OUTRO}', '${ORG_PADRAO}', 'agent')`,
    `('${OUTRO}', '${ORG_TUDO}', 'agent')`,
    `('${OUTRO}', '${ORG_INVALIDO}', 'agent')`,
    `('${VIEWER}', '${ORG_TUDO}', 'viewer')`,
    `('${VIEWER_OWN}', '${ORG_OWN}', 'viewer')`,
    `('${AGENTE_TUDO}', '${ORG_TUDO}', 'agent')`,
    `('${GERENTE}', '${ORG_OWN}', 'manager')`,
    `('${AGENTE_INVALIDO}', '${ORG_INVALIDO}', 'agent')`,
    // O provider nas duas organizações em que um agent veria MAIS que o próprio.
    `('${PROVEDOR}', '${ORG_TUDO}', 'provider')`,
    `('${PROVEDOR}', '${ORG_FILA}', 'provider')`,
    // Papéis DIFERENTES em duas organizações: o conjunto é por organização, e a
    // autoridade de uma não pode escorrer para a outra.
    `('${DUAS_ORGS}', '${ORG_FILA}', 'admin')`,
    `('${DUAS_ORGS}', '${ORG_OWN}', 'agent')`,
  ].join(",\n        ");

  const indiceOrg = (org: string) => ORGS.findIndex((o) => o.id === org);
  const pipelineDe = (org: string) => `9e5c200${indiceOrg(org) + 1}-0000-4000-8000-000000000001`;
  const stageDe = (org: string) => `9e5c300${indiceOrg(org) + 1}-0000-4000-8000-000000000001`;

  const pipelines = ORGS.map(
    (o, i) => `('${pipelineDe(o.id)}', '${o.id}', 'Funil ${i + 1}', 'funil-${i + 1}')`,
  ).join(",\n      ");
  const stages = ORGS.map(
    (o) => `('${stageDe(o.id)}', '${o.id}', '${pipelineDe(o.id)}', 'Novo', 'novo', 1000)`,
  ).join(",\n      ");

  const leads = LEADS.map(
    (l) =>
      `('${l.id}', '${l.org}', '${pipelineDe(l.org)}', '${stageDe(l.org)}', 'Negocio ${l.id.slice(-2)}', ${l.owner ? `'${l.owner}'` : "null"})`,
  ).join(",\n      ");

  const atividade = (l: Lead) =>
    `('${l.id.slice(0, 8)}-a000-4000-8000-${l.id.slice(-12)}', '${l.org}', '${l.id}', 'crm', 'note', '{}'::jsonb)`;
  const vinculo = (l: Lead) =>
    `('${l.id.slice(0, 8)}-b000-4000-8000-${l.id.slice(-12)}', '${l.org}', '${l.id}', 'external', '9e5c9000-0000-4000-8000-000000000001', 'reference')`;
  // Tarefa presa ao negócio e SEM responsável: o único ramo da policy que a
  // mostra é o do negócio-pai.
  const tarefa = (l: Lead) =>
    `('${l.id.slice(0, 8)}-e000-4000-8000-${l.id.slice(-12)}', '${l.org}', 'Tarefa ${l.id.slice(-2)}', '${l.id}')`;

  sql(`
    insert into public.organizations (id, slug, legal_name, display_name, settings) values
      ${orgs}
    on conflict (id) do nothing;

    insert into auth.users (id, email) values
      ${usuarios}
    on conflict (id) do nothing;

    insert into public.user_organizations (user_id, organization_id, role) values
        ${vinculos}
    on conflict do nothing;

    -- O papel nulo da escada: vínculo revogado. fn_user_role_in_org devolve
    -- null, e a régua antiga diz "não é membro ⇒ nada".
    insert into public.user_organizations (user_id, organization_id, role, revoked_at)
      values ('${REVOGADO}', '${ORG_OWN}', 'agent', now())
    on conflict do nothing;

    insert into public.platform_admins (user_id, granted_by, scope, mfa_required, reason)
      values ('${PLATAFORMA}', '${ADMIN}', 'full', false, 'fixture do invariante 0449'),
             ('${SUPORTE}', '${ADMIN}', 'full', false, 'fixture do invariante 0449 (suporte)')
    on conflict (user_id) do nothing;

    -- Sessão de suporte ATIVA: a sessão do Auth e a linha do produto que a amarra
    -- à organização. O claims leva o session_id — sem ele fn_support_context()
    -- devolve null e o caso vira decorativo.
    insert into auth.sessions (id, user_id, aal, not_after)
      values ('${SESSAO_SUPORTE}', '${SUPORTE}', 'aal2', now() + interval '2 hours')
    on conflict (id) do nothing;

    insert into public.platform_support_sessions
      (organization_id, actor_user_id, auth_session_id, access_mode, expires_at)
      values ('${ORG_ALHEIA}', '${SUPORTE}', '${SESSAO_SUPORTE}', 'full', now() + interval '1 hour')
    on conflict do nothing;

    insert into public.crm_pipelines (id, organization_id, name, slug) values
      ${pipelines}
    on conflict (id) do nothing;

    insert into public.crm_stages (id, organization_id, pipeline_id, name, slug, position) values
      ${stages}
    on conflict (id) do nothing;

    insert into public.crm_leads (id, organization_id, pipeline_id, stage_id, title, owner_user_id) values
      ${leads}
    on conflict (id) do nothing;

    insert into public.crm_lead_activities (id, organization_id, lead_id, source_module, type, payload) values
      ${LEADS.map(atividade).join(",\n      ")}
    on conflict (id) do nothing;

    insert into public.crm_lead_links (id, organization_id, lead_id, target_kind, target_id, link_kind) values
      ${LEADS.map(vinculo).join(",\n      ")}
    on conflict (id) do nothing;

    insert into public.crm_tasks (id, organization_id, title, lead_id) values
      ${LEADS.map(tarefa).join(",\n      ")}
    on conflict (id) do nothing;
  `);
});

/**
 * Claims do JWT simulado — o MESMO objeto nas duas formulações. O SUPORTE entra
 * também com `session_id` e `aal`, que é o que `fn_support_context()` exige.
 */
function claimsDe(userId: string): string {
  const claims: Record<string, string> = { sub: userId };
  if (userId === SUPORTE) {
    claims.session_id = SESSAO_SUPORTE;
    claims.aal = "aal2";
  }
  return JSON.stringify(claims);
}

/** O que a POLICY nova devolve: role authenticated + claims, como o PostgREST. */
function negocioPelaPolicy(userId: string): string[] {
  return lista(
    sql(`
      set role authenticated;
      select set_config('request.jwt.claims', '${claimsDe(userId)}', false);
      select coalesce(string_agg(id::text, ',' order by id), '-') from public.crm_leads;
    `),
  );
}

/**
 * O que a RÉGUA ANTIGA devolve, com os mesmos claims: a formulação por linha
 * (`fn_can_view_lead`), em sessão de superusuário para que só ela filtre.
 */
function negocioPelaReguaAntiga(userId: string): string[] {
  return lista(
    sql(`
      select set_config('request.jwt.claims', '${claimsDe(userId)}', false);
      select coalesce(string_agg(id::text, ',' order by id), '-')
        from public.crm_leads
       where public.fn_can_view_lead(organization_id, owner_user_id);
    `),
  );
}

/** O que cada FILHA devolve (o lead_id de cada linha visível), pela policy. */
function filhosPelaPolicy(userId: string): Record<string, string[]> {
  const saida = sql(`
    set role authenticated;
    select set_config('request.jwt.claims', '${claimsDe(userId)}', false);
    ${FILHAS.map(
      (t) =>
        `select '${t}=' || coalesce(string_agg(lead_id::text, ',' order by lead_id), '-') from public.${t};`,
    ).join("\n    ")}
  `);
  const resultado: Record<string, string[]> = {};
  for (const linha of saida.split("\n")) {
    const [tabela, valores] = linha.split("=");
    if (!tabela || valores === undefined) continue;
    resultado[tabela] = valores === "-" ? [] : valores.split(",").sort();
  }
  return resultado;
}

/**
 * A expressão INSTALADA de uma policy filha, avaliada como superusuário: a RLS
 * de `crm_leads` não filtra o `EXISTS`, então só a régua da própria filha decide.
 * É o único jeito de exercitar a guarda de organização que a filha carrega — pelo
 * caminho normal a policy do negócio barra antes.
 */
function filhaSemARlsDoPai(tabela: "crm_lead_activities" | "crm_lead_links", userId: string): string[] {
  const qual = sql(`
    select qual from pg_policies
     where schemaname = 'public' and tablename = '${tabela}' and policyname = '${tabela}_select';
  `);
  return lista(
    sql(`
      select set_config('request.jwt.claims', '${claimsDe(userId)}', false);
      select coalesce(string_agg(lead_id::text, ',' order by lead_id), '-')
        from public.${tabela}
       where ${qual};
    `),
  );
}

const COMBINACOES: Array<{ nome: string; userId: string; esperado: number }> = [
  { nome: "platform admin", userId: PLATAFORMA, esperado: 21 },
  { nome: "admin da organização", userId: ADMIN, esperado: 6 },
  { nome: "manager da organização em visibility_mode = own", userId: GERENTE, esperado: 6 },
  { nome: "viewer em visibility_mode = all", userId: VIEWER, esperado: 4 },
  { nome: "viewer da organização em visibility_mode = own", userId: VIEWER_OWN, esperado: 6 },
  { nome: "agent em visibility_mode = all", userId: AGENTE_TUDO, esperado: 4 },
  { nome: "agent em visibility_mode = own", userId: AGENTE_OWN, esperado: 1 },
  { nome: "agent em visibility_mode = own_and_unassigned", userId: AGENTE_FILA, esperado: 2 },
  { nome: "agent em visibility_mode inválido", userId: AGENTE_INVALIDO, esperado: 1 },
  // dono de um negócio em ORG_OWN, com o vínculo revogado: nem o dele aparece
  { nome: "membro com vínculo revogado (papel nulo)", userId: REVOGADO, esperado: 0 },
  // só o de ORG_ALHEIA; o que está no nome dele em ORG_OWN não aparece
  { nome: "organização alheia", userId: FORASTEIRO, esperado: 1 },
  { nome: "platform admin em sessão de suporte ativa", userId: SUPORTE, esperado: 21 },
  // own 1 + fila 2 + alheia 1 + padrão 2 + tudo 4 + inválido 1
  { nome: "agent em seis organizações, uma de settings vazio", userId: OUTRO, esperado: 11 },
  // só o negócio dele: nem a organização 'all', nem a fila sem responsável
  { nome: "provider em 'all' e em own_and_unassigned", userId: PROVEDOR, esperado: 1 },
  // admin de ORG_FILA (3) + agent de ORG_OWN em 'own' (só o dele: 1)
  { nome: "admin de uma organização e agent de outra", userId: DUAS_ORGS, esperado: 4 },
];

describe("0449 — escopo de leitura do negócio avaliado uma vez, não por linha", () => {
  it("as duas formulações concordam linha a linha, pessoa por pessoa", () => {
    for (const { nome, userId } of COMBINACOES) {
      expect({ nome, linhas: negocioPelaPolicy(userId) }).toEqual({
        nome,
        linhas: negocioPelaReguaAntiga(userId),
      });
    }
  });

  it("pina a escada em números explícitos", () => {
    // Os números são a leitura da escada, não uma cópia da função.
    for (const { nome, userId, esperado } of COMBINACOES) {
      expect({ nome, total: negocioPelaPolicy(userId).length }).toEqual({ nome, total: esperado });
    }
  });

  it("⛔ provider só vê o negócio dele, mesmo com visibility_mode = 'all'", () => {
    // A diferença deste fork para o original: sem o `<> 'provider'` no conjunto,
    // o profissional veria os 4 negócios de ORG_TUDO e a fila de ORG_FILA.
    expect(negocioPelaPolicy(PROVEDOR)).toEqual([idLead(ORG_TUDO, 4)]);
  });

  it("⛔ papel de uma organização não escorre para a outra", () => {
    // Admin de ORG_FILA vê as 3 de lá; em ORG_OWN é agent em modo 'own' e vê só
    // a dele — nem a sem responsável, nem a dos colegas.
    const daFila = LEADS.filter((l) => l.org === ORG_FILA).map((l) => l.id);
    expect(negocioPelaPolicy(DUAS_ORGS)).toEqual([...daFila, idLead(ORG_OWN, 4)].sort());
  });

  it("modo inválido NÃO abre a organização: só o dono enxerga", () => {
    // Se alguém trocar o conjunto por `mode <> 'own'`, o sem responsável e o do
    // colega ficam visíveis e este caso cai.
    expect(negocioPelaPolicy(AGENTE_INVALIDO)).toEqual([idLead(ORG_INVALIDO, 1)]);
  });

  it("a sessão de suporte está realmente ativa e não muda o que a plataforma vê", () => {
    const contexto = sql(`
      select set_config('request.jwt.claims', '${claimsDe(SUPORTE)}', false);
      select coalesce((public.fn_support_context()->>'status'), 'null') || '|' ||
             (select count(*) from public.fn_user_org_ids() where fn_user_org_ids = '${ORG_ALHEIA}');
    `);
    expect(contexto.split("\n").pop()).toBe("active|1");
    expect(negocioPelaPolicy(SUPORTE)).toEqual(negocioPelaPolicy(PLATAFORMA));
  });

  it("organização alheia é invisível para quem não é membro dela", () => {
    for (const lead of negocioPelaPolicy(AGENTE_OWN)) {
      expect(LEADS.find((l) => l.id === lead)?.org).toBe(ORG_OWN);
    }
  });

  it("⛔ negócio atribuído a quem não é membro da organização não aparece nem para o dono", () => {
    // A guarda de organização do ramo do responsável. Quem decide aqui é a
    // policy do NEGÓCIO: sabotado e conferido, tirar o `and organization_id in
    // (select ... from fn_lead_scope())` de `crm_leads_select` deixa este caso
    // vermelho. Tirar a mesma guarda de uma policy FILHA não muda nada por este
    // caminho, porque o `EXISTS` dela lê `crm_leads` já filtrado pela policy do
    // negócio — a guarda da filha é exercitada no caso seguinte.
    expect(negocioPelaPolicy(REVOGADO)).toEqual([]);
    expect(negocioPelaPolicy(FORASTEIRO)).toEqual([idLead(ORG_ALHEIA, 1)]);
    for (const [quem, esperado] of [
      [REVOGADO, [] as string[]],
      [FORASTEIRO, [idLead(ORG_ALHEIA, 1)]],
    ] as const) {
      const filhas = filhosPelaPolicy(quem);
      for (const tabela of FILHAS) {
        expect({ quem, tabela, leads: filhas[tabela] }).toEqual({ quem, tabela, leads: esperado });
        for (const proibido of LEADS_DE_QUEM_NAO_E_MEMBRO) {
          expect({ quem, tabela, vaza: filhas[tabela]?.includes(proibido) }).toEqual({ quem, tabela, vaza: false });
        }
      }
    }
    // E a régua antiga diz o mesmo: papel nulo ⇒ nada, mesmo sendo o dono.
    expect(negocioPelaReguaAntiga(REVOGADO)).toEqual([]);
    expect(negocioPelaReguaAntiga(FORASTEIRO)).toEqual([idLead(ORG_ALHEIA, 1)]);
  });

  it("⛔ a filha esconde SOZINHA o negócio de quem não é membro, sem contar com a policy do pai", () => {
    // Defesa em profundidade: se um dia `crm_leads_select` afrouxar, a linha do
    // tempo e os vínculos não podem afrouxar junto. Sabotado e conferido: tirar
    // a guarda de organização do ramo do responsável em
    // `crm_lead_activities_select` deixa este caso vermelho naquela tabela.
    // (`crm_tasks_select` fica de fora: lá o `organization_id in (select
    // fn_user_org_ids())` de fora já barra quem não é membro.)
    for (const tabela of ["crm_lead_activities", "crm_lead_links"] as const) {
      expect({ tabela, leads: filhaSemARlsDoPai(tabela, REVOGADO) }).toEqual({ tabela, leads: [] });
      expect({ tabela, leads: filhaSemARlsDoPai(tabela, FORASTEIRO) }).toEqual({
        tabela,
        leads: [idLead(ORG_ALHEIA, 1)],
      });
      // E para quem É membro a régua isolada devolve o mesmo que a policy do pai.
      for (const membro of [AGENTE_FILA, DUAS_ORGS, PROVEDOR, ADMIN]) {
        expect({ tabela, membro, leads: filhaSemARlsDoPai(tabela, membro) }).toEqual({
          tabela,
          membro,
          leads: negocioPelaPolicy(membro),
        });
      }
    }
  });

  it("as três filhas seguem o MESMO conjunto do negócio-pai", () => {
    for (const { nome, userId } of COMBINACOES) {
      const visiveis = negocioPelaPolicy(userId);
      const filhas = filhosPelaPolicy(userId);
      for (const tabela of FILHAS) {
        expect({ nome, tabela, leads: filhas[tabela] }).toEqual({ nome, tabela, leads: visiveis });
      }
    }
  });

  it("as policies de leitura não chamam mais fn_can_view_lead (gate textual)", () => {
    for (const policy of POLICIES) {
      const qual = sql(`
        select coalesce(qual, '')
          from pg_policies
         where schemaname = 'public' and policyname = '${policy}';
      `);
      expect({ policy, tem: qual.includes("fn_can_view_lead") }).toEqual({ policy, tem: false });
      expect({ policy, usa: qual.includes("fn_lead_scope") }).toEqual({ policy, usa: true });
    }
  });

  it("o plano das contagens não chama a função por linha", () => {
    for (const tabela of ["crm_leads", ...FILHAS]) {
      const saida = sql(`
        set role authenticated;
        select set_config('request.jwt.claims', '{"sub":"${AGENTE_OWN}"}', false);
        explain (analyze, format json, costs off) select count(*) from public.${tabela};
      `);
      const plano = saida.slice(saida.indexOf("["));
      expect({ tabela, chama: plano.includes("fn_can_view_lead") }).toEqual({ tabela, chama: false });
      expect({ tabela, usa: plano.includes("fn_lead_scope") }).toEqual({ tabela, usa: true });
    }
  });

  it("a função de escopo roda 3 vezes por consulta, não uma por negócio", () => {
    // A policy de PRODUÇÃO é trocada pela MESMA forma, com uma sonda `volatile`
    // no lugar da função (uma linha gravada por EXECUÇÃO). Volatile é o caso
    // mais difícil de propósito: o planejador não pode memoizar nem pular a
    // sonda. Tudo numa transação: o rollback devolve a policy de produção.
    const sonda = (forma: "por_consulta" | "por_linha"): { visiveis: number; execucoes: number } => {
      const policy =
        forma === "por_consulta"
          ? `(select public.fn_is_platform_admin())
             or organization_id in (select s.organization_id from public.tmp_sonda_0449_por_consulta() s
                                     where s.org_wide_read)
             or (owner_user_id = auth.uid()
                 and organization_id in (select s.organization_id from public.tmp_sonda_0449_por_consulta() s))
             or (owner_user_id is null
                 and organization_id in (select s.organization_id from public.tmp_sonda_0449_por_consulta() s
                                          where s.sees_unassigned))`
          : `public.tmp_sonda_0449_por_linha(organization_id, owner_user_id)`;

      const saida = sql(`
        begin;
        create table public.tmp_sonda_0449 (pid int);
        create function public.tmp_sonda_0449_por_consulta()
        returns table (organization_id uuid, org_wide_read boolean, sees_unassigned boolean)
        language plpgsql volatile security definer set search_path = public as $sonda$
        begin
          insert into public.tmp_sonda_0449 values (pg_backend_pid());
          return query select s.organization_id, s.org_wide_read, s.sees_unassigned from public.fn_lead_scope() s;
        end $sonda$;
        create function public.tmp_sonda_0449_por_linha(p_org uuid, p_owner uuid)
        returns boolean language plpgsql volatile security definer set search_path = public as $sonda$
        begin
          insert into public.tmp_sonda_0449 values (pg_backend_pid());
          return public.fn_can_view_lead(p_org, p_owner);
        end $sonda$;
        grant execute on function public.tmp_sonda_0449_por_consulta() to authenticated;
        grant execute on function public.tmp_sonda_0449_por_linha(uuid, uuid) to authenticated;
        select set_config('request.jwt.claims', '{"sub":"${OUTRO}"}', false);

        drop policy "crm_leads_select" on public.crm_leads;
        create policy "crm_leads_select" on public.crm_leads for select using (${policy});

        delete from public.tmp_sonda_0449;
        set role authenticated;
        select 'visiveis=' || count(*) from public.crm_leads;
        reset role;
        select 'execucoes=' || count(*) from public.tmp_sonda_0449;
        rollback;
      `);

      return {
        visiveis: Number(/visiveis=(\d+)/.exec(saida)?.[1]),
        execucoes: Number(/execucoes=(\d+)/.exec(saida)?.[1]),
      };
    };

    // A forma nova: três avaliações (uma por disjunção) para 21 negócios.
    expect(sonda("por_consulta")).toEqual({ visiveis: 11, execucoes: 3 });
    // A forma antiga (o defeito): uma avaliação por LINHA candidata.
    expect(sonda("por_linha")).toEqual({ visiveis: 11, execucoes: LEADS.length });
  });

  it("⛔ a função nova não é alcançável por anon nem por PUBLIC", () => {
    // Função nova em `public` nasce exposta por duas origens (CLAUDE.md, doutrina
    // de migrations §9). `authenticated` precisa do EXECUTE: é a policy, rodando
    // como o próprio usuário, que a chama.
    const grants = sql(`
      select has_function_privilege('anon', 'public.fn_lead_scope()', 'EXECUTE')::text
             || '|' || has_function_privilege('authenticated', 'public.fn_lead_scope()', 'EXECUTE')::text
             || '|' || has_function_privilege('service_role', 'public.fn_lead_scope()', 'EXECUTE')::text
             || '|' || (select count(*) from aclexplode(p.proacl) a where a.grantee = 0)::text
             || '|' || p.provolatile::text || '|' || p.prosecdef::text
        from pg_proc p
       where p.oid = 'public.fn_lead_scope()'::regprocedure;
    `);
    expect(grants.split("\n").pop()).toBe("false|true|true|0|s|true");
  });

  it("fn_can_view_lead continua com o mesmo contrato e os mesmos grants", () => {
    // Quem escreve (criar, mover, transferir) continua usando a escada antiga.
    const contrato = sql(`
      select has_function_privilege('anon', 'public.fn_can_view_lead(uuid,uuid)', 'EXECUTE')::text
             || '|' || has_function_privilege('authenticated', 'public.fn_can_view_lead(uuid,uuid)', 'EXECUTE')::text
             || '|' || (select count(*) from aclexplode(p.proacl) a where a.grantee = 0)::text
             || '|' || p.provolatile::text || '|' || p.prosecdef::text
             || '|' || pg_get_function_identity_arguments(p.oid)
        from pg_proc p
       where p.oid = 'public.fn_can_view_lead(uuid,uuid)'::regprocedure;
    `);
    expect(contrato.split("\n").pop()).toBe("false|true|0|s|true|p_org uuid, p_owner_user_id uuid");
  });
});
