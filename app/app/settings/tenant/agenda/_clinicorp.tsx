"use client";
/**
 * AGENDA DA CLINICORP — a ocupação de uma agenda de fora entrando na Agenda.
 *
 * Quem marca na Clinicorp precisa que a IA e a tela do CRM saibam o que já está
 * tomado. Dois caminhos, conforme o plano da clínica na Clinicorp:
 *
 * - WEBHOOK (migration 0434), para todos: o gestor gera aqui um endereço e o
 *   cadastra na "Gestão de Webhook" de lá. Por enquanto o CRM só MEDE o formato
 *   do que chega (nomes de campo e tipos, nunca valor), e a tela mostra o que
 *   foi medido; o parser que desconta a ocupação vem depois, contra esse formato.
 *   O endereço leva um token que só aparece UMA vez, ao ser gerado.
 * - API (migration 0433), só com o módulo API Externa da Clinicorp: o gestor
 *   cola a credencial, o CRM copia a ocupação a cada 10 minutos ou no "Copiar
 *   agora", e cada profissional de lá é ligado a uma pessoa da Agenda.
 *
 * Nenhum segredo volta do servidor: o token da API só entra (o campo fica vazio
 * e diz que há um guardado), e do webhook a rota devolve só se há endereço.
 * Rotas: `/api/v1/agenda/clinicorp`, `/copiar` e `/webhook`, manager+.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/i18n/useT";
import { ExportacaoIlegivel, lerExportacaoDaClinicorp, type ExportacaoLida } from "@/lib/agenda/clinicorp/exportacao";
import { apiClient } from "@/lib/api/client";
import { copyToClipboard } from "@/lib/clipboard";

type FormatoRecebido = {
  id: string;
  metodo: string;
  tipo_de_conteudo: string | null;
  cabecalhos: string[];
  linhas: string[];
  vezes: number;
  ultima_vez: string;
};

type Importacao = { futuros: number; em: string | null };

type Webhook = { ativo: boolean; ultima_batida: string | null; formatos: FormatoRecebido[] };

type Situacao =
  | { configurada: false }
  | {
      configurada: true;
      credencial: boolean;
      usuario_api: string | null;
      assinante: string | null;
      ultima_copia: string | null;
      erro: string | null;
      ocupacoes_futuras: number;
      /** O fuso da organização: o próximo horário sai no relógio da clínica. */
      fuso: string;
      webhook: Webhook;
      importacao: Importacao;
      profissionais: Array<{
        professional_id: string;
        nome: string | null;
        user_id: string | null;
        /** 0448: a unidade desta agenda; null = vale para as outras. */
        unit_id: string | null;
        proximo: string | null;
      }>;
      unidades: Array<{ id: string; nome: string; ativa: boolean }>;
    };

const CHAVE = ["agenda", "clinicorp"];

type Pessoas = Array<{ id: string; nome: string }>;

export function AgendaDaClinicorp({ pessoas }: { pessoas: Pessoas }) {
  const t = useT();
  // O endereço recém-gerado mora AQUI, acima da `key`: a releitura que vem depois
  // de gerar recria o formulário, e o endereço (que não volta do servidor) sumiria.
  const [endereco, setEndereco] = React.useState<string | null>(null);
  const query = useQuery({
    queryKey: CHAVE,
    queryFn: async () => (await apiClient.get<{ data: Situacao }>("/api/v1/agenda/clinicorp")).data,
  });
  if (query.isLoading) return <p>{t("Carregando…")}</p>;
  if (query.isError || !query.data) {
    return (
      <Button variant="outline" onClick={() => void query.refetch()}>
        {t("Tentar novamente")}
      </Button>
    );
  }
  // A `key` recria o formulário a cada leitura nova: o estado nasce do servidor,
  // sem efeito copiando dado para estado.
  return (
    <>
      <Conteudo
        key={query.dataUpdatedAt}
        situacao={query.data}
        pessoas={pessoas}
        endereco={endereco}
        setEndereco={setEndereco}
      />
      {/* Fora da `key`: o arquivo lido e a ligação escolhida não podem sumir numa releitura. */}
      {query.data.configurada ? <ImportarDaClinicorp pessoas={pessoas} importacao={query.data.importacao} /> : null}
      {/* Também fora da `key`: salvar "Quem é quem" relê a seção, e a releitura não
          pode apagar a clínica, a categoria e o "ligar" que a pessoa acabou de escolher. */}
      {query.data.configurada && query.data.credencial ? <MarcarNaClinicorp /> : null}
    </>
  );
}

