"use client";
import { AgendasConectadas } from "@/components/agenda/AgendasConectadas";
import { PrazosDePresenca } from "@/components/agenda/PrazosDePresenca";
import { ClientePelaAgenda } from "@/components/agenda/ClientePelaAgenda";
import { PacientePeloCadastro } from "@/components/agenda/PacientePeloCadastro";
import { DiasBloqueados } from "@/components/agenda/DiasBloqueados";

import { useT } from "@/hooks/i18n/useT";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { LOCAIS_DE_ATENDIMENTO } from "@/lib/agenda/locais";
import { montarLembrete, VARIAVEIS_DO_LEMBRETE, variaveisDesconhecidas } from "@/lib/agenda/texto-do-lembrete";
import {
  lerPassosFixos,
  MAXIMO_DE_DIAS_ANTES,
  MAXIMO_DE_PASSOS_FIXOS,
  type PassoDoLembreteFixo,
} from "@/lib/agenda/lembrete-horario-fixo";
import { useIdioma } from "@/lib/i18n/IdiomaProvider";
import { apiClient } from "@/lib/api/client";

export interface TipoRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string;
  duration_minutes: number;
  catalog_product_id: string | null;
  required_room_kind: "consultation" | "application" | null;
  concurrency_key: string | null;
  location_kind: string;
  location_details: string | null;
  default_owner_user_id: string | null;
  requires_confirmation: boolean;
  requires_patient: boolean;
  is_active: boolean;
  reminder_enabled: boolean;
  reminder_minutes_before: number;
  reminder_extra_offsets_minutes: number[] | null;
  reminder_body: string | null;
  /** "Pedir confirmação no lembrete" (0441). */
  reminder_asks_confirmation: boolean;
  /** Avisos em dia e hora fixos (0443), crus do banco; lidos por `lerPassosFixos`. */
  reminder_fixed_steps?: unknown;
}

/**
 * As dez do CHECK da tabela, com o nome que o dono do negócio usa.
 *
 * ⚠️ O VALOR é o do banco e o RÓTULO é da tela — e os dois não se misturam. A
 * tabela guarda `reuniao` sem acento porque é chave; quem lê vê "Reunião". Se o
 * rótulo virasse valor, o CHECK recusaria e a recusa apareceria como erro
 * interno para quem está usando.
 */
const CATEGORIAS: Array<{ valor: string; rotulo: string }> = [
  { valor: "consulta", rotulo: "Consulta" },
  { valor: "procedimento", rotulo: "Procedimento" },
  { valor: "retorno", rotulo: "Retorno" },
  { valor: "visita", rotulo: "Visita" },
  { valor: "vistoria", rotulo: "Vistoria" },
  { valor: "reuniao", rotulo: "Reunião" },
  { valor: "call", rotulo: "Call" },
  { valor: "orcamento", rotulo: "Orçamento" },
  { valor: "demonstracao", rotulo: "Demonstração" },
  { valor: "outro", rotulo: "Outro" },
];

// Fonte única: a tela que MARCA precisa do mesmo vocabulário, e copiá-lo para lá
// faria uma das duas mostrar o código cru no dia em que um valor entrasse no
// CHECK do banco. Ver o cabeçalho de `lib/agenda/locais.ts`.
const LOCAIS = LOCAIS_DE_ATENDIMENTO;

const rotuloDe = (lista: ReadonlyArray<{ valor: string; rotulo: string }>, valor: string) =>
  lista.find((c) => c.valor === valor)?.rotulo ?? valor;

type Produto = { id: string; nome: string; duracao: number | null };

/**
 * TIPO LIGADO A SERVIÇO DURA O QUE O SERVIÇO DURA (item 125).
 *
 * `resolverDuracaoDoTipo` (lib/agenda/consulta.ts) ignora `duration_minutes`
 * quando há `catalog_product_id`, e sem duração no serviço a agenda não oferece
 * horário. A tela mostrava e deixava editar a duração do tipo — "Tipo alterado"
 * sobre um número que não vale. Aqui a tela diz a regra que o motor aplica.
 */
export function avisoDoServico(
  produtoId: string | null | undefined,
  produtos: Produto[],
  t: (s: string) => string,
): { texto: string; alerta: boolean } | null {
  if (!produtoId) return null;
  const p = produtos.find((x) => x.id === produtoId);
  if (!p) return { texto: t("Vale a duração do serviço vinculado."), alerta: false };
  if (p.duracao === null) {
    return { texto: `${p.nome}: ${t("serviço sem duração no catálogo — a agenda não oferece horário.")}`, alerta: true };
  }
  return { texto: `${t("dura")} ${p.duracao} min (${t("do serviço")} ${p.nome})`, alerta: false };
}

/** Serviço + duração no Editar: com serviço, a duração do tipo sai do formulário. */
function ServicoEDuracao({ tipo, produtos }: { tipo: TipoRow; produtos: Produto[] }) {
  const t = useT();
  const [servico, setServico] = React.useState(tipo.catalog_product_id ?? "");
  const aviso = avisoDoServico(servico, produtos, t);
  return (
    <>
      <label className="flex flex-col gap-1 text-xs text-text-muted">
        {t("Serviço do catálogo")}
        <select
          name="catalog_product_id"
          value={servico}
          onChange={(e) => setServico(e.target.value)}
          data-testid={`editar-servico-${tipo.id}`}
          className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text"
        >
          <option value="">{t("Sem vínculo")}</option>
          {produtos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
              {p.duracao ? ` · ${p.duracao} min` : ` · ${t("sem duração")}`}
            </option>
          ))}
        </select>
      </label>
      {aviso ? (
        <p
          data-testid={`editar-duracao-do-servico-${tipo.id}`}
          className={`self-end pb-2 text-xs ${aviso.alerta ? "text-warning-fg" : "text-text-muted"}`}
        >
          {aviso.texto}
        </p>
      ) : (
        <label className="flex flex-col gap-1 text-xs text-text-muted">
          {t("Duração")}
          <input
            name="duration_minutes"
            type="number"
            min={5}
            max={1440}
            defaultValue={tipo.duration_minutes}
            data-testid={`editar-duracao-${tipo.id}`}
            className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text"
          />
        </label>
      )}
    </>
  );
}

