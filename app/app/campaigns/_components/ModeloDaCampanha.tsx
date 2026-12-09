"use client";
/**
 * A mensagem da campanha num número que trabalha com MODELO APROVADO (migration 0454).
 *
 * Fora das 24h o número oficial só entrega modelo aprovado pela Meta: texto
 * livre não chega a quem não escreveu. Aqui o operador escolhe o modelo do
 * número, diz o que vai em cada campo (o nome do contato, com uma palavra de
 * reserva, a saudação ou um texto fixo) e vê o balão como a pessoa vai ler.
 *
 * Um número é "de modelo" quando tem definições sincronizadas — a tela pergunta
 * o que o número TEM, nunca qual é o provedor dele. Número sem modelo (WhatsApp
 * por QR) segue com o texto livre de sempre, sem nada novo na tela.
 *
 * As regras são as do servidor (`lib/campanhas/modelo.ts`): o mesmo contrato
 * derivado, a mesma conferência dos valores, o mesmo texto. A tela só adianta a
 * recusa para antes do clique.
 */
import { useCallback, useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { rotuloDoSlot } from "@/components/inbox/JanelaFechadaAviso";
import { useTemplates, type TemplateView } from "@/hooks/channels/useTemplates";
import { useT } from "@/hooks/i18n/useT";
import {
  LIMITE_DO_CABECALHO,
  RESERVA_PADRAO,
  campoPadrao,
  campoParaValor,
  conferirValores,
  corpoDoModelo,
  limparReserva,
  motivoDoModeloNaoSuportado,
  valorParaCampo,
  valoresGravados,
  type CampoDoModelo,
  type FonteDoCampo,
  type ModeloDaCampanha,
} from "@/lib/campanhas/modelo";
import { deriveTemplateContract } from "@/lib/channels/meta/template-contract";

import { BalaoDaMensagem, MensagemDaCampanha } from "./MensagemDaCampanha";

const SEP = "::";
const chaveDo = (m: { name: string; language: string }) => `${m.name}${SEP}${m.language}`;

function contratoDo(m: TemplateView) {
  return deriveTemplateContract({
    name: m.name,
    language: m.language,
    parameter_format: m.parameterFormat,
    components: (m.components ?? []) as never,
  });
}

/** Só os campos preenchidos: campo vazio fica `{{n}}` no balão, em vez de sumir. */
function preenchidos(valores: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(valores).filter(([, v]) => v.trim() !== ""));
}

/**
 * O estado da mensagem de uma campanha: texto livre ou modelo, e o que daí sai
 * para a prévia do público, para o "Salvar" e para o corpo do pedido.
 */
export function useConteudoDaCampanha(canal: string) {
  const [texto, setTexto] = useState("");
  const [modelo, setModelo] = useState<ModeloDaCampanha | null>(null);
  const [textoLivre, setTextoLivre] = useState(false);
  const templates = useTemplates();
  // Estável (os setters do React são): a edição a chama num efeito.
  const carregar = useCallback(
    (c: {
      message_body: string | null;
      template_name?: string | null;
      template_language?: string | null;
      template_values?: unknown;
    }) => {
      setTexto(c.message_body ?? "");
      setModelo(
        c.template_name
          ? { name: c.template_name, language: c.template_language ?? "", values: valoresGravados(c.template_values) }
          : null,
      );
      setTextoLivre(!c.template_name);
    },
    [],
  );

  const doNumero = (templates.data?.data.templates ?? []).filter((m) => canal !== "" && m.channelSessionId === canal);
  const aprovados = doNumero.filter((m) => m.status?.toUpperCase() === "APPROVED");
  const comModelo = doNumero.length > 0 && !textoLivre;
  const escolhido = comModelo && modelo ? aprovados.find((m) => chaveDo(m) === chaveDo(modelo)) : undefined;
  const contrato = escolhido ? contratoDo(escolhido) : null;
  const naoSuportado = contrato ? motivoDoModeloNaoSuportado(contrato) : null;
  const conferido = contrato && modelo && !naoSuportado ? conferirValores(contrato, modelo.values) : null;

  // Enquanto os modelos carregam (ou se a leitura falhou numa campanha com modelo),
  // a tela não sabe se o número tem modelo: o Salvar fica desligado. Sem isto, a
  // edição mostrava o texto livre e o PATCH apagava o modelo gravado.
  const carregando = canal !== "" && templates.isPending;
  const falhouModelos = templates.isError && modelo !== null;
  // Apagar o modelo só por escolha: "Texto livre" marcado, nada escolhido, ou um
  // número que (lido com sucesso) não tem modelo nenhum.
  const limparModelo = textoLivre || modelo === null || (templates.isSuccess && doNumero.length === 0);

  const corpo =
    comModelo
      ? escolhido && modelo && !naoSuportado
        ? corpoDoModelo({ ...escolhido, components: escolhido.components ?? [] }, preenchidos(modelo.values))
        : ""
      : texto;

  return {
    canal,
    texto,
    setTexto,
    modelo,
    setModelo,
    textoLivre,
    setTextoLivre,
    temModelos: doNumero.length > 0,
    aprovados,
    comModelo,
    escolhido,
    naoSuportado,
    /** O texto que a pessoa lê — a prévia do público mede as variáveis por ele. */
    corpo,
    /** Pode salvar: texto escrito, ou modelo suportado com todo campo preenchido. */
    pronto: !carregando && !falhouModelos && (comModelo ? conferido?.ok === true : texto.trim() !== ""),
    carregando,
    falhouModelos,
    /** O que vai no POST/PATCH. Com modelo, o texto é derivado no servidor. */
    paraEnviar:
      comModelo && escolhido && modelo
        ? { template_name: modelo.name, template_language: modelo.language, template_values: modelo.values }
        : {
            message_body: texto.trim(),
            ...(limparModelo ? { template_name: null, template_language: null, template_values: null } : {}),
          },
    /** A campanha gravada entra na tela (edição). */
    carregar,
  };
}