/**
 * IMPORTAR O QUE JÁ ESTÁ MARCADO (migration 0435). O relatório exportado da
 * Clinicorp é lido AQUI, no navegador, e nunca é enviado: ao servidor vão só dia,
 * início, fim e a pessoa que o gestor ligou a cada nome de profissional. Nome sem
 * pessoa fica de fora, e a tela diz quantos horários ficaram.
 */
function ImportarDaClinicorp({ pessoas, importacao }: { pessoas: Pessoas; importacao: Importacao }) {
  const t = useT();
  const qc = useQueryClient();
  const [lida, setLida] = React.useState<ExportacaoLida | null>(null);
  const [ligacao, setLigacao] = React.useState<Record<string, string>>({});
  const [campo, setCampo] = React.useState(0);

  const nomes = lida ? [...new Set(lida.horarios.map((h) => h.profissional))].sort() : [];
  const ligados = lida ? lida.horarios.filter((h) => ligacao[h.profissional]) : [];
  const deFora = (lida?.horarios.length ?? 0) - ligados.length;

  const ler = async (arquivo: File | undefined) => {
    setLida(null);
    setLigacao({});
    if (!arquivo) return;
    try {
      setLida(lerExportacaoDaClinicorp(new Uint8Array(await arquivo.arrayBuffer())));
    } catch (erro) {
      toast.error(
        erro instanceof ExportacaoIlegivel
          ? t("Este arquivo não tem as colunas Data, Horário e Profissional. Exporte de novo em Relatórios › Agendamentos › Geral.")
          : t("Não consegui ler este arquivo. Ele precisa ser o .xlsx exportado da Clinicorp."),
      );
    }
  };

  const importar = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post<{ data: { gravados: number; passados: number } }>("/api/v1/agenda/clinicorp/importar", {
          horarios: ligados.map((h) => ({ dia: h.dia, de: h.de, ate: h.ate, user_id: ligacao[h.profissional] })),
        })
      ).data,
    onSuccess: (r) => {
      toast.success(`${r.gravados} ${t("horário(s) importado(s).")}`);
      setLida(null);
      setLigacao({});
      setCampo((n) => n + 1);
      void qc.invalidateQueries({ queryKey: ["agenda"] });
    },
    onError: showApiError,
  });

  return (
    <section className="mt-4 space-y-3 rounded-xl border p-4" data-testid="importar-da-clinicorp">
      <h3 className="text-sm font-semibold">{t("Importar o que já está marcado")}</h3>
      <p className="text-sm text-text-muted">
        {t(
          "O webhook traz só o que muda daqui em diante. Para o que já está na agenda: na Clinicorp, abra Relatórios › Agendamentos › Geral, ponha De = hoje e Até = daqui a 90 dias, clique em Listar e depois em Exportar. Escolha o arquivo aqui: ele é lido neste navegador e não é enviado. Ao CRM vão só dia, horário e quem atende.",
        )}
      </p>
      {importacao.em ? (
        <p className="text-sm" role="status" data-testid="situacao-da-importacao">
          {`${t("Última importação")}: ${new Date(importacao.em).toLocaleString()} · ${importacao.futuros} ${t("horário(s) daqui para a frente")}`}
        </p>
      ) : null}
      <label className="block">
        <span className="block text-sm">{t("Arquivo exportado da Clinicorp (.xlsx)")}</span>
        <input
          key={campo}
          type="file"
          accept=".xlsx"
          aria-label={t("Arquivo exportado da Clinicorp (.xlsx)")}
          className="mt-1 text-sm"
          onChange={(e) => void ler(e.target.files?.[0])}
        />
      </label>

      {lida ? (
        <div className="space-y-2" data-testid="leitura-da-importacao">
          <p className="text-sm" role="status">
            {`${lida.horarios.length} ${t("horário(s) no arquivo")}`}
            {lida.semOcupar ? ` · ${lida.semOcupar} ${t("falta(s) ou desmarcado(s), que não ocupam")}` : ""}
            {lida.ilegiveis ? ` · ${lida.ilegiveis} ${t("linha(s) que não deu para ler")}` : ""}
          </p>
          <p className="text-sm text-text-muted">
            {t("Diga quem é cada profissional na Agenda. Sem pessoa ligada, os horários dele ficam de fora.")}
          </p>
          <ul className="space-y-1">
            {nomes.map((nome) => (
              <li key={nome} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-48">{nome}</span>
                <select
                  aria-label={`${t("Pessoa da Agenda para")} ${nome}`}
                  className="rounded-md border p-2"
                  value={ligacao[nome] ?? ""}
                  onChange={(e) => setLigacao((m) => ({ ...m, [nome]: e.target.value }))}
                >
                  <option value="">{t("Ninguém")}</option>
                  {pessoas.map((pessoa) => (
                    <option key={pessoa.id} value={pessoa.id}>
                      {pessoa.nome}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
          {deFora > 0 ? (
            <p className="text-sm text-warning-fg" data-testid="de-fora-da-importacao">
              {`${deFora} ${t("horário(s) ficam de fora, sem pessoa ligada.")}`}
            </p>
          ) : null}
          <Button className="min-h-11" disabled={ligados.length === 0 || importar.isPending} onClick={() => importar.mutate()}>
            {importar.isPending ? t("Importando…") : `${t("Importar")} ${ligados.length} ${t("horário(s)")}`}
          </Button>
          <p className="text-xs text-text-muted">
            {t("A importação substitui a anterior. Um horário importado que depois for desmarcado segue ocupado até a próxima importação.")}
          </p>
        </div>
      ) : null}
    </section>
  );
}

function Conteudo({
  situacao,
  pessoas,
  endereco,
  setEndereco,
}: {
  situacao: Situacao;
  pessoas: Pessoas;
  endereco: string | null;
  setEndereco: (e: string | null) => void;
}) {
  const t = useT();
  const qc = useQueryClient();
  const configurada = situacao.configurada;
  const credencial = situacao.configurada && situacao.credencial;
  const [usuario, setUsuario] = React.useState(situacao.configurada ? (situacao.usuario_api ?? "") : "");
  const [token, setToken] = React.useState("");
  const [assinante, setAssinante] = React.useState(situacao.configurada ? (situacao.assinante ?? "") : "");
  const [mapa, setMapa] = React.useState<Record<string, string>>(
    situacao.configurada ? Object.fromEntries(situacao.profissionais.map((p) => [p.professional_id, p.user_id ?? ""])) : {},
  );
  // 0452: o nome que a grade da Agenda mostra no bloco de cada agenda de lá.
  const [nomeDe, setNomeDe] = React.useState<Record<string, string>>(
    situacao.configurada ? Object.fromEntries(situacao.profissionais.map((p) => [p.professional_id, p.nome ?? ""])) : {},
  );
  const [unidadeDe, setUnidadeDe] = React.useState<Record<string, string>>(
    situacao.configurada ? Object.fromEntries(situacao.profissionais.map((p) => [p.professional_id, p.unit_id ?? ""])) : {},
  );
  // Com uma unidade já há o que escolher: a mesma pessoa com duas agendas resolve
  // pondo uma na unidade e a outra em "Qualquer unidade". Sem unidade nenhuma, não.
  const unidadesAtivas = situacao.configurada ? situacao.unidades.filter((u) => u.ativa) : [];
  const variasUnidades = unidadesAtivas.length > 0;

  // A Agenda também muda: a ocupação copiada tira horário da consulta.
  const recarregar = () => void qc.invalidateQueries({ queryKey: ["agenda"] });

  const copiar = useMutation({
    mutationFn: async () =>
      (await apiClient.post<{ data: { itens: number; gravados: number } }>("/api/v1/agenda/clinicorp/copiar", {})).data,
    onSuccess: (r) => {
      toast.success(`${t("Agenda da Clinicorp copiada")}: ${r.itens} ${t("horário(s) lido(s)")}.`);
      recarregar();
    },
    onError: (err) => {
      showApiError(err);
      recarregar();
    },
  });

  const salvar = useMutation({
    mutationFn: () =>
      apiClient.put("/api/v1/agenda/clinicorp", {
        usuario_api: usuario,
        ...(token.trim() ? { token_api: token } : {}),
        assinante: assinante.trim() || null,
      }),
    onSuccess: () => {
      setToken("");
      toast.success(t("Credencial da Clinicorp salva."));
      // Credencial nova já copia: quem salva quer ver se funcionou.
      copiar.mutate();
    },
    onError: showApiError,
  });

  const gerar = useMutation({
    mutationFn: async () =>
      (await apiClient.post<{ data: { caminho: string } }>("/api/v1/agenda/clinicorp/webhook", {})).data,
    onSuccess: (r) => {
      setEndereco(`${window.location.origin}${r.caminho}`);
      recarregar();
    },
    onError: showApiError,
  });

  const mapear = useMutation({
    mutationFn: () =>
      apiClient.patch("/api/v1/agenda/clinicorp", {
        profissionais: Object.entries(mapa).map(([professional_id, user_id]) => ({
          professional_id,
          user_id: user_id || null,
          nome: nomeDe[professional_id]?.trim() || null,
          ...(variasUnidades ? { unit_id: unidadeDe[professional_id] || null } : {}),
        })),
      }),
    onSuccess: () => {
      toast.success(t("Profissionais ligados."));
      recarregar();
    },
    onError: showApiError,
  });

  const desligar = useMutation({
    mutationFn: () => apiClient.delete("/api/v1/agenda/clinicorp", {}),
    onSuccess: () => {
      setUsuario("");
      setAssinante("");
      setMapa({});
      setEndereco(null);
      recarregar();
    },
    onError: showApiError,
  });

  const webhook = situacao.configurada ? situacao.webhook : null;

  return (
    <section className="space-y-4 rounded-xl border p-4" data-testid="agenda-da-clinicorp">
      <div>
        <h2 className="font-semibold">{t("Agenda da Clinicorp")}</h2>
        <p className="text-sm text-text-muted">
          {t(
            "Se as consultas são marcadas na Clinicorp, o CRM recebe de lá o que já está ocupado, e a Agenda e a IA deixam de oferecer esses horários. Só vêm início, fim e profissional: nada do paciente. Os horários de atendimento continuam sendo os da jornada e dos dias fora da rotina daqui.",
          )}
        </p>
      </div>

      <div className="space-y-2" data-testid="webhook-da-clinicorp">
        <h3 className="text-sm font-semibold">{t("Pelo webhook (qualquer plano da Clinicorp)")}</h3>
        <p className="text-sm text-text-muted">
          {t(
            "Gere o endereço e cadastre-o na Clinicorp, em Gerenciar Assinatura › Acesso Externo e integrações › Gestão de Webhook, com os eventos de agendamento.",
          )}
        </p>
        {endereco ? (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label={t("Endereço do webhook")}
                data-testid="endereco-do-webhook"
                className="min-w-0 flex-1 rounded-md border p-2 font-mono text-xs"
                readOnly
                value={endereco}
                onFocus={(e) => e.currentTarget.select()}
              />
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() =>
                  void copyToClipboard(endereco).then((copiou) =>
                    copiou
                      ? toast.success(t("Endereço copiado."))
                      : toast.error(t("Não consegui copiar. Selecione o endereço e copie à mão.")),
                  )
                }
              >
                {t("Copiar")}
              </Button>
            </div>
            <p className="text-xs text-text-muted">
              {t("Guarde agora: por segurança, este endereço só aparece esta vez.")}
            </p>
          </div>
        ) : webhook?.ativo ? (
          <p className="text-sm">
            {t("Endereço já gerado. Ele só aparece uma vez; para ver de novo, gere outro (o anterior para de funcionar).")}
          </p>
        ) : null}

        <Button
          type="button"
          variant={webhook?.ativo || endereco ? "outline" : "default"}
          className="min-h-11"
          disabled={gerar.isPending}
          onClick={() => {
            if (
              !(webhook?.ativo || endereco) ||
              window.confirm(t("Gerar outro endereço? O atual para de funcionar e precisa ser trocado na Clinicorp."))
            ) {
              gerar.mutate();
            }
          }}
        >
          {gerar.isPending
            ? t("Gerando…")
            : webhook?.ativo || endereco
              ? t("Gerar novo endereço")
              : t("Gerar endereço do webhook")}
        </Button>

        {webhook?.ativo ? (
          <p className="text-sm" role="status" data-testid="batida-do-webhook">
            {webhook.ultima_batida
              ? `${t("Última batida recebida")}: ${new Date(webhook.ultima_batida).toLocaleString()} · ${situacao.configurada ? situacao.ocupacoes_futuras : 0} ${t("horário(s) ocupado(s) daqui para a frente")}`
              : t("Nenhuma batida recebida ainda.")}
          </p>
        ) : null}

        {webhook && webhook.formatos.length > 0 ? (
          <details className="text-sm" data-testid="formatos-do-webhook">
            <summary className="cursor-pointer">
              {t("Formatos recebidos")} ({webhook.formatos.length})
            </summary>
            <div className="mt-2 space-y-3">
              {webhook.formatos.map((f) => (
                <div key={f.id} className="space-y-1">
                  <p className="text-xs text-text-muted">
                    {f.metodo} · {f.tipo_de_conteudo ?? "—"} · {f.vezes}× · {new Date(f.ultima_vez).toLocaleString()}
                  </p>
                  <pre className="overflow-x-auto rounded-md border p-2 text-xs">
                    {[`${t("cabeçalhos")}: ${f.cabecalhos.join(", ")}`, ...f.linhas].join("\n")}
                  </pre>
                </div>
              ))}
            </div>
          </details>
        ) : null}
      </div>

      <div className="space-y-2" data-testid="api-da-clinicorp">
        <h3 className="text-sm font-semibold">{t("Pela API (só com o módulo API Externa da Clinicorp)")}</h3>
        <p className="text-sm text-text-muted">
          {t(
            "O Usuário API e o Token API só existem para quem contratou o módulo API Externa. Com eles, o CRM copia a ocupação a cada 10 minutos. Sem o módulo, use o webhook acima.",
          )}
        </p>

        {situacao.configurada && situacao.credencial ? (
          <div className="space-y-1 text-sm" data-testid="situacao-da-clinicorp" role="status">
            <p>
              {situacao.ultima_copia
                ? `${t("Última cópia")}: ${new Date(situacao.ultima_copia).toLocaleString()} · ${situacao.ocupacoes_futuras} ${t("horário(s) ocupado(s) daqui para a frente")}`
                : t("Ainda não copiada.")}
            </p>
            {situacao.erro ? <p className="rounded-md bg-warning-bg p-2 text-warning-fg">{t(situacao.erro)}</p> : null}
          </div>
        ) : null}

        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            salvar.mutate();
          }}
        >
          <label className="block">
            <span className="block text-sm">{t("Usuário API")}</span>
            <input
              aria-label={t("Usuário API")}
              className="mt-1 rounded-md border p-2"
              autoComplete="off"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="block text-sm">{t("Token API")}</span>
            <input
              aria-label={t("Token API")}
              className="mt-1 rounded-md border p-2"
              type="password"
              autoComplete="new-password"
              placeholder={credencial ? t("Guardado. Digite só para trocar.") : ""}
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="block text-sm">{t("ID do assinante (só conta de grupo)")}</span>
            <input
              aria-label={t("ID do assinante (só conta de grupo)")}
              className="mt-1 rounded-md border p-2"
              autoComplete="off"
              value={assinante}
              onChange={(e) => setAssinante(e.target.value)}
            />
          </label>
          <Button
            type="submit"
            className="min-h-11"
            disabled={!usuario.trim() || (!credencial && !token.trim()) || salvar.isPending}
          >
            {salvar.isPending ? t("Salvando…") : t("Salvar e copiar")}
          </Button>
          {credencial ? (
            <Button type="button" variant="outline" className="min-h-11" disabled={copiar.isPending} onClick={() => copiar.mutate()}>
              {copiar.isPending ? t("Copiando…") : t("Copiar agora")}
            </Button>
          ) : null}
        </form>
        <p className="text-xs text-text-muted">
          {t("Onde achar: na Clinicorp, Gerenciar Assinatura › Acesso Externo e Integrações › Integrações.")}
        </p>
      </div>

      {situacao.configurada && situacao.profissionais.length > 0 ? (
        <div className="space-y-2" data-testid="profissionais-da-clinicorp">
          <h3 className="text-sm font-semibold">{t("Quem é quem")}</h3>
          <p className="text-sm text-text-muted">
            {t(
              "Ligue cada profissional da Clinicorp à pessoa da Agenda. Sem pessoa ligada, a ocupação dele não tira horário de ninguém. Pelo webhook o nome não vem: ache o profissional na Clinicorp pelo próximo horário dele e dê a ele o nome que a Agenda mostra em cada horário de lá.",
            )}
          </p>
          {variasUnidades ? (
            <p className="text-sm text-text-muted">
              {t(
                "Se a pessoa tem uma agenda por unidade na Clinicorp, escolha a unidade de cada uma: é nela que entra a consulta marcada no CRM naquela unidade.",
              )}
            </p>
          ) : null}
          <ul className="space-y-1">
            {situacao.profissionais.map((p) => (
              <li key={p.professional_id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-48">
                  {p.nome ?? `${t("Profissional")} ${p.professional_id}`}
                  {p.proximo ? (
                    <span className="block text-xs text-text-muted">
                      {`${t("Próximo horário")}: ${new Date(p.proximo).toLocaleString(undefined, { timeZone: situacao.fuso })}`}
                    </span>
                  ) : null}
                </span>
                <input
                  aria-label={`${t("Nome na Agenda para")} ${p.nome ?? p.professional_id}`}
                  className="rounded-md border p-2"
                  maxLength={200}
                  placeholder={t("Nome na Agenda (ex.: Dra. Ana · Centro)")}
                  value={nomeDe[p.professional_id] ?? ""}
                  onChange={(e) => setNomeDe((m) => ({ ...m, [p.professional_id]: e.target.value }))}
                />
                <select
                  aria-label={`${t("Pessoa da Agenda para")} ${p.nome ?? p.professional_id}`}
                  className="rounded-md border p-2"
                  value={mapa[p.professional_id] ?? ""}
                  onChange={(e) => setMapa((m) => ({ ...m, [p.professional_id]: e.target.value }))}
                >
                  <option value="">{t("Ninguém")}</option>
                  {pessoas.map((pessoa) => (
                    <option key={pessoa.id} value={pessoa.id}>
                      {pessoa.nome}
                    </option>
                  ))}
                </select>
                {variasUnidades ? (
                  <select
                    aria-label={`${t("Unidade da agenda")} ${p.nome ?? p.professional_id}`}
                    className="rounded-md border p-2"
                    value={unidadeDe[p.professional_id] ?? ""}
                    onChange={(e) => setUnidadeDe((m) => ({ ...m, [p.professional_id]: e.target.value }))}
                  >
                    <option value="">{t("Qualquer unidade")}</option>
                    {situacao.unidades
                      .filter((u) => u.ativa || u.id === unidadeDe[p.professional_id])
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.ativa ? u.nome : `${u.nome} ${t("(desativada)")}`}
                        </option>
                      ))}
                  </select>
                ) : null}
              </li>
            ))}
          </ul>
          <Button className="min-h-11" disabled={mapear.isPending} onClick={() => mapear.mutate()}>
            {mapear.isPending ? t("Salvando…") : t("Salvar quem é quem")}
          </Button>
        </div>
      ) : null}

      {configurada ? (
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          disabled={desligar.isPending}
          onClick={() => {
            if (
              window.confirm(
                t("Desligar a Clinicorp? A ocupação copiada sai da Agenda, a credencial é apagada e o endereço do webhook para de funcionar."),
              )
            ) {
              desligar.mutate();
            }
          }}
        >
          {t("Desligar")}
        </Button>
      ) : null}
    </section>
  );
}

