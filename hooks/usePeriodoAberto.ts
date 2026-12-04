"use client";

import { useState } from "react";

import { OUTRO_PERIODO, type OpcaoDeFiltro } from "@/components/shell/BarraDeFiltros";
import { useT } from "@/hooks/i18n/useT";
import { instantesDoPeriodo, ultimosDiasLocais } from "@/lib/periodo/dias-locais";

const TODO_O_PERIODO = "tudo";

/**
 * O período das telas que abrem SEM recorte de data e filtram por instante
 * (Histórico de alterações, Leads recebidos). Devolve o que o `FiltroDePeriodo`
 * pede e o intervalo já em instantes, do primeiro ao último do dia de quem olha.
 */
export function usePeriodoAberto() {
  const t = useT();
  const [periodo, setPeriodo] = useState<string>(TODO_O_PERIODO);
  // As datas de "Outro período" partem do último atalho escolhido (ou de 7 dias).
  const [datas, setDatas] = useState(() => ultimosDiasLocais(7));

  const opcoes: OpcaoDeFiltro[] = [
    { valor: TODO_O_PERIODO, rotulo: t("Todo o período") },
    { valor: "1", rotulo: t("Hoje") },
    { valor: "7", rotulo: `${t("Últimos")} 7 ${t("dias")}` },
    { valor: "30", rotulo: `${t("Últimos")} 30 ${t("dias")}` },
  ];
  const instantes =
    periodo === TODO_O_PERIODO ? undefined : instantesDoPeriodo(datas.de, datas.ate);

  return {
    /** As props do `FiltroDePeriodo`. */
    filtro: {
      valor: periodo,
      aoMudar: (valor: string) => {
        setPeriodo(valor);
        if (valor !== TODO_O_PERIODO && valor !== OUTRO_PERIODO) {
          setDatas(ultimosDiasLocais(Number(valor)));
        }
      },
      opcoes,
      de: datas.de,
      ate: datas.ate,
      aoMudarDatas: setDatas,
    },
    from: instantes?.from,
    to: instantes?.to,
    ligado: periodo !== TODO_O_PERIODO,
    limpar: () => setPeriodo(TODO_O_PERIODO),
  };
}