/**
 * Sanfona fechada (regra do André, 14/11). O título fica no `summary`; o `h2`
 * do bloco de dentro vira só leitor de tela para não aparecer duas vezes.
 */
export function Sanfona({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <details className="group/sanfona rounded-lg border border-border bg-surface">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-4 py-2 text-sm font-semibold text-text">
        {titulo}
        <span aria-hidden className="text-text-muted transition-transform group-open/sanfona:rotate-180">
          ▾
        </span>
      </summary>
      <div className="px-2 pb-2 [&_h2]:sr-only">{children}</div>
    </details>
  );
}

interface Rascunho {
  name: string;
  category: string;
  duration_minutes: number;
  location_kind: string;
  default_owner_user_id: string;
  catalog_product_id: string;
  required_room_kind: string;
  concurrency_key: string;
  requires_patient: boolean;
}

const VAZIO: Rascunho = {
  name: "",
  category: "consulta",
  duration_minutes: 30,
  location_kind: "in_person",
  default_owner_user_id: "",
  catalog_product_id: "",
  required_room_kind: "",
  concurrency_key: "",
  requires_patient: true,
};

/**
 * O LEMBRETE DO COMPROMISSO — o par de controles que faltava.
 *
 * O cron `agenda-reminder` lê `reminder_enabled` e `reminder_minutes_before`
 * desde o `99c33257`, e nenhum dos dois estava em rota ou tela: ligar era
 * impossível, então a varredura devolvia zero linhas em toda instalação. Isto é
 * a outra metade do par (invariante 6 do Sistema Vivo: configuração tem
 * superfície).
 *
 * ─── Componente próprio, e não mais dois campos no formulário ─────────────
 *
 * "Quantos minutos antes" só faz sentido com o aviso LIGADO, e um campo ativo
 * ao lado de uma caixa desmarcada é o controle decorativo desta casa: quem
 * digita 60 ali conclui que agendou alguma coisa. Isso exige estado, o resto do
 * formulário de edição é não-controlado (`FormData`), e o formulário nasce e
 * morre com o `editandoId` — então o estado inicial é sempre o que veio do
 * servidor, sem `useEffect` de sincronização.
 *
 * ⚠️ **CAMPO DESABILITADO NÃO ENTRA NO `FormData`, e isso é o desenho.** Com o
 * aviso desligado o `PATCH` manda `reminder_enabled: false` e OMITE os minutos:
 * a antecedência guardada fica intacta para quando alguém religar, em vez de
 * ser sobrescrita por um valor que a tela não deixou ninguém escolher. O mesmo
 * vale para o texto: desligado, ele não vai no PATCH e fica guardado.
 *
 * ─── O texto, a ajuda e a prévia (porte de 6146539da, estendido) ─────────
 *
 * A prévia chama a MESMA `montarLembrete` do cron, com um paciente de exemplo
 * e um compromisso amanhã às 14:30 no fuso do navegador: o que aparece aqui é
 * o que o paciente recebe. Variável que não existe vira aviso antes de salvar
 * — a rota a recusa de qualquer jeito, mas descobrir no toast é descobrir tarde.
 *
 * "Pedir confirmação no lembrete" (0441) segue o desenho dos minutos: só vale
 * com o aviso ligado, e desabilitada não entra no `FormData` (o valor guardado
 * fica). A prévia acrescenta a frase pela mesma `montarLembrete` do cron.
 */
// `titulo` e `dia` seguem aceitas (compatibilidade com o original), mas a ajuda
// mostra só as do pedido: `{{tipo}}` e `{{quando}}` dizem o mesmo com menos ruído.
const VARIAVEIS_NA_AJUDA = VARIAVEIS_DO_LEMBRETE.filter((v) => v !== "titulo" && v !== "dia");

