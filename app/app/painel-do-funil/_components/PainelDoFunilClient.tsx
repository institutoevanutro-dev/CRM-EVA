"use client";

import { useEffect, useState, type ReactNode } from "react";

import {
  BarraDeFiltros,
  FiltroDeEscolha,
  FiltroDePeriodo,
  OUTRO_PERIODO,
} from "@/components/shell/BarraDeFiltros";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CarregandoEmBlocos } from "@/components/ui/carregando-em-blocos";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import {
  usePainelDoFunil,
  type FiltrosDoPainel,
  type PainelDoFunil,
} from "@/hooks/metrics/usePainelDoFunil";
import { periodoPadrao } from "@/lib/metrics/painel-do-funil";
import { formatCents } from "@/lib/money";

/** O atalho de período com que a rota abre: 30 dias terminando ontem. */
const DIAS_DE_ABERTURA = "30";
const FORA_DA_LISTA = "__fora_da_lista";

/** A frase de cada motivo de investimento indisponível (os códigos da rota). */
const MOTIVOS: Record<string, string> = {
  token_invalido: "A plataforma recusou o token de acesso.",
  permissao_insuficiente: "O token não tem permissão de leitura de anúncios (ads_read).",
  limite_de_chamadas: "A plataforma limitou as chamadas. Espere alguns minutos e atualize.",
  campo_invalido: "A plataforma recusou um campo da consulta. Avise quem mantém a instalação.",
  transitorio: "Não consegui falar com a plataforma agora.",
  cifra_indisponivel: "A chave de criptografia da instalação não está disponível.",
  conta_fora_do_alcance: "A conta padrão escolhida não está entre as contas que o token alcança.",
};

/** Um número, e embaixo dele o que ele conta. */
function Numero({
  id,
  titulo,
  valor,
  regua,
  extra,
}: {
  id: string;
  titulo: string;
  valor: ReactNode;
  regua: ReactNode;
  extra?: ReactNode;
}) {
  const t = useT();
  return (
    <Card data-numero={id}>
      <CardContent className="flex flex-col gap-1 p-3 sm:p-4">
        <span className="text-sm text-muted-foreground">{titulo}</span>
        {/* Onde o cartão é estreito (celular em 2 colunas; 4 colunas abaixo de 1280 px) o número
            desce para 20 px: em 28, "R$ 86.400,00" partia no meio. */}
        <span className="numero-destaque break-words max-sm:text-xl lg:max-xl:text-xl" data-valor>
          {valor}
        </span>
        {extra ? <span className="text-sm">{extra}</span> : null}
        {/* A explicação fica em sanfona: aberta, eram 12 parágrafos antes do gráfico no celular. */}
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">{t("Como é contado")}</summary>
          <p className="mt-1">{regua}</p>
        </details>
      </CardContent>
    </Card>
  );
}

