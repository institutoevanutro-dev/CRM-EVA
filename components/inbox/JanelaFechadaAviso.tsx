"use client";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/hooks/i18n/useT";
import { motivoDaFalhaDaMensagem } from "@/lib/inbox/motivo-da-falha";

import { Button } from "@/components/ui/button";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/client";
import { useSendMessage } from "@/hooks/inbox/useSendMessage";
import { fonteDeTemplates, rotaDeTemplates } from "@/lib/channels/templates-fonte";
import { lerConteudo } from "@/lib/channels/template-conteudo";
import { cn } from "@/lib/utils";

/**
 * A janela fechou — e aqui está o caminho de volta.
 *
 * ─── Por que barrar sem oferecer saída não serve ────────────────────────────
 *
 * O commit anterior barrou o texto livre fora das 24h, que era o pedido. Só que
 * barrar sem oferecer o modelo deixa o operador SEM caminho: ele vê "só modelo
 * aprovado sai daqui" e não tem como mandar um. A plataforma do parceiro faz
 * exatamente isto na mesma situação — barra o texto e abre o seletor.
 *
 * ─── Só as APROVADAS ────────────────────────────────────────────────────────
 *
 * Listar uma em revisão ou reprovada seria oferecer um caminho que falha no
 * clique. Quem quiser criar ou acompanhar revisão tem a tela de Conexões; aqui
 * o único objetivo é reabrir a conversa agora.
 *
 * ─── Os valores do modelo ───────────────────────────────────────────────────
 *
 * Um campo por slot, aqui mesmo. A versão anterior oferecia o modelo e mandava
 * os valores VAZIOS: a rota recusava com `template_missing_values`, gravava a
 * linha como `failed` e devolvia 200 — e o `onSuccess`, que olhava só o código
 * HTTP, mostrava "Modelo enviado". Em 21/09/2026 um modelo com cabeçalho de
 * imagem saiu assim, e o operador ficou acreditando que tinha falado com o
 * cliente. Fora da janela este é o único caminho que ele tem; mentir aqui custa
 * o lead inteiro.
 *
 * Os slots vêm da rota, derivados da definição aprovada — nunca redigitados
 * deste lado. A chave de cada valor é a `valueKey` que a rota calcula com
 * `slotKey`, a MESMA função que monta o payload de envio: cabeçalho de mídia e
 * `{{1}}` do corpo têm a mesma `key` e só o endereço os separa.
 *
 * ─── O link salvo no modelo ─────────────────────────────────────────────────
 *
 * Link de mídia vale para TODO disparo do modelo, então colar a mesma URL a
 * cada janela fechada era trabalho repetido e chance de erro. O campo vem
 * pré-preenchido com o que foi salvo, e "Salvar este link no modelo" grava o
 * que está no campo — DEPOIS que o envio sai, para um link que a plataforma
 * recusou não virar o padrão. Só aparece quando a fonte das definições devolve
 * `savedValues`; fonte que não guarda nada não oferece a caixa.
 */
/** Um valor que o modelo exige no envio. Espelha `TemplateView['slots'][n]`. */
interface Slot {
  /** `'1'`, `'2'` ou nomeada — o que o operador vê no `{{…}}` do texto. */
  key: string;
  /** `image` | `video` | `document` | `text` | `url_suffix` | `coupon_code`. */
  expects: string;
  /** Rótulo humano do endereço: "cabeçalho", "corpo", "botão 1 (url)". */
  onde: string;
  /** A chave deste valor em `template_values`. Ver o cabeçalho do arquivo. */
  valueKey: string;
}

/**
 * Rótulo do campo: diz ONDE o valor entra e O QUE ele é. Campo de texto do corpo
 * é "Campo 1 do texto" — o mesmo nome que a prévia mostra no lugar dele (item 42
 * da auditoria de 17/11: "corpo — {{1}}" era o nome técnico da plataforma).
 */
export function rotuloDoSlot(slot: Slot, t: (s: string) => string): string {
  if (slot.expects === "text" && slot.onde === "corpo") {
    return t("Campo {n} do texto").replace("{n}", slot.key);
  }
  const oQue =
    slot.expects === "image"
      ? t("link da imagem")
      : slot.expects === "video"
        ? t("link do vídeo")
        : slot.expects === "document"
          ? t("link do documento")
          : slot.expects === "url_suffix"
            ? t("sufixo da URL")
            : slot.expects === "coupon_code"
              ? t("código do cupom")
              : `{{${slot.key}}}`;
  return `${slot.onde} — ${oQue}`;
}