type Opcao = { id: string; nome: string };
type Marcacao =
  | { disponivel: false }
  | {
      disponivel: true;
      ligada: boolean;
      desde: string | null;
      clinicas: Opcao[];
      categorias: Opcao[];
      erro_opcoes: string | null;
      unidades: Array<{ id: string; nome: string; clinica_id: string | null }>;
      tipos: Array<{ id: string; nome: string; categoria_id: string | null }>;
    };

const CHAVE_DA_MARCACAO = ["agenda", "clinicorp", "marcacao"];

/**
 * MARCAR TAMBÉM NA CLINICORP (migration 0446). Ligado, o agendamento que a IA ou a
 * equipe marca no CRM é criado na Clinicorp (e desmarcado lá quando desmarca aqui),
 * pelo worker do `event_log`. A clínica de cada unidade e a categoria de cada tipo
 * se escolhem aqui; o profissional é o "Quem é quem" acima. As opções vêm da
 * Clinicorp na hora: só id e nome.
 */
function MarcarNaClinicorp() {
  const t = useT();
  const query = useQuery({
    queryKey: CHAVE_DA_MARCACAO,
    queryFn: async () => (await apiClient.get<{ data: Marcacao }>("/api/v1/agenda/clinicorp/marcacao")).data,
  });
  if (query.isLoading) return <p>{t("Carregando…")}</p>;
  if (query.isError || !query.data) {
    return (
      <Button variant="outline" onClick={() => void query.refetch()}>
        {t("Tentar novamente")}
      </Button>
    );
  }
  if (!query.data.disponivel) return null;
  // Sem `key` de releitura: o formulário nasce da primeira leitura e não se recria a
  // cada `invalidateQueries(["agenda"])`, que apagaria a escolha em andamento.
  return <FormularioDaMarcacao marcacao={query.data} />;
}