export function LembreteDoCompromisso({ tipo, profissional }: { tipo: TipoRow; profissional?: string | null }) {
  const t = useT();
  const idioma = useIdioma();
  const [ligado, setLigado] = React.useState(tipo.reminder_enabled);
  const [texto, setTexto] = React.useState(tipo.reminder_body ?? "");
  const [pedirConfirmacao, setPedirConfirmacao] = React.useState(tipo.reminder_asks_confirmation);
  const passosGuardados = lerPassosFixos(tipo.reminder_fixed_steps);
  const [emHorarioFixo, setEmHorarioFixo] = React.useState(passosGuardados.length > 0);
  const [passos, setPassos] = React.useState<PassoDoLembreteFixo[]>(
    passosGuardados.length > 0 ? passosGuardados : PASSOS_SUGERIDOS,
  );
  const mudarPasso = (i: number, parte: Partial<PassoDoLembreteFixo>) =>
    setPassos((atual) => atual.map((p, j) => (j === i ? { ...p, ...parte } : p)));
  const desconhecidas = variaveisDesconhecidas(texto);
  const previa = React.useMemo(() => {
    const amanha = new Date();
    amanha.setDate(amanha.getDate() + 1);
    amanha.setHours(14, 30, 0, 0);
    return montarLembrete({
      nomeDoContato: "Maria Silva",
      titulo: tipo.name,
      quando: amanha,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      local: tipo.location_details,
      idioma,
      molde: texto,
      tipoNome: tipo.name,
      profissional: profissional ?? null,
      // Em horário fixo, a prévia mostra o aviso que pede o SIM, se houver.
      pedirConfirmacao: pedirConfirmacao && (!emHorarioFixo || passos.some((p) => p.asks_confirmation)),
    });
  }, [texto, tipo.name, tipo.location_details, idioma, profissional, pedirConfirmacao, emHorarioFixo, passos]);

  return (
    <>
      <label className="flex items-center gap-2 text-xs text-text-muted sm:col-span-2">
        <input
          type="checkbox"
          name="reminder_enabled"
          checked={ligado}
          data-testid={`editar-lembrete-${tipo.id}`}
          onChange={(e) => setLigado(e.target.checked)}
          className="size-4 rounded-sm border-border accent-accent"
        />
        {t("Avisar o cliente antes do compromisso, pelo WhatsApp")}
      </label>
      <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted sm:col-span-3" disabled={!ligado}>
        <legend className="mb-1">{t("Quando avisar")}</legend>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name={`lembrete-modo-${tipo.id}`}
            checked={!emHorarioFixo}
            onChange={() => setEmHorarioFixo(false)}
            data-testid={`editar-lembrete-modo-minutos-${tipo.id}`}
            className="accent-accent"
          />
          {t("Minutos antes do compromisso")}
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name={`lembrete-modo-${tipo.id}`}
            checked={emHorarioFixo}
            onChange={() => setEmHorarioFixo(true)}
            data-testid={`editar-lembrete-modo-horario-${tipo.id}`}
            className="accent-accent"
          />
          {t("Em dia e horário fixos")}
        </label>
      </fieldset>
      {/*
        Em horário fixo a antecedência fica DESABILITADA, e por isso fora do
        FormData: o valor guardado sobrevive para quando alguém voltar a ela.
        A lista vai num campo só, em JSON; vazia volta à antecedência.
      */}
      <input
        type="hidden"
        name="reminder_fixed_steps"
        disabled={!ligado}
        value={JSON.stringify(emHorarioFixo ? passos : [])}
      />
      {emHorarioFixo ? (
        <div className="flex flex-col gap-2 text-xs text-text-muted sm:col-span-3" data-testid={`lembrete-horarios-${tipo.id}`}>
          {passos.map((p, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2" data-testid={`lembrete-horario-${tipo.id}-${i}`}>
              <input
                type="number"
                min={0}
                max={MAXIMO_DE_DIAS_ANTES}
                disabled={!ligado}
                aria-label={t("Dias antes")}
                value={p.days_before}
                onChange={(e) =>
                  mudarPasso(i, {
                    days_before: Math.min(MAXIMO_DE_DIAS_ANTES, Math.max(0, Math.trunc(Number(e.target.value) || 0))),
                  })
                }
                data-testid={`lembrete-horario-dias-${tipo.id}-${i}`}
                className="w-16 rounded-md border border-border bg-surface-elevated p-2 text-sm text-text tabular-nums disabled:opacity-50"
              />
              <span className="min-w-28">{rotuloDosDias(p.days_before, t)}</span>
              <span>{t("às")}</span>
              <input
                type="time"
                required
                disabled={!ligado}
                aria-label={t("Horário do aviso")}
                value={p.time}
                onChange={(e) => mudarPasso(i, { time: e.target.value })}
                data-testid={`lembrete-horario-hora-${tipo.id}-${i}`}
                className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text tabular-nums disabled:opacity-50"
              />
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={p.asks_confirmation}
                  disabled={!ligado || !pedirConfirmacao}
                  onChange={(e) => mudarPasso(i, { asks_confirmation: e.target.checked })}
                  data-testid={`lembrete-horario-sim-${tipo.id}-${i}`}
                  className="size-4 rounded-sm border-border accent-accent disabled:opacity-50"
                />
                {t("pede o SIM")}
              </label>
              <button
                type="button"
                disabled={!ligado || passos.length <= 1}
                onClick={() => setPassos((atual) => atual.filter((_, j) => j !== i))}
                data-testid={`lembrete-horario-remover-${tipo.id}-${i}`}
                className="text-text-subtle underline-offset-2 hover:underline disabled:opacity-50"
              >
                {t("Remover")}
              </button>
            </div>
          ))}
          {passos.length < MAXIMO_DE_PASSOS_FIXOS ? (
            <button
              type="button"
              disabled={!ligado}
              onClick={() => setPassos((atual) => [...atual, { days_before: 1, time: "09:00", asks_confirmation: false }])}
              data-testid={`lembrete-horario-adicionar-${tipo.id}`}
              className="self-start text-accent underline-offset-2 hover:underline disabled:opacity-50"
            >
              {t("+ Adicionar aviso")}
            </button>
          ) : null}
          <span className="text-[11px]">
            {t("0 dias = no próprio dia, no fuso da agenda. Aviso cujo horário já passou quando a consulta foi marcada não sai. “pede o SIM” só vale com “Pedir confirmação no lembrete” ligado.")}
          </span>
        </div>
      ) : null}
      <label className="flex flex-col gap-1 text-xs text-text-muted">
        {t("Quantos minutos antes")}
        <input
          name="reminder_minutes_before"
          type="number"
          // Os limites do `criarSchema` da rota, repetidos aqui para a recusa
          // chegar no campo em vez de virar um toast vindo do servidor. Quem
          // decide continua sendo a rota — a tela só evita a viagem.
          min={15}
          max={10080}
          disabled={!ligado || emHorarioFixo}
          defaultValue={tipo.reminder_minutes_before}
          data-testid={`editar-lembrete-minutos-${tipo.id}`}
          className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text disabled:opacity-50"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-text-muted">
        {t("E de novo, quantos minutos antes")}
        <input
          name="reminder_extra_offsets_minutes"
          type="text"
          inputMode="numeric"
          disabled={!ligado || emHorarioFixo}
          placeholder="180"
          defaultValue={(tipo.reminder_extra_offsets_minutes ?? []).join(", ")}
          data-testid={`editar-lembrete-extras-${tipo.id}`}
          className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text disabled:opacity-50"
        />
        <span className="text-[11px] text-text-muted">
          {t("Opcional. Até 3, separados por vírgula. Ex.: 180 avisa de novo 3 horas antes.")}
        </span>
      </label>
      <label className="flex flex-col gap-1 text-xs text-text-muted sm:col-span-3">
        {t("Mensagem do lembrete")}
        <textarea
          name="reminder_body"
          rows={4}
          maxLength={1000}
          disabled={!ligado}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={t("Oi {{primeiro_nome}}! Passando pra lembrar da sua consulta {{quando}} às {{hora}}.")}
          data-testid={`editar-lembrete-texto-${tipo.id}`}
          className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text disabled:opacity-50"
        />
        <span data-testid={`variaveis-lembrete-${tipo.id}`} className="text-[11px] text-text-muted">
          {t("Deixe em branco para o texto padrão. Variáveis:")}{" "}
          {VARIAVEIS_NA_AJUDA.map((v) => `{{${v}}}`).join(" ")}
          {". "}
          {t("{{quando}} vira hoje, amanhã ou o dia da semana com a data. {{unidade}} fica vazia quando o compromisso não tem unidade.")}
        </span>
        {desconhecidas.length > 0 ? (
          <span data-testid={`aviso-variavel-lembrete-${tipo.id}`} className="text-[11px] text-warning-fg">
            {t("Variável que não existe: use só as da lista.")} {desconhecidas.join(" ")}
          </span>
        ) : null}
      </label>
      <label className="flex items-center gap-2 text-xs text-text-muted sm:col-span-3">
        <input
          type="checkbox"
          name="reminder_asks_confirmation"
          checked={pedirConfirmacao}
          disabled={!ligado}
          data-testid={`editar-lembrete-confirmacao-${tipo.id}`}
          onChange={(e) => setPedirConfirmacao(e.target.checked)}
          className="size-4 rounded-sm border-border accent-accent disabled:opacity-50"
        />
        {t("Pedir confirmação no lembrete")}
        <span className="text-text-subtle">
          {t("A mensagem termina pedindo SIM, e a resposta marca a presença confirmada.")}
        </span>
      </label>
      <div className="flex flex-col gap-1 text-xs text-text-muted sm:col-span-3">
        {t("Prévia")}
        <p
          data-testid={`previa-lembrete-${tipo.id}`}
          className="whitespace-pre-line rounded-md border border-border bg-surface p-2 text-sm text-text"
        >
          {previa}
        </p>
      </div>
    </>
  );
}

