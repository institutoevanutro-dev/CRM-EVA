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