/** Mídia entra por URL pública: a Meta baixa o arquivo do link que mandamos. */
function ehMidia(slot: Slot): boolean {
  return slot.expects === "image" || slot.expects === "video" || slot.expects === "document";
}

interface ModeloAprovado {
  name: string;
  language: string;
  status: string;
  slots?: Slot[];
  /** A definição aprovada. É de onde sai o texto que vai no `body` do envio. */
  components?: unknown[];
  /** Links salvos no modelo, na chave de `template_values`. Ausente = fonte não guarda. */
  savedValues?: Record<string, string>;
}

/**
 * O texto da definição aprovada, que vai no `body` do envio.
 *
 * Cai para o nome do modelo quando a definição não trouxer corpo: um `body`
 * vazio reprovaria no mesmo schema que este conserto existe para satisfazer, e
 * a conversa mostraria uma bolha em branco. O nome é pior que o texto e melhor
 * que nada — e só acontece em definição sem BODY, que a plataforma não aprova.
 */
function textoDoModelo(modelo: ModeloAprovado): string {
  return lerConteudo(modelo.components ?? []).body?.trim() || modelo.name;
}

/** O começo do texto, para a opção do seletor: é por ele que a recepção reconhece o modelo. */
function resumoDoModelo(modelo: ModeloAprovado): string {
  const texto = textoDoModelo(modelo).replace(/\s+/g, " ");
  return texto.length > 70 ? `${texto.slice(0, 69)}…` : texto;
}

/**
 * O TEXTO QUE O PACIENTE VAI LER, com os campos no lugar (item 42). Campo
 * preenchido entra com o valor; vazio aparece marcado como "campo N", no mesmo
 * nome do rótulo do formulário.
 */
function PreviaDoModelo({ modelo, valores }: { modelo: ModeloAprovado; valores: Record<string, string> }) {
  const t = useT();
  const doCorpo = new Map(
    (modelo.slots ?? []).filter((s) => s.onde === "corpo").map((s) => [s.key, s.valueKey]),
  );
  const partes = textoDoModelo(modelo).split(/\{\{\s*([^}]+?)\s*\}\}/);
  return (
    <p
      data-testid="previa-do-modelo"
      className="mt-2 whitespace-pre-wrap rounded-md bg-surface px-3 py-2 text-sm text-text"
    >
      {partes.map((parte, i) => {
        if (i % 2 === 0) return parte;
        const valor = (valores[doCorpo.get(parte) ?? ""] ?? "").trim();
        return valor ? (
          <strong key={i} className="font-semibold">{valor}</strong>
        ) : (
          <mark key={i} className="rounded-sm bg-warning-bg px-1 text-warning-fg">
            {t("campo {n}").replace("{n}", parte)}
          </mark>
        );
      })}
    </p>
  );
}