/**
 * "180, 60" → `[180, 60]`.
 *
 * Campo de texto porque a tela precisa alcançar os três degraus que a rota
 * aceita, e três caixas numéricas para um recurso opcional é mais formulário do
 * que o recurso merece.
 *
 * O que NÃO é número some em silêncio de propósito: a recusa com nome é da
 * rota, que fala sobre faixa e quantidade. Aqui a limpeza é só de pontuação —
 * vírgula sobrando, espaço, ponto-e-vírgula de quem copiou de outro lugar.
 */
/** A sugestão ao trocar para horário fixo: a confirmação na véspera e o lembrete no dia. */
const PASSOS_SUGERIDOS: PassoDoLembreteFixo[] = [
  { days_before: 1, time: "09:00", asks_confirmation: true },
  { days_before: 0, time: "07:00", asks_confirmation: false },
];

/** 0 → "no dia", 1 → "na véspera", N → "N dias antes". */
export function rotuloDosDias(dias: number, t: (texto: string) => string): string {
  if (dias === 0) return t("no dia");
  if (dias === 1) return t("na véspera");
  return `${dias} ${t("dias antes")}`;
}

export function lerDegrausExtras(bruto: string | null): number[] {
  if (!bruto) return [];
  return [
    ...new Set(
      bruto
        .split(/[,;]/)
        .map((p) => Number(p.trim()))
        .filter((n) => Number.isInteger(n) && n > 0),
    ),
  ].sort((a, b) => b - a);
}