export function PainelDoFunilClient({ podeConectar }: { podeConectar: boolean }) {
  const t = useT();
  const tag = useTagDeIdioma();
  const [rascunho, setRascunho] = useState<FiltrosDoPainel>({});
  const [filtros, setFiltros] = useState<FiltrosDoPainel>({});
  const [periodo, setPeriodo] = useState(DIAS_DE_ABERTURA);
  const consulta = usePainelDoFunil(filtros);
  const painel = consulta.data?.data;
  // Os filtros leem da ÚLTIMA resposta boa: uma leitura que volta 422 zera
  // `data` da chave nova, e sem isto a barra perdia funis, campos e o período.
  const [ultimoBom, setUltimoBom] = useState<PainelDoFunil>();
  if (painel && painel !== ultimoBom) setUltimoBom(painel);
  const base = painel ?? ultimoBom;

  const pct = (x: number | null) =>
    x === null
      ? "—"
      : new Intl.NumberFormat(tag, { style: "percent", maximumFractionDigits: 0 }).format(x);
  const dinheiro = (cents: number | string, moeda: string) => formatCents(Number(cents), moeda);
  const receita = (r: { moeda: string; cents: string }[]) =>
    r.length ? r.map((x) => dinheiro(x.cents, x.moeda)).join(" + ") : "—";

  const mudar = (parcial: FiltrosDoPainel) => setRascunho((r) => ({ ...r, ...parcial }));

  const caminhoDoAnuncio = podeConectar
    ? t("Confira em Configurações › Conexão do Meta Ads.")
    : t("Peça a quem administra a organização.");

  function estadoDoInvestimento(inv: PainelDoFunil["investimento"]): string {
    if (inv.estado === "nao_conectado") {
      return podeConectar
        ? t("Nenhuma conta de anúncios conectada. Conecte em Configurações › Conexão do Meta Ads.")
        : t(
            "Nenhuma conta de anúncios conectada. Peça a quem administra a organização para conectar.",
          );
    }
    if (inv.estado === "sem_conta")
      return `${t("A conexão do Meta não alcança nenhuma conta de anúncios.")} ${caminhoDoAnuncio}`;
    if (inv.estado === "indisponivel") {
      return `${t(MOTIVOS[inv.motivo] ?? "Não consegui ler o investimento agora.")} ${caminhoDoAnuncio}`;
    }
    return "";
  }

  const opcoes = base?.opcoes;
  const funilDoRascunho = rascunho.pipeline_id ?? base?.funil.id;
  const camposDoRecorte =
    rascunho.dimensao === "campo_contato"
      ? opcoes?.campos_contato
      : opcoes?.funis.find((f) => f.id === funilDoRascunho)?.campos_card;
  const faltaEscolha =
    ((rascunho.dimensao === "campo_contato" || rascunho.dimensao === "campo_card") &&
      !rascunho.campo) ||
    (rascunho.dimensao === "etiqueta" && !rascunho.prefixo?.trim());

  // O filtro aplica sozinho, como nas outras telas, depois de meio segundo
  // parado: cada leitura gasta 3 chamadas na plataforma de anúncios, e data ou
  // prefixo digitados chegam tecla a tecla.
  //
  // Recorte pela metade (falta o campo, ou o prefixo) adia só a SEPARAÇÃO.
  // Período e funil valem sempre: sem o botão "Aplicar", nada avisaria que a
  // barra diz um funil e os números ainda são de outro.
  useEffect(() => {
    const aplicar = faltaEscolha
      ? { ...rascunho, dimensao: undefined, campo: undefined, prefixo: undefined }
      : rascunho;
    const espera = setTimeout(() => setFiltros(aplicar), 500);
    return () => clearTimeout(espera);
  }, [rascunho, faltaEscolha]);

  const fuso = base?.periodo.fuso;
  const escolherPeriodo = (valor: string) => {
    setPeriodo(valor);
    if (valor === OUTRO_PERIODO || !fuso) return;
    // Sem datas é a consulta de abertura, que o cache já tem: não lê de novo.
    mudar(
      valor === DIAS_DE_ABERTURA
        ? { de: undefined, ate: undefined }
        : periodoPadrao(new Date(), fuso, Number(valor)),
    );
  };

  const barraDeFiltros = (
    <BarraDeFiltros>
      <FiltroDePeriodo
        valor={periodo}
        aoMudar={escolherPeriodo}
        disabled={!base}
        opcoes={[
          { valor: "7", rotulo: t("Últimos 7 dias") },
          { valor: "14", rotulo: t("Últimos 14 dias") },
          { valor: DIAS_DE_ABERTURA, rotulo: t("Últimos 30 dias") },
          { valor: "90", rotulo: t("Últimos 90 dias") },
        ]}
        de={rascunho.de ?? base?.periodo.de ?? ""}
        ate={rascunho.ate ?? base?.periodo.ate ?? ""}
        aoMudarDatas={mudar}
      />
      <FiltroDeEscolha
        rotulo={t("Funil")}
        valor={funilDoRascunho ?? ""}
        // Só o campo do NEGÓCIO é do funil; os da ficha do contato vêm do
        // funil padrão e continuam valendo quando o funil muda.
        aoMudar={(v) =>
          mudar(
            rascunho.dimensao === "campo_card"
              ? { pipeline_id: v, campo: undefined }
              : { pipeline_id: v },
          )
        }
        opcoes={(opcoes?.funis ?? []).map((f) => ({ valor: f.id, rotulo: f.nome }))}
      />
      <FiltroDeEscolha
        rotulo={t("Separar por")}
        valor={rascunho.dimensao ?? ""}
        // Campo e prefixo são da separação que saiu: esquecidos no rascunho,
        // mudariam a chave da leitura sem mudar os números.
        aoMudar={(v) => mudar({ dimensao: v || undefined, campo: undefined, prefixo: undefined })}
        todos={t("Não separar")}
        opcoes={[
          { valor: "campo_contato", rotulo: t("Campo da ficha do contato") },
          { valor: "campo_card", rotulo: t("Campo do negócio") },
          { valor: "etiqueta", rotulo: t("Etiqueta com prefixo") },
          { valor: "campanha", rotulo: t("Campanha de anúncio") },
        ]}
      />
      {rascunho.dimensao === "campo_contato" || rascunho.dimensao === "campo_card" ? (
        camposDoRecorte?.length ? (
          <FiltroDeEscolha
            rotulo={t("Campo")}
            valor={rascunho.campo ?? ""}
            aoMudar={(v) => mudar({ campo: v })}
            vazio={t("Escolha o campo")}
            opcoes={camposDoRecorte.map((c) => ({ valor: c.key, rotulo: c.label }))}
          />
        ) : (
          <span className="text-xs text-muted-foreground">
            {t("Nenhum campo de lista neste funil.")}
          </span>
        )
      ) : null}
      {rascunho.dimensao === "etiqueta" ? (
        <label className="flex items-center gap-2 text-xs font-medium">
          {t("Prefixo")}
          <Input
            className="h-11 w-40 md:text-xs lg:h-8"
            placeholder="criativo-"
            value={rascunho.prefixo ?? ""}
            onChange={(e) => mudar({ prefixo: e.target.value })}
          />
        </label>
      ) : null}
    </BarraDeFiltros>
  );

  if (consulta.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        {barraDeFiltros}
        <CarregandoEmBlocos rotulo={t("Carregando…")} />
      </div>
    );
  }
  if (consulta.isError || !painel) {
    return (
      <div className="flex flex-col gap-6">
        {barraDeFiltros}
        <p className="text-sm text-destructive" role="alert">
          {consulta.error instanceof Error && consulta.error.message
            ? t(consulta.error.message)
            : t("Erro ao carregar o painel.")}
        </p>
      </div>
    );
  }

  const n = painel.numeros;
  const inv = painel.investimento;
  const maxEtapa = Math.max(1, ...painel.por_etapa.map((e) => e.alcancaram));
  const rotuloEspecial = (chave: string) => {
    if (chave === FORA_DA_LISTA) return t("(fora da lista)");
    if (painel.dimensao?.tipo === "etiqueta") return t("(sem etiqueta com o prefixo)");
    if (painel.dimensao?.tipo === "campanha") return t("(sem campanha)");
    return t("(sem valor)");
  };
  const reguaDoRecorte: Record<string, string> = {
    campo_contato:
      "Pelo campo da ficha do contato do card. Agendamento herda o valor do card a que está ligado.",
    campo_card: "Pelo campo do card. Agendamento herda o valor do card a que está ligado.",
    etiqueta:
      "Pelas etiquetas do contato que começam com o prefixo. Um contato com duas dessas etiquetas conta nas duas.",
    campanha:
      "Pela campanha de anúncio atribuída ao contato, como na tela Meta Ads. Campanha sem gasto no período aparece pelo número.",
  };

  return (
    <div className="flex flex-col gap-6" data-testid="painel-do-funil">
      {barraDeFiltros}

      {painel.truncado ? (
        <p className="text-sm text-muted-foreground" data-testid="aviso-de-corte">
          {t(
            "O período tem dados demais para ler de uma vez: alguns números cobrem só parte dele. Diminua o período.",
          )}
        </p>
      ) : null}

      <section
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        aria-label={t("Números do período")}
      >
        <Numero
          id="investimento"
          titulo={t("Investimento")}
          valor={inv.estado === "ok" ? dinheiro(inv.cents, inv.moeda) : t("Não disponível")}
          extra={inv.estado === "ok" ? `${t("Conta")}: ${inv.conta}` : estadoDoInvestimento(inv)}
          regua={t(
            "Gasto da conta de anúncios inteira no período, não só deste funil. Lido da plataforma agora, com as datas no fuso da conta.",
          )}
        />
        <Numero
          id="leads"
          titulo={t("Contatos novos")}
          valor={n.leads}
          regua={t("Negócios criados neste funil no período.")}
        />
        <Numero
          id="interagiram"
          titulo={t("Interagiram")}
          valor={n.interagiram ?? "—"}
          extra={`${t("Taxa de interação")}: ${pct(n.taxa_interacao)}`}
          regua={
            n.aviso_interacao
              ? t(
                  "Nenhuma etapa deste funil está ligada ao passo Primeiro contato do agente. Ligue uma em Configurações › Etapas do funil.",
                )
              : `${t("Negócios criados no período que chegaram à etapa ligada ao passo Primeiro contato do assistente (IA), ou além.")} (${n.etapa_interacao})`
          }
        />
        <Numero
          id="ganhos"
          titulo={t("Ganhos")}
          valor={n.ganhos}
          extra={n.sem_valor ? `${n.sem_valor} ${t("sem valor")}` : undefined}
          regua={t(
            "Negócios deste funil ganhos com fechamento no período, inclusive os criados antes. Um negócio que foi de perdido direto para ganho fica com a data da perda.",
          )}
        />
        <Numero
          id="receita"
          titulo={t("Receita")}
          valor={receita(n.receita)}
          extra={n.sem_moeda ? `${n.sem_moeda} ${t("sem moeda")}` : undefined}
          regua={t("Soma do valor dos ganhos, por moeda.")}
        />
        <Numero
          id="ganhos_de_anuncio"
          titulo={t("Ganhos de anúncio")}
          valor={n.ganhos_de_anuncio ?? "—"}
          regua={t(
            "Ganhos cujo contato veio de uma campanha da conta conectada, com a mesma atribuição da tela Meta Ads.",
          )}
        />
        <Numero
          id="custo_por_venda"
          titulo={t("Custo por venda")}
          valor={
            n.custo_por_venda_cents !== null && inv.estado === "ok"
              ? dinheiro(n.custo_por_venda_cents, inv.moeda)
              : "—"
          }
          regua={t(
            "Investimento ÷ ganhos de anúncio. O gasto é da conta inteira: com mais de um funil, o custo de cada um sai maior do que é. O gasto usa as datas no fuso da conta; os ganhos, no da organização.",
          )}
        />
        <Numero
          id="roas"
          titulo={t("Retorno do anúncio (ROAS)")}
          valor={
            n.roas === null
              ? "—"
              : `${new Intl.NumberFormat(tag, { maximumFractionDigits: 2 }).format(n.roas)}×`
          }
          regua={t(
            "Receita dos ganhos de anúncio na moeda da conta ÷ investimento. O gasto é da conta inteira e usa as datas no fuso da conta; os ganhos, no da organização.",
          )}
        />
        <Numero
          id="agendamentos"
          titulo={t("Agendamentos")}
          valor={n.agendados}
          extra={n.cancelados ? `${n.cancelados} ${t("cancelados")}` : undefined}
          regua={t(
            "Compromissos com início no período ligados a um negócio deste funil. Não conta cancelados.",
          )}
        />
        <Numero
          id="realizados"
          titulo={t("Realizados")}
          valor={n.realizados}
          regua={t("Desses, os marcados como realizado.")}
        />
        <Numero
          id="faltas"
          titulo={t("Faltas")}
          valor={n.faltas}
          regua={t("Desses, os marcados como falta.")}
        />
        <Numero
          id="comparecimento"
          titulo={t("Comparecimento")}
          valor={pct(n.taxa_comparecimento)}
          extra={n.sem_baixa ? `${n.sem_baixa} ${t("sem desfecho marcado")}` : undefined}
          regua={t(
            "Realizados ÷ (realizados + faltas). Sem baixa: já terminaram e ninguém marcou se a pessoa veio.",
          )}
        />
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Até onde chegaram")}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {t(
              "Negócios criados no período que chegaram a cada etapa ou além, até agora. Um negócio que avançou e voltou continua contando onde chegou. Etapa arquivada não conta.",
            )}
          </p>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {painel.por_etapa.map((e) => (
            <div key={e.stage_id} className="flex items-center gap-3" data-etapa={e.nome}>
              <span className="line-clamp-2 w-40 shrink-0 break-words text-sm" title={e.nome}>
                {e.nome}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(e.alcancaram / maxEtapa) * 100}%` }}
                />
              </div>
              <span className="w-10 shrink-0 text-right text-sm tabular-nums">{e.alcancaram}</span>
            </div>
          ))}
          <p className="text-sm text-muted-foreground">
            {t("Perdidos")}: <span className="tabular-nums">{n.perdidos}</span>
          </p>
        </CardContent>
      </Card>

      {painel.dimensao ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Resultado separado")}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {t(reguaDoRecorte[painel.dimensao.tipo] ?? "")}
            </p>
          </CardHeader>
          <CardContent className="p-0">
            {painel.dimensao.estado ? (
              <p className="p-4 text-sm">{estadoDoInvestimento(inv)}</p>
            ) : (
              <Table data-testid="tabela-do-recorte">
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Valor")}</TableHead>
                    <TableHead className="text-right">{t("Contatos novos")}</TableHead>
                    <TableHead className="text-right">{t("Interagiram")}</TableHead>
                    <TableHead className="text-right">{t("Ganhos")}</TableHead>
                    <TableHead className="text-right">{t("Receita")}</TableHead>
                    <TableHead className="text-right">{t("Agendamentos")}</TableHead>
                    <TableHead className="text-right">{t("Realizados")}</TableHead>
                    {painel.dimensao.tipo === "campanha" ? (
                      <TableHead className="text-right">{t("Investimento")}</TableHead>
                    ) : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {painel.dimensao.linhas.map((l) => (
                    <TableRow key={l.chave} data-valor={l.chave}>
                      <TableCell className="font-medium">
                        {l.rotulo ?? rotuloEspecial(l.chave)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{l.leads}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {l.interagiram ?? "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{l.ganhos}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {receita(l.receita)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{l.agendados}</TableCell>
                      <TableCell className="text-right tabular-nums">{l.realizados}</TableCell>
                      {painel.dimensao?.tipo === "campanha" ? (
                        <TableCell className="text-right tabular-nums">
                          {l.investimento_cents === null ||
                          l.investimento_cents === undefined ||
                          inv.estado !== "ok"
                            ? "—"
                            : dinheiro(l.investimento_cents, inv.moeda)}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