export function JanelaFechadaAviso({
  conversationId,
  provider,
  motivo,
}: {
  conversationId: string;
  /** Decide de ONDE vêm as definições. A tela não interpreta este valor. */
  provider: string | null;
  motivo: string;
}) {
  const t = useT();
  const send = useSendMessage();
  const [escolhido, setEscolhido] = useState("");
  const [valores, setValores] = useState<Record<string, string>>({});
  /** Chaves cujo valor o operador pediu para salvar no modelo. */
  const [salvar, setSalvar] = useState<Record<string, boolean>>({});
  const qc = useQueryClient();

  const fonte = fonteDeTemplates(provider);
  const { data } = useQuery({
    // A chave inclui a fonte: sem isso, trocar de conversa entre canais serviria
    // a lista em cache do canal anterior, e o operador mandaria um modelo que
    // não existe na conta desta conversa.
    queryKey: ["templates-da-conversa", fonte],
    enabled: fonte !== null,
    queryFn: async () =>
      apiClient.get<{ data: { templates: ModeloAprovado[] } }>(rotaDeTemplates(fonte!)),
    staleTime: 30_000,
  });

  const aprovados = useMemo(
    () => (data?.data.templates ?? []).filter((tpl) => tpl.status?.toUpperCase() === "APPROVED"),
    [data],
  );

  const atual = aprovados.find((tpl) => `${tpl.name}|${tpl.language}` === escolhido) ?? null;
  const slots = atual?.slots ?? [];
  // O botão espera o formulário inteiro. A mesma checagem que `missingSlots`
  // faz no servidor, feita antes do clique: recusar depois de enviar é a
  // experiência que este conserto existe para acabar.
  const faltando = slots.filter((s) => !(valores[s.valueKey] ?? "").trim());

  /** Trocar de modelo zera os valores (chave de um não vale para o outro) e traz os salvos. */
  function escolher(valor: string) {
    setEscolhido(valor);
    const modelo = aprovados.find((tpl) => `${tpl.name}|${tpl.language}` === valor);
    setValores({ ...(modelo?.savedValues ?? {}) });
    setSalvar({});
  }

  /** Grava no modelo os links marcados. Falhar aqui não desfaz o envio, só avisa. */
  function salvarNoModelo(modelo: ModeloAprovado, enviados: Record<string, string>) {
    const aSalvar = Object.fromEntries(
      Object.keys(salvar)
        .filter((chave) => salvar[chave])
        .map((chave) => [chave, enviados[chave] ?? ""]),
    );
    if (Object.keys(aSalvar).length === 0) return;
    apiClient
      .patch(rotaDeTemplates(fonte!), {
        name: modelo.name,
        language: modelo.language,
        values: aSalvar,
      })
      .then(() => qc.invalidateQueries({ queryKey: ["templates-da-conversa", fonte] }))
      .catch(() => toast.error(t("O modelo saiu, mas não consegui salvar o link nele.")));
  }

  function enviar() {
    if (!atual) return;
    const modelo = atual;
    const enviados = valores;
    send.mutate(
      {
        conversation_id: conversationId,
        type: "template",
        template_name: atual.name,
        template_language: atual.language,
        // ─── O `body` NÃO é decorativo: sem ele o envio nem sai ──────────────
        //
        // `sendMessageSchema` exige `body`, `media_url` ou `media_storage_path`.
        // A primeira versão desta tela mandava só o nome do modelo, e o pedido
        // morria em 422 ANTES de tocar o transporte — o seletor aparecia, o
        // operador escolhia, e nada acontecia. Com a janela fechada esta é a
        // única saída que ele tem, então o botão que não envia é o pior lugar
        // possível para um defeito silencioso.
        //
        // O texto renderizado é também o que a conversa mostra depois: é o
        // mesmo caminho que o agente já usa quando manda modelo.
        body: textoDoModelo(atual),
        template_values: valores,
      },
      {
        // ─── 2xx NÃO é "saiu" ────────────────────────────────────────────────
        //
        // A rota grava a linha ANTES de tentar o transporte e, quando o envio
        // falha, atualiza a MESMA linha para `failed` e devolve 200 com ela.
        // Um `onSuccess` que só olha o código HTTP celebra o que não saiu: em
        // 2026-09-21 um modelo com cabeçalho de imagem virou
        // `template_missing_values: 1`, e o operador leu "Modelo enviado" com
        // nada no aparelho do cliente. Com a janela fechada este é o único
        // caminho que ele tem — mentir aqui custa o lead inteiro.
        onSuccess: (res) => {
          const enviada = res.data;
          if (enviada?.status === "failed") {
            // O motivo pela mesma régua da bolha: sem o texto cru do canal, e
            // com a causa da recusa do modelo quando ela vem no texto.
            toast.error(t("Não consegui enviar o modelo."), { description: motivoDaFalhaDaMensagem(enviada, t) });
            return;
          }
          salvarNoModelo(modelo, enviados);
          setEscolhido("");
          setValores({});
          setSalvar({});
          toast.success(t("Modelo enviado — a janela reabre quando o cliente responder."));
        },
        onError: (e: unknown) =>
          toast.error(e instanceof Error ? e.message : t("Não consegui enviar o modelo.")),
      },
    );
  }

  return (
    <div className="border-t border-warning/40 bg-warning-bg px-4 py-3">
      <p className="mb-2 text-xs text-warning-fg">{motivo}</p>

      {fonte === null ? null : aprovados.length === 0 ? (
        // Sem modelo aprovado não há saída por aqui, e dizer isso é melhor que
        // um seletor vazio que se lê como "ainda não carregou".
        //
        // `fonte === null` (acima) é um caso DIFERENTE deste: aqui o canal TEM
        // definições aprovadas, só que zero passaram a barra; ali o canal não
        // tem o conceito — o Instagram Direct não gerencia modelo nenhum. Cair
        // no MESMO texto ali diria "crie ou sincronize um em Configurações ›
        // Conexões" para um canal que não tem modelo nenhum lá, e o operador
        // procuraria o que não existe. O texto dos 7 dias (`motivo`, acima) já
        // é a saída certa: sair do CRM e responder pelo app quando a pessoa
        // escrever de novo.
        //
        // O caminho muda com a fonte porque a aba muda: a do número oficial só
        // SINCRONIZA (criar é no Gerenciador do WhatsApp); a do parceiro cria.
        <p className="text-xs text-warning-fg">
          {fonte === "oficial"
            ? t("Nenhum modelo aprovado ainda. Um administrador pode criar um no Gerenciador do WhatsApp e sincronizar em")
            : t("Nenhum modelo aprovado ainda. Um administrador pode criar ou sincronizar um em")}{" "}
          <strong>
            {fonte === "oficial"
              ? t("Configurações › Conexões › API Oficial (Meta) › Templates da Meta")
              : t("Configurações › Conexões › Provedor parceiro › Modelos do parceiro")}
          </strong>
          {". "}
          {t("Depois que a plataforma aprovar, envie o modelo por aqui.")}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={escolhido}
            onChange={(e) => escolher(e.target.value)}
            disabled={send.isPending}
            aria-label={t("Modelo aprovado")}
            className={cn(
              // 16px e 44px no toque (porte do #3191): o Safari do iPhone amplia
              // a página ao focar campo com fonte menor.
              "h-11 min-w-[16rem] flex-1 rounded-md border border-input bg-background px-2 text-base md:text-sm lg:h-9",
              "focus:outline-hidden focus:ring-1 focus:ring-ring",
            )}
          >
            <option value="">{t("Escolha um modelo aprovado…")}</option>
            {aprovados.map((tpl) => (
              <option key={`${tpl.name}|${tpl.language}`} value={`${tpl.name}|${tpl.language}`}>
                {resumoDoModelo(tpl)}
              </option>
            ))}
          </select>
          {/* Desabilitado enquanto faltar valor: é a mesma conta que o servidor
              refaz em `missingSlots`, adiantada para antes do clique. */}
          <Button
            type="button"
            size="sm"
            onClick={enviar}
            disabled={!atual || faltando.length > 0 || send.isPending}
          >
            {send.isPending ? t("Enviando…") : t("Enviar modelo")}
          </Button>
        </div>
      )}

      {atual && <PreviaDoModelo modelo={atual} valores={valores} />}

      {slots.length > 0 && (
        <div className="mt-2 flex flex-col gap-2">
          {slots.map((slot) => (
            <label key={slot.valueKey} className="flex flex-col gap-1">
              <span className="text-xs text-warning-fg">
                {rotuloDoSlot(slot, t)}
              </span>
              <input
                type={ehMidia(slot) ? "url" : "text"}
                value={valores[slot.valueKey] ?? ""}
                onChange={(e) =>
                  setValores((v) => ({ ...v, [slot.valueKey]: e.target.value }))
                }
                disabled={send.isPending}
                placeholder={ehMidia(slot) ? "https://…" : ""}
                className={cn(
                  "h-11 rounded-md border border-input bg-background px-2 text-base md:text-sm lg:h-9",
                  "focus:outline-hidden focus:ring-1 focus:ring-ring",
                )}
              />
              {ehMidia(slot) && atual?.savedValues !== undefined && (
                <span className="flex items-center gap-1.5 text-xs text-warning-fg">
                  <input
                    type="checkbox"
                    checked={salvar[slot.valueKey] ?? false}
                    onChange={(e) =>
                      setSalvar((v) => ({ ...v, [slot.valueKey]: e.target.checked }))
                    }
                    disabled={send.isPending}
                    aria-label={t("Salvar este link no modelo")}
                  />
                  {t("Salvar este link no modelo")}
                  {atual.savedValues[slot.valueKey] ? ` · ${t("já há um link salvo")}` : ""}
                </span>
              )}
            </label>
          ))}
          {/* Por que pedir o link se a imagem já está no modelo: o que a Meta
              guarda na aprovação é só a AMOSTRA. No disparo ela exige o
              parâmetro de novo, sempre — sem ele vem `132012 Format mismatch,
              expected IMAGE, received UNKNOWN`. */}
          {slots.some(ehMidia) && (
            <p className="text-xs text-warning-fg">
              {t("A mídia do modelo entra por link público — a plataforma baixa o arquivo na hora do envio.")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