export type ConteudoDaCampanha = ReturnType<typeof useConteudoDaCampanha>;

/** A seção "Mensagem": a de sempre, ou — em número com modelo — a escolha do modelo. */
export function ConteudoDaCampanhaSecao({ conteudo }: { conteudo: ConteudoDaCampanha }) {
  const t = useT();
  if (conteudo.carregando) return <p className="text-sm text-muted-foreground">{t("Carregando os modelos do número…")}</p>;
  if (conteudo.falhouModelos)
    return (
      <p role="alert" className="text-sm text-destructive">
        {t("Não deu para carregar os modelos aprovados deste número. Recarregue a página antes de salvar.")}
      </p>
    );
  if (!conteudo.temModelos) return <MensagemDaCampanha texto={conteudo.texto} onChange={conteudo.setTexto} />;

  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("Como a mensagem sai")}</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="como-sai"
            checked={!conteudo.textoLivre}
            onChange={() => conteudo.setTextoLivre(false)}
          />
          {t("Modelo aprovado — chega a qualquer pessoa da lista")}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="radio"
            name="como-sai"
            checked={conteudo.textoLivre}
            onChange={() => conteudo.setTextoLivre(true)}
          />
          {t("Texto livre — só chega a quem falou com este número nas últimas 24 horas")}
        </label>
      </fieldset>
      {conteudo.comModelo ? (
        <EscolhaDoModelo conteudo={conteudo} />
      ) : (
        <MensagemDaCampanha texto={conteudo.texto} onChange={conteudo.setTexto} />
      )}
    </div>
  );
}