export function TiposDeAgendamentoClient({
  tiposIniciais,
  pessoas,
  produtos,
  podeEditar,
  usuarioAtualId,
  podeConfigurarGoogle,
  erroDeLeitura = null,
  clientePelaAgendaLigado,
  podeLigarClientePelaAgenda,
  pacientePeloCadastroLigado = false,
  unidades = [],
}: {
  tiposIniciais: TipoRow[];
  pessoas: Array<{ id: string; papel: string; nome: string }>;
  produtos: Produto[];
  podeEditar: boolean;
  usuarioAtualId: string;
  podeConfigurarGoogle: boolean;
  /** Mensagem do banco quando a consulta FALHOU. `null` = a consulta rodou. */
  erroDeLeitura?: string | null;
  /** `organizations.settings.crm.cliente_pela_agenda`, lido pela página. */
  clientePelaAgendaLigado: boolean;
  podeLigarClientePelaAgenda: boolean;
  /** `organizations.settings.crm.paciente_pelo_cadastro` (migration 0360), lido pela página. */
  pacientePeloCadastroLigado?: boolean;
  /** As unidades ATIVAS, para o dia aberto dizer onde a pessoa atende (migration 0433). */
  unidades?: Array<{ id: string; nome: string }>;
}) {
  const t = useT();
  const router = useRouter();
  const [criando, setCriando] = React.useState(false);
  /**
   * O RASCUNHO NASCE COM QUEM ESTÁ CRIANDO.
   *
   * O tipo nascia sem dono por padrão DA PRÓPRIA TELA: `VAZIO` trazia
   * `default_owner_user_id: ""`, o POST omitia o campo, a coluna não tem default
   * no banco — e a lista passava a acusar "sem responsável — não aparece para
   * marcar", um estado que a tela mesma fabricou. Foi assim que "Call
   * Estratégica" nasceu inútil na instalação do dono do produto.
   *
   * A migration 0195 não alcança este caso por construção: o trigger dela é
   * `after insert on user_organizations`, guardado ao PRIMEIRO membro ativo. Ele
   * dispara quando entra MEMBRO, nunca quando entra TIPO — e a org do dono já
   * tinha membro havia tempo.
   *
   * O default vive AQUI e não no POST de propósito: forçar o criador na rota
   * transformaria "Definir depois" num controle decorativo, e deixar um tipo sem
   * dono continua sendo escolha legítima de quem opera.
   */
  const [rascunho, setRascunho] = React.useState<Rascunho>(() => ({
    ...VAZIO,
    default_owner_user_id: usuarioAtualId,
  }));
  const [salvando, setSalvando] = React.useState(false);
  const [editandoId, setEditandoId] = React.useState<string | null>(null);

  async function comErro(acao: () => Promise<unknown>, mensagem: string) {
    setSalvando(true);
    try {
      await acao();
      toast.success(mensagem);
      // `refresh` e não estado local: quem sabe o que ficou gravado é o servidor.
      router.refresh();
      return true;
    } catch (err) {
      showApiError(err);
      return false;
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4" data-testid="tipos-de-agendamento-config">
      {podeEditar ? (
        <div>
          {criando ? (
            <form
              data-testid="form-novo-tipo"
              className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const feito = await comErro(
                  () =>
                    apiClient.post("/api/v1/agenda/tipos", {
                      name: rascunho.name.trim(),
                      category: rascunho.category,
                      duration_minutes: Number(rascunho.duration_minutes),
                      location_kind: rascunho.location_kind,
                      catalog_product_id: rascunho.catalog_product_id || null,
                      required_room_kind: rascunho.required_room_kind || null,
                      concurrency_key: rascunho.concurrency_key || null,
                      requires_patient: rascunho.requires_patient,
                      ...(rascunho.default_owner_user_id
                        ? { default_owner_user_id: rascunho.default_owner_user_id }
                        : {}),
                    }),
                  t("Tipo de agendamento criado."),
                );
                if (feito) {
                  setCriando(false);
                  // O próximo tipo da mesma visita nasce com o mesmo responsável
                  // que o primeiro (item 127): `VAZIO` puro o deixava sem dono.
                  setRascunho({ ...VAZIO, default_owner_user_id: usuarioAtualId });
                }
              }}
            >
              <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
                {t("Nome")}
                <input
                  data-testid="novo-tipo-nome"
                  required
                  minLength={2}
                  value={rascunho.name}
                  onChange={(e) => setRascunho((r) => ({ ...r, name: e.target.value }))}
                  placeholder={t("Retorno")}
                  className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text outline-hidden focus:border-border-strong"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
                {t("Categoria")}
                <select
                  data-testid="novo-tipo-categoria"
                  value={rascunho.category}
                  onChange={(e) => setRascunho((r) => ({ ...r, category: e.target.value }))}
                  className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text outline-hidden focus:border-border-strong"
                >
                  {CATEGORIAS.map((c) => (
                    <option key={c.valor} value={c.valor}>
                      {t(c.rotulo)}
                    </option>
                  ))}
                </select>
              </label>
              {rascunho.catalog_product_id ? (
                <p
                  data-testid="novo-tipo-duracao-do-servico"
                  className={`self-end pb-2 text-xs ${avisoDoServico(rascunho.catalog_product_id, produtos, t)?.alerta ? "text-warning-fg" : "text-text-muted"}`}
                >
                  {avisoDoServico(rascunho.catalog_product_id, produtos, t)?.texto}
                </p>
              ) : (
              <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
                {t("Duração (minutos)")}
                <input
                  data-testid="novo-tipo-duracao"
                  type="number"
                  min={5}
                  max={1440}
                  value={rascunho.duration_minutes}
                  onChange={(e) =>
                    setRascunho((r) => ({ ...r, duration_minutes: Number(e.target.value) }))
                  }
                  className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text outline-hidden focus:border-border-strong"
                />
              </label>
              )}
              <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
                {t("Onde acontece")}
                <select
                  data-testid="novo-tipo-local"
                  value={rascunho.location_kind}
                  onChange={(e) => setRascunho((r) => ({ ...r, location_kind: e.target.value }))}
                  className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text outline-hidden focus:border-border-strong"
                >
                  {LOCAIS.map((l) => (
                    <option key={l.valor} value={l.valor}>
                      {t(l.rotulo)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
                {t("Serviço do catálogo")}
                <select value={rascunho.catalog_product_id} onChange={(e) => setRascunho((r) => ({ ...r, catalog_product_id: e.target.value }))} className="rounded-md border border-border bg-surface-elevated p-2 text-sm">
                  <option value="">{t("Sem vínculo")}</option>{produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.duracao ? ` · ${p.duracao} min` : ` · ${t("sem duração")}`}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
                {t("Sala necessária")}
                <select value={rascunho.required_room_kind} onChange={(e) => setRascunho((r) => ({ ...r, required_room_kind: e.target.value }))} className="rounded-md border border-border bg-surface-elevated p-2 text-sm">
                  <option value="">{t("Nenhuma")}</option><option value="consultation">{t("Atendimento")}</option><option value="application">{t("Aplicação")}</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
                {t("Chave de simultaneidade")}
                <input value={rascunho.concurrency_key} onChange={(e) => setRascunho((r) => ({ ...r, concurrency_key: e.target.value }))} placeholder={t("Ex.: iv ou im")} className="rounded-md border border-border bg-surface-elevated p-2 text-sm" />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-text-muted sm:col-span-2">
                {/* ⚠️ SEM RESPONSÁVEL NÃO HÁ AGENDA. `lib/agenda/consulta.ts` exige
                    dono para saber de QUEM é a jornada; sem ele a rota devolve
                    `sem_responsavel` e a tela de marcar não oferece horário nenhum.
                    Era exatamente o estado dos três tipos semeados. */}
                {t("Quem atende (sem isto, não há horário para oferecer)")}
                <select
                  data-testid="novo-tipo-dono"
                  value={rascunho.default_owner_user_id}
                  onChange={(e) =>
                    setRascunho((r) => ({ ...r, default_owner_user_id: e.target.value }))
                  }
                  className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text outline-hidden focus:border-border-strong"
                >
                  <option value="">{t("Definir depois")}</option>
                  {pessoas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs text-text-muted sm:col-span-2">
                <input
                  type="checkbox"
                  data-testid="novo-tipo-exige-paciente"
                  checked={rascunho.requires_patient}
                  onChange={(e) => setRascunho((r) => ({ ...r, requires_patient: e.target.checked }))}
                  className="size-4 rounded-sm border-border accent-accent"
                />
                {t("Exige paciente")}
                <span className="text-text-subtle">{t("Desligue para reuniões internas.")}</span>
              </label>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setCriando(false)}>
                  {t("Cancelar")}
                </Button>
                <Button type="submit" size="sm" data-testid="salvar-novo-tipo" disabled={salvando}>
                  {salvando ? t("Criando…") : t("Criar tipo")}
                </Button>
              </div>
            </form>
          ) : (
            <Button size="sm" data-testid="abrir-novo-tipo" onClick={() => setCriando(true)}>
              {t("Novo tipo de agendamento")}
            </Button>
          )}
        </div>
      ) : null}

      <ul className="flex flex-col gap-2" data-testid="lista-de-tipos">
        {/*
          TRÊS ESTADOS, NÃO DOIS. "A consulta falhou" nunca pode ser desenhada
          como "não há nada": foi assim que esta tela disse "nenhum tipo" com
          quatro tipos ativos no banco, enquanto a API recusava criar um deles
          por duplicidade. Quem lê "ainda não existe" vai CRIAR — e leva um erro
          que não explica nada.
        */}
        {erroDeLeitura ? (
          <li
            data-testid="erro-ao-ler-tipos"
            role="alert"
            className="rounded-lg border border-destructive/50 bg-destructive/5 p-4 text-sm"
          >
            <p className="font-medium text-destructive">
              {t("Não consegui carregar os tipos de agendamento.")}
            </p>
            <p className="mt-1 text-text-muted">
              {t(
                "Isto é uma falha de leitura, não uma lista vazia — pode haver tipos cadastrados que não estão aparecendo. Recarregue a página; se continuar, avise quem cuida da instalação.",
              )}
            </p>
            <p className="mt-1 font-mono text-xs text-text-muted">{erroDeLeitura}</p>
          </li>
        ) : tiposIniciais.length === 0 ? (
          <li data-testid="sem-tipos" className="rounded-lg border border-border bg-surface p-4 text-sm text-text-muted">
            {t("Nenhum tipo de agendamento ainda. Crie o primeiro para que a Agenda tenha o que oferecer.")}
          </li>
        ) : null}
        {tiposIniciais.map((tipo) => (
          <li
            key={tipo.id}
            data-testid={`tipo-${tipo.id}`}
            className={`rounded-lg border border-border bg-surface p-3 ${tipo.is_active ? "" : "opacity-60"}`}
          >
            <div className="flex flex-wrap items-center gap-2">
              {/* Sem t(): é o nome que quem opera digitou no campo acima, não
                  rótulo do sistema — traduzir trocaria "Retorno" por
                  "Seguimiento" (chave existente, de outro contexto). */}
              <span className="text-sm font-medium text-text">{tipo.name}</span>
              <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-text-muted">
                {t(rotuloDe(CATEGORIAS, tipo.category))}
              </span>
              {(() => {
                const aviso = avisoDoServico(tipo.catalog_product_id, produtos, t);
                return aviso ? (
                  <span
                    data-testid={`duracao-${tipo.id}`}
                    className={`text-xs tabular-nums ${aviso.alerta ? "text-warning-fg" : "text-text-muted"}`}
                  >
                    {aviso.texto}
                  </span>
                ) : (
                  <span data-testid={`duracao-${tipo.id}`} className="text-xs tabular-nums text-text-muted">
                    {tipo.duration_minutes} min
                  </span>
                );
              })()}
              <span className="text-xs text-text-muted">{t(rotuloDe(LOCAIS, tipo.location_kind))}</span>
              {!tipo.default_owner_user_id ? (
                // O aviso existe porque o sintoma é MUDO: sem dono, a tela de
                // marcar simplesmente não mostra horário, sem dizer por quê.
                //
                // E ele É A PORTA quando há como resolver. Antes era um `<span>`
                // inerte: acusava o estado e a única saída era descobrir sozinho
                // que o botão "Editar" abre um seletor de responsável. Acusar sem
                // oferecer caminho é o mesmo defeito do aviso da Agenda que não
                // levava aos horários — dito duas vezes no mesmo produto.
                //
                // Mesmo `data-testid` nos dois ramos: ele é contrato de quem lê a
                // tela, e trocá-lo faria a cerca existente parar de encontrar o
                // aviso sem nada acusar.
                podeEditar ? (
                  <button
                    type="button"
                    data-testid={`sem-dono-${tipo.id}`}
                    onClick={() => setEditandoId(tipo.id)}
                    className="text-xs text-warning-fg underline underline-offset-2"
                  >
                    {t("sem responsável — definir quem atende")}
                  </button>
                ) : (
                  <span data-testid={`sem-dono-${tipo.id}`} className="text-xs text-warning-fg">
                    {t("sem responsável — não aparece para marcar")}
                  </span>
                )
              ) : null}
              {tipo.reminder_enabled ? (
                // O estado tem de aparecer SEM abrir o formulário: um aviso que
                // sai sozinho para o telefone do cliente é a última coisa que
                // pode viver escondida atrás de um clique em "Editar".
                <span
                  data-testid={`lembrete-ligado-${tipo.id}`}
                  className="text-xs tabular-nums text-text-muted"
                >
                  {t("avisa o cliente")}{" "}
                  {lerPassosFixos(tipo.reminder_fixed_steps).length > 0 ? (
                    lerPassosFixos(tipo.reminder_fixed_steps)
                      .map((p) => `${rotuloDosDias(p.days_before, t)} ${t("às")} ${p.time}${p.asks_confirmation && tipo.reminder_asks_confirmation ? ` (${t("pede o SIM")})` : ""}`)
                      .join(", ")
                  ) : (
                    <>
                      {[tipo.reminder_minutes_before, ...(tipo.reminder_extra_offsets_minutes ?? [])]
                        .sort((a, b) => b - a)
                        .join(", ")}{" "}
                      min {t("antes")}
                    </>
                  )}
                  {tipo.reminder_body ? ` · ${t("texto próprio")}` : ""}
                  {tipo.reminder_asks_confirmation ? ` · ${t("pede confirmação")}` : ""}
                </span>
              ) : null}
              {!tipo.requires_patient ? (
                <span data-testid={`sem-paciente-${tipo.id}`} className="text-xs text-text-muted">
                  {t("marca sem paciente")}
                </span>
              ) : null}
              {!tipo.is_active ? <span className="text-xs text-text-subtle">{t("desativado")}</span> : null}
              {podeEditar ? (
                <span className="ml-auto flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    data-testid={`editar-${tipo.id}`}
                    onClick={() => setEditandoId(editandoId === tipo.id ? null : tipo.id)}
                  >
                    {editandoId === tipo.id ? t("Fechar") : t("Editar")}
                  </Button>
                  {tipo.is_active ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      data-testid={`desativar-${tipo.id}`}
                      disabled={salvando}
                      onClick={() =>
                        void comErro(
                          () => apiClient.delete("/api/v1/agenda/tipos", { id: tipo.id }),
                          "Tipo desativado.",
                        )
                      }
                    >
                      Desativar
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      data-testid={`reativar-${tipo.id}`}
                      disabled={salvando}
                      onClick={() =>
                        void comErro(
                          // Rota PRÓPRIA, e o `as never` que estava aqui saiu.
                          //
                          // Este botão nunca funcionou: mandava `is_active` num
                          // PATCH cujo schema é `criarSchema.partial()`, onde
                          // esse campo não existe. Zod descarta chave
                          // desconhecida em silêncio, o corpo chegava vazio e a
                          // resposta era 422 "Nenhum campo para alterar.". O
                          // cast era o que impedia o typecheck de acusar.
                          () => apiClient.post("/api/v1/agenda/tipos/reativar", { id: tipo.id }),
                          "Tipo reativado.",
                        )
                      }
                    >
                      Reativar
                    </Button>
                  )}
                </span>
              ) : null}
            </div>

            {editandoId === tipo.id ? (
              <form
                data-testid={`form-editar-${tipo.id}`}
                className="mt-3 grid gap-3 border-t border-border pt-3 sm:grid-cols-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const dados = new FormData(e.currentTarget);
                  const feito = await comErro(
                    () =>
                      apiClient.patch("/api/v1/agenda/tipos", {
                        id: tipo.id,
                        name: String(dados.get("name") ?? "").trim(),
                        category: String(dados.get("category") ?? tipo.category),
                        // Com serviço vinculado o campo não existe no formulário
                        // e a duração guardada fica como está (não vale mesmo).
                        duration_minutes: Number(dados.get("duration_minutes") ?? tipo.duration_minutes),
                        location_kind: String(dados.get("location_kind") ?? tipo.location_kind),
                        catalog_product_id: String(dados.get("catalog_product_id") ?? "") || null,
                        required_room_kind:
                          (String(dados.get("required_room_kind") ?? "") || null) as TipoRow["required_room_kind"],
                        concurrency_key: String(dados.get("concurrency_key") ?? "").trim() || null,
                        // `|| null`, e NÃO omitir quando vazio.
                        //
                        // A tela oferece `<option value="">{t("Sem responsável")}</option>`
                        // logo abaixo, e omitir o campo fazia essa escolha não
                        // chegar ao servidor: depois de definido, o responsável não
                        // podia mais ser removido. Controle que a tela oferece e o
                        // código ignora é o pior dos dois — pior que não existir,
                        // porque quem clica conclui que salvou.
                        //
                        // `alterarSchema` aceita `nullish()`, então o nulo é
                        // contrato, não contorno. O efeito de limpar é a agenda
                        // daquele tipo parar de oferecer horário e o aviso amarelo
                        // voltar — que é o laço de retorno correto.
                        default_owner_user_id:
                          String(dados.get("default_owner_user_id") ?? "") || null,
                        // Caixa desmarcada não aparece no `FormData` — daí a
                        // comparação, e não um `Boolean(...)` do valor ausente.
                        reminder_enabled: dados.get("reminder_enabled") === "on",
                        requires_patient: dados.get("requires_patient") === "on",
                        // O campo desabilitado também não aparece, e omitir é o
                        // certo: desligar o aviso não pode apagar a antecedência
                        // que alguém escolheu (ver `LembreteDoCompromisso`).
                        // Mesmo desenho do campo de minutos: com o aviso
                        // desligado o campo não entra no `FormData` e a lista
                        // guardada fica intacta para quando alguém religar.
                        ...(dados.get("reminder_enabled") === "on"
                          ? {
                              // Em horário fixo o campo está desabilitado e
                              // fora do FormData: omitir guarda a lista, em vez
                              // de apagá-la com um "" que ninguém digitou.
                              ...(dados.get("reminder_extra_offsets_minutes") !== null
                                ? {
                                    reminder_extra_offsets_minutes: lerDegrausExtras(
                                      String(dados.get("reminder_extra_offsets_minutes")),
                                    ),
                                  }
                                : {}),
                              reminder_fixed_steps: JSON.parse(
                                String(dados.get("reminder_fixed_steps") ?? "[]"),
                              ) as PassoDoLembreteFixo[],
                              // Em branco = volta à frase padrão (a rota grava `null`).
                              reminder_body: String(dados.get("reminder_body") ?? ""),
                              reminder_asks_confirmation: dados.get("reminder_asks_confirmation") === "on",
                            }
                          : {}),
                        ...(dados.get("reminder_minutes_before")
                          ? {
                              reminder_minutes_before: Number(
                                dados.get("reminder_minutes_before"),
                              ),
                            }
                          : {}),
                      }),
                    "Tipo alterado.",
                  );
                  if (feito) setEditandoId(null);
                }}
              >
                <label className="flex flex-col gap-1 text-xs text-text-muted">
                  Nome
                  <input
                    name="name"
                    defaultValue={tipo.name}
                    data-testid={`editar-nome-${tipo.id}`}
                    className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-muted">
                  {t("Categoria")}
                  <select
                    name="category"
                    defaultValue={tipo.category}
                    data-testid={`editar-categoria-${tipo.id}`}
                    className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text"
                  >
                    {CATEGORIAS.map((c) => (
                      <option key={c.valor} value={c.valor}>
                        {t(c.rotulo)}
                      </option>
                    ))}
                  </select>
                </label>
                <ServicoEDuracao tipo={tipo} produtos={produtos} />
                <label className="flex flex-col gap-1 text-xs text-text-muted">
                  {t("Onde acontece")}
                  <select
                    name="location_kind"
                    defaultValue={tipo.location_kind}
                    data-testid={`editar-local-${tipo.id}`}
                    className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text"
                  >
                    {LOCAIS.map((l) => (
                      <option key={l.valor} value={l.valor}>
                        {t(l.rotulo)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-muted">
                  {t("Sala necessária")}
                  <select
                    name="required_room_kind"
                    defaultValue={tipo.required_room_kind ?? ""}
                    data-testid={`editar-sala-${tipo.id}`}
                    className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text"
                  >
                    <option value="">{t("Nenhuma")}</option>
                    <option value="consultation">{t("Atendimento")}</option>
                    <option value="application">{t("Aplicação")}</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-muted">
                  {t("Chave de simultaneidade")}
                  <input
                    name="concurrency_key"
                    defaultValue={tipo.concurrency_key ?? ""}
                    maxLength={80}
                    placeholder={t("Ex.: iv ou im")}
                    data-testid={`editar-simultaneidade-${tipo.id}`}
                    className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-text-muted">
                  {t("Quem atende")}
                  <select
                    name="default_owner_user_id"
                    defaultValue={tipo.default_owner_user_id ?? ""}
                    data-testid={`editar-dono-${tipo.id}`}
                    className="rounded-md border border-border bg-surface-elevated p-2 text-sm text-text"
                  >
                    <option value="">{t("Sem responsável")}</option>
                    {pessoas.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-xs text-text-muted sm:col-span-3">
                  <input
                    type="checkbox"
                    name="requires_patient"
                    defaultChecked={tipo.requires_patient}
                    data-testid={`editar-exige-paciente-${tipo.id}`}
                    className="size-4 rounded-sm border-border accent-accent"
                  />
                  {t("Exige paciente")}
                  <span className="text-text-subtle">{t("Desligue para reuniões internas.")}</span>
                </label>
                <LembreteDoCompromisso
                  tipo={tipo}
                  profissional={pessoas.find((p) => p.id === tipo.default_owner_user_id)?.nome ?? null}
                />
                <div className="flex justify-end sm:col-span-3">
                  <Button type="submit" size="sm" data-testid={`salvar-${tipo.id}`} disabled={salvando}>
                    {salvando ? t("Salvando…") : t("Salvar")}
                  </Button>
                </div>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
      {/* Item 126: a lista é o que se procura aqui; ela vem primeiro e o resto
          fica em sanfonas fechadas (no iPhone eram várias telas até a lista). */}
      {podeConfigurarGoogle && (
        <Sanfona titulo={t("Suas agendas Google")}>
          <AgendasConectadas />
        </Sanfona>
      )}
      <Sanfona titulo={t("Confirmação de presença")}>
        <PrazosDePresenca podeEditar={podeEditar} />
      </Sanfona>
      <Sanfona titulo={t("Clientes pela agenda")}>
        <ClientePelaAgenda ligadoInicial={clientePelaAgendaLigado} podeLigar={podeLigarClientePelaAgenda} />
      </Sanfona>
      {/* Mesmo papel (`admin`) da regra de cima: as duas decidem o funil de clientes. */}
      <Sanfona titulo={t("Pacientes pelo cadastro")}>
        <PacientePeloCadastro ligadoInicial={pacientePeloCadastroLigado} podeLigar={podeLigarClientePelaAgenda} />
      </Sanfona>
      <Sanfona titulo={t("Dias fora da rotina")}>
        <DiasBloqueados
          // Fechar a PRÓPRIA agenda é de quem atende (agent+, o piso da rota);
          // fechar a de outra pessoa é de quem gerencia, a régua da RLS de escrita.
          podeEditar={podeEditar || podeConfigurarGoogle}
          podeEscolherQuem={podeEditar}
          euId={usuarioAtualId}
          // `viewer` só acompanha e não tem agenda para fechar.
          pessoas={pessoas.filter((p) => p.papel !== "viewer")}
          unidades={unidades}
        />
      </Sanfona>
    </div>
  );
}
