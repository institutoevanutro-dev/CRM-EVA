"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BarraDeFiltros,
  FiltroDeEscolha,
  FiltroDePeriodo,
  OUTRO_PERIODO,
} from "@/components/shell/BarraDeFiltros";
import { useT } from "@/hooks/i18n/useT";
import { PONTO_POR_ID } from "@/lib/ai/pontos/registro";
import { ATALHOS_EM_DIAS, atalhoEmDias, ultimosDiasUtc } from "@/lib/periodo/ultimos-dias-utc";

export interface UsageFiltersAgent {
  id: string;
  name: string;
}

interface Props {
  agents: UsageFiltersAgent[];
  /** Os `llm_calls.purpose` que aparecem no período: a lista vem do banco, nunca fixa. */
  kinds: string[];
  initial: {
    agent_id?: string;
    invocation_kind?: string;
    from?: string;
    to?: string;
  };
}

const ALL_AGENTS = "all";
const DEBOUNCE_MS = 300;
/** Sem datas na URL a rota lê os últimos 30 dias: é o atalho de abertura. */
const ABERTURA = "30";

export function UsageFilters({ agents, kinds, initial }: Props) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [agentId, setAgentId] = useState<string>(initial.agent_id ?? ALL_AGENTS);
  const [kind, setKind] = useState<string>(initial.invocation_kind ?? "all");
  const [from, setFrom] = useState<string>(initial.from ?? "");
  const [to, setTo] = useState<string>(initial.to ?? "");
  // O atalho em vigor. Datas na URL que desenham um atalho hoje abrem nele; as
  // outras, em "Outro período".
  const [periodo, setPeriodo] = useState<string>(() => {
    if (!initial.from && !initial.to) return ABERTURA;
    const dias = atalhoEmDias(initial.from ?? "", initial.to ?? "");
    return dias ? String(dias) : OUTRO_PERIODO;
  });

  const mudarPeriodo = (valor: string) => {
    setPeriodo(valor);
    if (valor === ABERTURA) {
      // Sem datas: a mesma chave da tela recém-aberta, que já está guardada.
      setFrom("");
      setTo("");
    } else if (valor !== OUTRO_PERIODO) {
      const { de, ate } = ultimosDiasUtc(Number(valor));
      setFrom(de);
      setTo(ate);
    } else if (!from || !to) {
      // "Outro período" parte das datas que estavam valendo.
      const { de, ate } = ultimosDiasUtc(Number(ABERTURA));
      setFrom(from || de);
      setTo(to || ate);
    }
  };
  const comFiltro = agentId !== ALL_AGENTS || kind !== "all" || periodo !== ABERTURA;

  // A lista era fixa e quase toda de nomes que `llm_calls.purpose` não tem
  // (`sentiment_check`, `embed_chunk`...): escolher um desses devolvia zero. O escolhido entra
  // mesmo fora do período, senão o gatilho fica em branco e esconde o filtro ativo.
  const kindOptions = [...new Set(kind === "all" ? kinds : [...kinds, kind])]
    .map((value) => {
      const ponto = PONTO_POR_ID.get(value);
      return { value, label: ponto ? t(ponto.rotulo) : value };
    })
    .sort((a, b) => a.label.localeCompare(b.label, "pt"));

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstRunRef = useRef(true);

  useEffect(() => {
    if (firstRunRef.current) {
      firstRunRef.current = false;
      return;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const sp = new URLSearchParams(searchParams.toString());
      const setOrDelete = (k: string, v: string | null | undefined) => {
        if (v && v !== "all" && v !== "") sp.set(k, v);
        else sp.delete(k);
      };
      setOrDelete("agent_id", agentId);
      setOrDelete("invocation_kind", kind);
      setOrDelete("from", from);
      setOrDelete("to", to);
      const qs = sp.toString();
      router.replace(qs ? `?${qs}` : "?", { scroll: false });
    }, DEBOUNCE_MS);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId, kind, from, to]);

  return (
    <BarraDeFiltros
      aoLimpar={
        comFiltro
          ? () => {
              setAgentId(ALL_AGENTS);
              setKind("all");
              mudarPeriodo(ABERTURA);
            }
          : undefined
      }
    >
      <FiltroDeEscolha
        rotulo={t("Agente")}
        todos={t("Todos")}
        valor={agentId === ALL_AGENTS ? "" : agentId}
        aoMudar={(v) => setAgentId(v || ALL_AGENTS)}
        opcoes={agents.map((a) => ({ valor: a.id, rotulo: a.name }))}
      />
      <FiltroDeEscolha
        rotulo={t("Tipo de uso")}
        todos={t("Todos")}
        valor={kind === "all" ? "" : kind}
        aoMudar={(v) => setKind(v || "all")}
        opcoes={kindOptions.map((o) => ({ valor: o.value, rotulo: o.label }))}
      />
      <FiltroDePeriodo
        valor={periodo}
        aoMudar={mudarPeriodo}
        opcoes={ATALHOS_EM_DIAS.map((n) => ({
          valor: String(n),
          rotulo: `${t("Últimos")} ${n} ${t("dias")}`,
        }))}
        de={from}
        ate={to}
        aoMudarDatas={({ de, ate }) => {
          setFrom(de);
          setTo(ate);
        }}
      />
    </BarraDeFiltros>
  );
}
