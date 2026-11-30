/**
 * Grava a pausa geral da IA numa instrução SÓ (`lib/ai/pausa-geral.ts` define o
 * formato). Ler o `settings` inteiro, mesclar em JS e regravar perdia chave de
 * quem salvasse outro ajuste no mesmo instante — o defeito que
 * `app/actions/settings/updateMarcaDaOrganizacao.ts` documenta. Aqui o
 * `jsonb_set` troca só `atendimento.ia_pausada`, e o `where` só grava quando o
 * estado muda: dois cliques ao mesmo tempo dão uma gravação e uma auditoria.
 */
import type { Queryable } from "@/lib/agent-engine/queue/queue";

export interface PausaParaGravar {
  desde: string;
  por_user_id: string | null;
  por_nome: string | null;
}

/** `mudou: false` = já estava no estado pedido (ou a organização não existe). `antes` é o valor que havia. */
export async function gravarPausaGeral(
  db: Queryable,
  orgId: string,
  pausa: PausaParaGravar | null,
): Promise<{ mudou: boolean; antes: unknown }> {
  const { rows } = await db.query<{ antes: unknown }>(
    `with atual as (
       select id, settings->'atendimento'->'ia_pausada' as antes
         from organizations
        where id = $1
          for update
     )
     update organizations o
        set settings = jsonb_set(
              coalesce(o.settings, '{}'::jsonb),
              '{atendimento}',
              (case when jsonb_typeof(o.settings->'atendimento') = 'object'
                    then o.settings->'atendimento' else '{}'::jsonb end)
                || jsonb_build_object('ia_pausada', $2::jsonb),
              true)
       from atual
      where o.id = atual.id
        -- mesma régua de lerPausaGeralDaIA: ausente, null ou false = ligada
        and (coalesce(atual.antes, 'null'::jsonb) not in ('null'::jsonb, 'false'::jsonb)) <> $3::boolean
     returning atual.antes`,
    [orgId, JSON.stringify(pausa), pausa !== null],
  );
  return rows.length > 0 ? { mudou: true, antes: rows[0]!.antes } : { mudou: false, antes: null };
}
