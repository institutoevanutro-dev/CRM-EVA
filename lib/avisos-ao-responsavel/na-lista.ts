/**
 * Atendimentos diz quem ficou com o caso e se a pessoa foi avisada (spec
 * 2026-12-05). Lido pela SESSÃO (a RLS de `avisos_ao_responsavel` dá SELECT à
 * organização) e filtrado pela organização. Fica fora de `listarChamados` de
 * propósito: a ferramenta MCP usa a mesma lista e não precisa disto.
 *
 * Só dados: a hora do rótulo ("avisado às 14h02") é montada no componente
 * cliente, no fuso de quem vê. Aqui (servidor em UTC) ela sairia 3 h adiantada.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { ChamadoDaLista } from "@/lib/escalacao/chamados";
import { logger } from "@/lib/logger";
import { buscaEmLotes, codigoDaFalha } from "@/lib/supabase/em-lotes";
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
  // Em lotes: os abertos vêm todos, e o `.in()` vai na URL. Erro de leitura não
  // derruba a lista: sem a linha, a tela só não mostra o rótulo — mas avisa no log.
  const { data, error } = await buscaEmLotes<EntregaDoAviso & { origem_id: string }>(
    chamados.map((c) => c.id),
    (lote) =>
      supabase
        .from("avisos_ao_responsavel")
        .select("origem_id, status, enviado_em, erro")
        .eq("organization_id", org)
        .eq("origem", "caso")
        .in("origem_id", lote),
  );
  if (error) {
    logger.warn("[avisos-ao-responsavel] leitura das entregas falhou; Atendimentos sem o rótulo", {
      organization_id: org,
      error: codigoDaFalha(error),
    });
  }
  const entregas = new Map<string, EntregaDoAviso>(
    data.map((l) => [l.origem_id, { status: l.status, enviado_em: l.enviado_em, erro: l.erro }]),
  );
  // Os ids vêm de `agent_cases` desta organização (consulta filtrada por ela).
  const nomes = await nomesDosAtendentes(chamados.map((c) => c.responsavel_user_id));
  return chamados.map((c) => ({
    ...c,
    responsavel_nome: c.responsavel_user_id ? (nomes.get(c.responsavel_user_id) ?? null) : null,
    entrega: entregas.get(c.id) ?? null,
  }));
}
