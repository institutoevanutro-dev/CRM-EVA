/**
 * Os atalhos de período das telas de IA (Uso e Evolução): N dias que terminam
 * HOJE, em UTC. É o desenho do período de abertura das duas rotas (30 dias,
 * teto de 90), então "Últimos 30 dias" e a tela recém-aberta mostram o mesmo.
 */
export const ATALHOS_EM_DIAS = [7, 30, 90] as const;

const DIA_MS = 86_400_000;

export function ultimosDiasUtc(dias: number, agora = new Date()): { de: string; ate: string } {
  const fim = Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate());
  const dia = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return { de: dia(fim - (dias - 1) * DIA_MS), ate: dia(fim) };
}

/** O atalho que estas duas datas desenham hoje, ou `null` (é "Outro período"). */
export function atalhoEmDias(de: string, ate: string, agora = new Date()): number | null {
  return (
    ATALHOS_EM_DIAS.find((n) => {
      const p = ultimosDiasUtc(n, agora);
      return p.de === de && p.ate === ate;
    }) ?? null
  );
}
