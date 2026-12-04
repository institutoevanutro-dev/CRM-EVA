/**
 * O período das telas que filtram por INSTANTE (Histórico de alterações, Leads
 * recebidos). O dia é o de quem olha: "Hoje" é o dia do relógio da pessoa, e o
 * intervalo vai do primeiro ao último instante desses dias.
 */
const doisDigitos = (n: number) => String(n).padStart(2, "0");
const dia = (d: Date) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;

export function ultimosDiasLocais(dias: number, agora = new Date()): { de: string; ate: string } {
  const inicio = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - (dias - 1));
  return { de: dia(inicio), ate: dia(agora) };
}

// O campo de data deixa digitar ano de 5 dígitos, que o relógio não lê: a ponta
// fica sem filtro, em vez de `toISOString()` lançar e derrubar a tela.
function instante(dataHora: string): string | undefined {
  const d = new Date(dataHora);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** Data-hora sem fuso é lida como hora local: é o que se quer aqui. */
export function instantesDoPeriodo(de: string, ate: string): { from?: string; to?: string } {
  return { from: instante(`${de}T00:00:00`), to: instante(`${ate}T23:59:59.999`) };
}