function EscolhaDoModelo({ conteudo }: { conteudo: ConteudoDaCampanha }) {
  const t = useT();
  const { aprovados, modelo, escolhido, naoSuportado } = conteudo;
  const algumComMidia = aprovados.some((m) => motivoDoModeloNaoSuportado(contratoDo(m)) !== null);

  function escolher(chave: string) {
    const m = aprovados.find((x) => chaveDo(x) === chave);
    if (!m) return conteudo.setModelo(null);
    // Cada campo nasce com o seu padrão: o que se chama "nome" já vem com o
    // primeiro nome do contato e a reserva; o resto, em branco.
    conteudo.setModelo({
      name: m.name,
      language: m.language,
      values: Object.fromEntries(m.slots.map((s) => [s.valueKey, campoParaValor(campoPadrao(s))])),
    });
  }

  return (
    <div className="space-y-4">
      <h2 className="font-medium">{t("Mensagem")}</h2>
      {aprovados.length === 0 ? (
        <p className="text-sm text-warning-fg">
          {t("Este número ainda não tem modelo aprovado. Crie um no Gerenciador do WhatsApp, sincronize em Configurações › Conexões › API Oficial (Meta) › Templates da Meta e volte quando a Meta aprovar.")}
        </p>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="modelo-da-campanha">{t("Modelo aprovado")}</Label>
          <select
            id="modelo-da-campanha"
            className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm"
            value={modelo ? chaveDo(modelo) : ""}
            onChange={(e) => escolher(e.target.value)}
          >
            <option value="">{t("Escolha um modelo aprovado…")}</option>
            {aprovados.map((m) => {
              const motivo = motivoDoModeloNaoSuportado(contratoDo(m));
              return (
                <option key={chaveDo(m)} value={chaveDo(m)} disabled={motivo !== null}>
                  {`${m.name} (${m.language})`}
                  {motivo ? ` — ${t("ainda não suportado na campanha")}` : ""}
                </option>
              );
            })}
          </select>
          <p className="text-sm text-muted-foreground">
            {t("Fora das 24 horas o número oficial só entrega modelo aprovado pela Meta. O texto é o que a Meta aprovou; você escolhe o que vai em cada campo.")}
          </p>
          {algumComMidia && (
            <p className="text-sm text-muted-foreground">
              {t("Modelo com imagem, vídeo ou documento ainda não é suportado na campanha.")}
            </p>
          )}
        </div>
      )}

      {naoSuportado && (
        <p className="text-sm text-warning-fg">{t("Este modelo ainda não é suportado na campanha. Escolha outro.")}</p>
      )}

      {escolhido && modelo && !naoSuportado && (
        <>
          {escolhido.slots.map((slot) => (
            <CampoDoModeloLinha
              key={slot.valueKey}
              rotulo={rotuloDoSlot(slot, t)}
              id={`campo-${slot.valueKey}`}
              soTextoFixo={slot.expects !== "text"}
              limite={slot.valueKey.startsWith("header:") ? LIMITE_DO_CABECALHO : undefined}
              campo={valorParaCampo(modelo.values[slot.valueKey] ?? "")}
              onChange={(campo) =>
                conteudo.setModelo({ ...modelo, values: { ...modelo.values, [slot.valueKey]: campoParaValor(campo) } })
              }
            />
          ))}
          <BalaoDaMensagem texto={conteudo.corpo} />
        </>
      )}
    </div>
  );
}

function CampoDoModeloLinha({
  rotulo,
  id,
  soTextoFixo,
  limite,
  campo,
  onChange,
}: {
  rotulo: string;
  id: string;
  soTextoFixo: boolean;
  limite: number | undefined;
  campo: CampoDoModelo;
  onChange: (campo: CampoDoModelo) => void;
}) {
  const t = useT();
  const ehNome = campo.fonte === "nome" || campo.fonte === "primeiro_nome";

  function trocarFonte(fonte: FonteDoCampo) {
    // Quem sai de um nome para outro mantém a reserva; quem chega num nome
    // ganha a reserva padrão; texto fixo e saudação começam em branco.
    const reserva = ehNome ? campo.texto : RESERVA_PADRAO;
    onChange({ fonte, texto: fonte === "nome" || fonte === "primeiro_nome" ? reserva : "" });
  }

  return (
    <fieldset className="space-y-2 rounded-md border border-border p-3">
      <legend className="px-1 text-sm font-medium">{rotulo}</legend>
      {!soTextoFixo && (
        <select
          id={`${id}-fonte`}
          aria-label={t("Preencher com")}
          className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm"
          value={campo.fonte}
          onChange={(e) => trocarFonte(e.target.value as FonteDoCampo)}
        >
          <option value="primeiro_nome">{t("Primeiro nome do contato")}</option>
          <option value="nome">{t("Nome completo do contato")}</option>
          <option value="saudacao">{t("Saudação (bom dia, boa tarde, boa noite)")}</option>
          <option value="fixo">{t("Texto fixo")}</option>
        </select>
      )}
      {(soTextoFixo || campo.fonte === "fixo") && (
        <Input
          id={`${id}-fixo`}
          aria-label={t("Texto fixo")}
          value={campo.texto}
          maxLength={limite}
          onChange={(e) => onChange({ fonte: "fixo", texto: e.target.value.replace(/[\n\t]/g, " ") })}
          placeholder={t("O mesmo texto para todos")}
        />
      )}
      {!soTextoFixo && ehNome && (
        <div className="space-y-1">
          <Label htmlFor={`${id}-reserva`} className="text-sm font-normal">
            {t("Se o contato não tiver nome, usar")}
          </Label>
          <Input
            id={`${id}-reserva`}
            value={campo.texto}
            maxLength={100}
            onChange={(e) => onChange({ ...campo, texto: limparReserva(e.target.value) })}
          />
          <p className="text-xs text-muted-foreground">
            {campo.texto.trim() === ""
              ? t("Sem palavra de reserva, quem não tiver nome no cadastro fica de fora da campanha, com o motivo na lista.")
              : t("A Meta não aceita campo vazio: quem não tiver nome no cadastro recebe esta palavra.")}
          </p>
        </div>
      )}
    </fieldset>
  );
}