function FormularioDaMarcacao({ marcacao }: { marcacao: Extract<Marcacao, { disponivel: true }> }) {
  const t = useT();
  const qc = useQueryClient();
  const [ligada, setLigada] = React.useState(marcacao.ligada);
  const [clinicaDe, setClinicaDe] = React.useState<Record<string, string>>(
    Object.fromEntries(marcacao.unidades.map((u) => [u.id, u.clinica_id ?? ""])),
  );
  const [categoriaDe, setCategoriaDe] = React.useState<Record<string, string>>(
    Object.fromEntries(marcacao.tipos.map((x) => [x.id, x.categoria_id ?? ""])),
  );
  // Uma clínica só na Clinicorp: a escolha por unidade não precisa aparecer.
  const umaClinica = marcacao.clinicas.length === 1;

  const salvar = useMutation({
    mutationFn: () =>
      apiClient.put("/api/v1/agenda/clinicorp/marcacao", {
        ligada,
        // Uma clínica só na Clinicorp: toda unidade cai nela.
        unidades: marcacao.unidades.map((u) => ({
          unit_id: u.id,
          clinica_id: umaClinica ? marcacao.clinicas[0]!.id : clinicaDe[u.id] || null,
        })),
        tipos: marcacao.tipos.map((x) => ({ event_type_id: x.id, categoria_id: categoriaDe[x.id] || null })),
      }),
    onSuccess: () => {
      toast.success(ligada ? t("Marcação na Clinicorp ligada.") : t("Marcação na Clinicorp salva."));
      void qc.invalidateQueries({ queryKey: CHAVE_DA_MARCACAO });
    },
    onError: showApiError,
  });

  return (
    <section className="mt-4 space-y-3 rounded-xl border p-4" data-testid="marcar-na-clinicorp">
      <h3 className="font-semibold">{t("Marcar também na Clinicorp")}</h3>
      <p className="text-sm text-text-muted">
        {t(
          "Ligado, a consulta que a IA ou a equipe marcar no CRM é criada na Clinicorp, com nome e telefone do paciente, e desmarcada lá quando for desmarcada aqui. Vale para o que for marcado depois de ligar. Se a Clinicorp recusar, a consulta fica no CRM e aparece um aviso na Central para lançar à mão.",
        )}
      </p>
      {marcacao.erro_opcoes ? (
        <p className="rounded-md bg-warning-bg p-2 text-sm text-warning-fg">{t(marcacao.erro_opcoes)}</p>
      ) : null}

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-5"
          checked={ligada}
          onChange={(e) => setLigada(e.target.checked)}
        />
        {t("Marcar também na Clinicorp")}
      </label>

      {marcacao.unidades.length > 0 && !umaClinica ? (
        <div className="space-y-1">
          <p className="text-sm font-medium">{t("Clínica da Clinicorp de cada unidade")}</p>
          <ul className="space-y-1">
            {marcacao.unidades.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-48">{u.nome}</span>
                <select
                  aria-label={`${t("Clínica da Clinicorp para")} ${u.nome}`}
                  className="rounded-md border p-2"
                  value={clinicaDe[u.id] ?? ""}
                  onChange={(e) => setClinicaDe((m) => ({ ...m, [u.id]: e.target.value }))}
                >
                  <option value="">{t("Nenhuma")}</option>
                  {marcacao.clinicas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {marcacao.tipos.length > 0 ? (
        <div className="space-y-1">
          <p className="text-sm font-medium">{t("Categoria da Clinicorp de cada tipo")}</p>
          <ul className="space-y-1">
            {marcacao.tipos.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-48">{x.nome}</span>
                <select
                  aria-label={`${t("Categoria da Clinicorp para")} ${x.nome}`}
                  className="rounded-md border p-2"
                  value={categoriaDe[x.id] ?? ""}
                  onChange={(e) => setCategoriaDe((m) => ({ ...m, [x.id]: e.target.value }))}
                >
                  <option value="">{t("Sem categoria")}</option>
                  {marcacao.categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Button
        className="min-h-11"
        disabled={salvar.isPending}
        onClick={() => salvar.mutate()}
      >
        {salvar.isPending ? t("Salvando…") : t("Salvar marcação na Clinicorp")}
      </Button>
    </section>
  );
}
