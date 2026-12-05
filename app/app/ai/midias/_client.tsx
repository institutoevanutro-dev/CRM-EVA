"use client";

import * as React from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sanfona } from "@/components/ui/sanfona";
import { Textarea } from "@/components/ui/textarea";
import {
  useApagarMidia,
  useCriarMidia,
  useEditarMidia,
  useMidias,
  useRemoverArquivo,
  useSubirArquivo,
  type MidiaItem,
} from "@/hooks/ai/useMidias";
import { useT } from "@/hooks/i18n/useT";
import { EmptyState } from "@/components/empty/EmptyState";
import { ImageSquare, Play } from "@/lib/ui/icons";
import { ConfirmarNaTela } from "@/components/inbox/ConfirmarNaTela";
import { MAX_MEDIA_BYTES } from "@/lib/messaging/media/types";
import { LIMITE_DE_MIDIAS_NA_CONVERSA } from "@/lib/midias/esquemas";
import type { SituacaoDaMidia } from "@/lib/midias/termo";

const ACEITA = "image/jpeg,image/png,image/webp,video/mp4,video/3gpp";

const SELO: Record<SituacaoDaMidia, { texto: string; variant: "success" | "warning" | "destructive" }> = {
  pronta: { texto: "Pronta", variant: "success" },
  sem_termo: { texto: "Sem termo", variant: "warning" },
  termo_vencido: { texto: "Termo vencido", variant: "warning" },
  revogada: { texto: "Revogada", variant: "destructive" },
  arquivo_ausente: { texto: "Arquivo ausente", variant: "warning" },
};

function erroDe(err: unknown): string {
  return err instanceof Error ? err.message : "Erro inesperado.";
}

export function BibliotecaDeMidias() {
  const t = useT();
  const { data, isLoading, isError, refetch } = useMidias();
  const criar = useCriarMidia();
  const [novo, setNovo] = React.useState<CamposEditaveis | null>(null);
  const [erroCriar, setErroCriar] = React.useState<string | null>(null);
  // A lista abre dobrada; a mídia que acabou de nascer vem aberta, porque o
  // passo seguinte de quem cria é subir o arquivo.
  const [recemCriada, setRecemCriada] = React.useState<string | null>(null);

  if (isError)
    return (
      <p className="text-sm text-text-muted" role="alert">
        {t("Não foi possível carregar.")}{" "}
        <button type="button" onClick={() => void refetch()} className="text-accent-strong underline">
          {t("Tentar de novo")}
        </button>
      </p>
    );
  if (isLoading || !data) return <p className="text-sm text-muted-foreground">{t("Carregando…")}</p>;

  async function salvarNovo() {
    if (!novo) return;
    setErroCriar(null);
    try {
      const criada = await criar.mutateAsync({
        title: novo.title.trim(),
        ...(novo.when.trim() ? { when_to_use: novo.when.trim() } : {}),
        tags: novo.tags.split(",").map((x) => x.trim()).filter((x) => x !== ""),
        contains_person: novo.pessoa,
        offered_to_ai: novo.ia,
      });
      setRecemCriada(criada.data.id);
      setNovo(null);
    } catch (err) {
      setErroCriar(erroDe(err));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <Button data-testid="midia-nova" onClick={() => setNovo({ title: "", when: "", tags: "", pessoa: true, ia: true })}>
          {t("Nova mídia")}
        </Button>
      </div>

      {data.length === 0 ? (
        <EmptyState
          icon={ImageSquare}
          headline={t("Nenhuma mídia cadastrada ainda.")}
          subcopy={t("Suba fotos e vídeos para o agente enviar na hora certa da conversa.")}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <VistasPelaIA itens={data} />
          {data.map((item) => (
            <CartaoDaMidia key={item.id} item={item} abertaDeInicio={item.id === recemCriada} />
          ))}
        </div>
      )}

      <Dialog open={novo !== null} onOpenChange={(aberto) => !aberto && setNovo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Nova mídia")}</DialogTitle>
          </DialogHeader>
          {novo && (
            <CamposDaMidia valor={novo} onChange={setNovo} erro={erroCriar} />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setNovo(null)}>{t("Cancelar")}</Button>
            <Button onClick={() => void salvarNovo()} disabled={criar.isPending || !novo?.title.trim()}>{t("Salvar")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type CamposEditaveis = { title: string; when: string; tags: string; pessoa: boolean; ia: boolean };

/**
 * Quantas mídias a IA enxerga na conversa. O turno leva só as prontas e
 * oferecidas, até o limite, em ordem de título: o que passar disso fica fora
 * do prompt — e aqui o dono vê, em vez de descobrir pela conversa.
 */
export function VistasPelaIA({ itens }: { itens: MidiaItem[] }) {
  const t = useT();
  const prontas = itens.filter((i) => i.situacao === "pronta" && i.offered_to_ai).length;
  const fora = Math.max(0, prontas - LIMITE_DE_MIDIAS_NA_CONVERSA);
  const vistas = prontas - fora;
  return (
    <div data-testid="midias-vistas-pela-ia" className="flex flex-col gap-1 text-sm">
      <p className="text-text-muted">
        {t("A IA pode escolher entre {n} mídias prontas na conversa.").replace("{n}", String(vistas))}
      </p>
      {fora > 0 && (
        <p role="status" data-testid="midias-fora-do-limite" className="text-warning-fg">
          {t("{n} mídias prontas ficaram de fora: a IA vê só as {limite} primeiras, em ordem de título. Desligue “A IA pode escolher” nas que não são para a conversa.")
            .replace("{n}", String(fora))
            .replace("{limite}", String(LIMITE_DE_MIDIAS_NA_CONVERSA))}
        </p>
      )}
    </div>
  );
}

function CamposDaMidia({ valor, onChange, erro }: { valor: CamposEditaveis; onChange: (v: CamposEditaveis) => void; erro: string | null }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Label htmlFor="midia-titulo">{t("Título")}</Label>
        <Input id="midia-titulo" data-testid="midia-titulo" value={valor.title} maxLength={120} onChange={(e) => onChange({ ...valor, title: e.target.value })} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="midia-quando-usar">{t("Quando usar")}</Label>
        <Textarea id="midia-quando-usar" data-testid="midia-quando-usar" value={valor.when} rows={3} onChange={(e) => onChange({ ...valor, when: e.target.value })} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="midia-etiquetas">{t("Etiquetas (separadas por vírgula)")}</Label>
        <Input id="midia-etiquetas" data-testid="midia-etiquetas" value={valor.tags} onChange={(e) => onChange({ ...valor, tags: e.target.value })} />
      </div>
      <div className="flex items-center gap-2">
        <input id="midia-mostra-pessoa" data-testid="midia-mostra-pessoa" type="checkbox" checked={valor.pessoa} onChange={(e) => onChange({ ...valor, pessoa: e.target.checked })} />
        <Label htmlFor="midia-mostra-pessoa">{t("Mostra pessoa identificável?")}</Label>
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <input id="midia-oferecida-a-ia" data-testid="midia-oferecida-a-ia" type="checkbox" checked={valor.ia} onChange={(e) => onChange({ ...valor, ia: e.target.checked })} />
          <Label htmlFor="midia-oferecida-a-ia">{t("A IA pode escolher esta mídia na conversa")}</Label>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("Desligue nas mídias que só um fluxo de follow-up ou uma resposta rápida manda: elas continuam disponíveis para eles, sem ocupar a lista da IA.")}
        </p>
      </div>
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    </div>
  );
}

/** Chaveado por item + estado do termo: ao revogar ou gravar, o formulário recomeça do que o servidor tem. */
function TermoDaMidia({ item }: { item: MidiaItem }) {
  const t = useT();
  const editar = useEditarMidia();
  const [erroTermo, setErroTermo] = React.useState<string | null>(null);
  const [termo, setTermo] = React.useState({
    subject: item.consent_subject ?? "",
    scope: item.consent_scope ?? "",
    signed: item.consent_signed_at?.slice(0, 10) ?? "",
    expires: item.consent_expires_at?.slice(0, 10) ?? "",
  });
  const termoAtivo = item.consent_signed_at !== null && item.consent_revoked_at === null;

  async function salvarTermo() {
    setErroTermo(null);
    try {
      await editar.mutateAsync({
        id: item.id,
        consent: {
          subject: termo.subject.trim(),
          scope: termo.scope.trim(),
          signed_at: termo.signed,
          expires_at: termo.expires === "" ? null : termo.expires,
        },
      });
      toast.success(t("Termo salvo."));
    } catch (err) {
      setErroTermo(erroDe(err));
    }
  }

  async function revogar() {
    if (!window.confirm(t("Revogar para de enviar agora. O que já foi enviado no WhatsApp não volta."))) return;
    try {
      await editar.mutateAsync({ id: item.id, revogar: true });
    } catch (err) {
      setErroTermo(erroDe(err));
    }
  }

  return (
      <div className="flex flex-col gap-3 rounded-md border border-border p-3">
        <p className="text-sm font-medium">{t("Termo de uso de imagem")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`midia-termo-titular-${item.id}`}>{t("Titular")}</Label>
            <Input id={`midia-termo-titular-${item.id}`} data-testid="midia-termo-titular" value={termo.subject} onChange={(e) => setTermo({ ...termo, subject: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`midia-termo-escopo-${item.id}`}>{t("Escopo")}</Label>
            <Input id={`midia-termo-escopo-${item.id}`} data-testid="midia-termo-escopo" value={termo.scope} onChange={(e) => setTermo({ ...termo, scope: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`midia-termo-assinado-${item.id}`}>{t("Data de assinatura")}</Label>
            <Input id={`midia-termo-assinado-${item.id}`} data-testid="midia-termo-assinado" type="date" value={termo.signed} onChange={(e) => setTermo({ ...termo, signed: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`midia-termo-validade-${item.id}`}>{t("Validade (vazia = sem prazo)")}</Label>
            <Input id={`midia-termo-validade-${item.id}`} data-testid="midia-termo-validade" type="date" value={termo.expires} onChange={(e) => setTermo({ ...termo, expires: e.target.value })} />
          </div>
        </div>
        {erroTermo && <p role="alert" className="text-sm text-destructive">{erroTermo}</p>}
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            data-testid="midia-termo-salvar"
            disabled={editar.isPending || !termo.subject.trim() || !termo.scope.trim() || !termo.signed}
            onClick={() => void salvarTermo()}
          >
            {t("Salvar termo")}
          </Button>
          {termoAtivo && (
            <Button variant="outline" size="sm" data-testid="midia-revogar" disabled={editar.isPending} onClick={() => void revogar()}>
              {t("Revogar termo")}
            </Button>
          )}
        </div>
      </div>
  );
}

/**
 * Uma mídia é uma linha fechada: miniatura, título e situação. Os arquivos, o
 * termo e os botões ficam dentro, para quem for mexer nela. Com tudo aberto, a
 * tela de uma clínica com 34 mídias media 44.494 px de altura.
 */
function CartaoDaMidia({ item, abertaDeInicio }: { item: MidiaItem; abertaDeInicio: boolean }) {
  const t = useT();
  const linha = React.useRef<HTMLDetailsElement>(null);
  React.useEffect(() => {
    if (abertaDeInicio) linha.current?.scrollIntoView({ block: "nearest" });
  }, [abertaDeInicio]);
  const subir = useSubirArquivo();
  const remover = useRemoverArquivo();
  const editar = useEditarMidia();
  const apagar = useApagarMidia();
  const [erro, setErro] = React.useState<string | null>(null);
  const [tirando, setTirando] = React.useState<"A" | "B" | null>(null);
  const [edicao, setEdicao] = React.useState<CamposEditaveis | null>(null);
  const [erroEdicao, setErroEdicao] = React.useState<string | null>(null);
  const selo = SELO[item.situacao];
  const capa = item.variantes.find((x) => x.key === "A") ?? item.variantes[0];

  async function enviar(variante: "A" | "B", arquivo: File | undefined) {
    if (!arquivo) return;
    setErro(null);
    // Conferir ANTES de subir: o servidor só recusava depois do envio inteiro.
    if (!ACEITA.split(",").includes(arquivo.type)) {
      setErro(t("Tipo de arquivo não aceito. Envie JPG, PNG, WEBP ou vídeo MP4."));
      return;
    }
    if (arquivo.size > MAX_MEDIA_BYTES) {
      setErro(t("O arquivo pode ter no máximo 50 MB."));
      return;
    }
    try {
      await subir.mutateAsync({ id: item.id, variante, arquivo });
    } catch (err) {
      setErro(erroDe(err));
    }
  }

  async function tirar(variante: "A" | "B") {
    setErro(null);
    try {
      await remover.mutateAsync({ id: item.id, variante });
    } catch (err) {
      setErro(erroDe(err));
    }
  }

  async function salvarEdicao() {
    if (!edicao) return;
    setErroEdicao(null);
    try {
      await editar.mutateAsync({
        id: item.id,
        title: edicao.title.trim(),
        when_to_use: edicao.when.trim(),
        tags: edicao.tags.split(",").map((x) => x.trim()).filter((x) => x !== ""),
        contains_person: edicao.pessoa,
        offered_to_ai: edicao.ia,
      });
      setEdicao(null);
    } catch (err) {
      setErroEdicao(erroDe(err));
    }
  }

  async function apagarItem() {
    if (!window.confirm(t("Apagar esta mídia e os arquivos dela?"))) return;
    try {
      await apagar.mutateAsync(item.id);
    } catch (err) {
      showApiError(err);
    }
  }

  return (
    <Sanfona
      ref={linha}
      data-testid="midia-item"
      className="max-w-none bg-surface"
      classeDoConteudo="flex flex-col gap-4 px-4 pb-4"
      abertaDeInicio={abertaDeInicio}
      titulo={
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground">
            {capa?.url && capa.mime.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL assinada do Storage, sem otimizador
              <img src={capa.url} alt="" loading="lazy" className="size-full object-cover" />
            ) : capa?.mime.startsWith("video/") ? (
              <Play size={16} aria-hidden />
            ) : (
              <ImageSquare size={16} aria-hidden />
            )}
          </span>
          {/* Os selos descem para a linha de baixo quando o título ficaria com
              menos de 128 px: no celular, com dois selos, ele media 26 px. */}
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-32 flex-1 truncate">{item.title}</span>
            <span className="flex shrink-0 items-center gap-1">
              {!item.offered_to_ai && (
                <Badge data-testid="midia-fora-da-ia" variant="neutral" title={t("A IA não vê nem manda esta mídia; fluxos e respostas rápidas podem usá-la.")}>
                  {t("Fora da IA")}
                </Badge>
              )}
              <Badge data-testid="midia-situacao" variant={selo.variant}>{t(selo.texto)}</Badge>
            </span>
          </span>
        </span>
      }
    >
        {(item.when_to_use || item.tags.length > 0) && (
          <div className="flex flex-col gap-1">
            {item.when_to_use && <p className="text-sm text-muted-foreground">{item.when_to_use}</p>}
            {item.tags.length > 0 && <p className="text-xs text-muted-foreground">{item.tags.join(", ")}</p>}
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          {t("Arquivo A e Arquivo B são duas versões da mesma mídia: cada paciente recebe sempre a mesma. Uma só já basta.")}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["A", "B"] as const).map((chave) => {
            const v = item.variantes.find((x) => x.key === chave);
            return (
              <div key={chave} className="flex flex-col gap-2">
                <Label htmlFor={`midia-arquivo-${chave}-${item.id}`}>{t("Arquivo")} {chave}</Label>
                {v &&
                  (v.url === null ? (
                    <p className="text-xs text-muted-foreground">{t("Pré-visualização indisponível")}</p>
                  ) : v.mime.startsWith("video/") ? (
                    <video src={v.url} controls preload="metadata" className="max-h-48 rounded-md border border-border" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- URL assinada do Storage, sem otimizador
                    <img src={v.url} alt={`${item.title} ${chave}`} loading="lazy" className="max-h-48 rounded-md border border-border object-contain" />
                  ))}
                <Input
                  id={`midia-arquivo-${chave}-${item.id}`}
                  data-testid={`midia-arquivo-${chave}`}
                  type="file"
                  accept={ACEITA}
                  disabled={subir.isPending || remover.isPending}
                  onChange={(e) => {
                    const alvo = e.currentTarget;
                    void enviar(chave, alvo.files?.[0]).finally(() => {
                      alvo.value = "";
                    });
                  }}
                />
                {v && (
                  <Button variant="outline" size="sm" className="self-start" disabled={subir.isPending || remover.isPending} onClick={() => setTirando(chave)}>
                    {t("Tirar este arquivo")}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
        <ConfirmarNaTela
          aberto={tirando !== null}
          onAbertoChange={(v) => !v && setTirando(null)}
          titulo={`${t("Tirar o")} ${t("Arquivo")} ${tirando ?? ""}?`}
          descricao={t("A IA deixa de enviar este arquivo. Para voltar, é preciso subir de novo.")}
          acao={t("Tirar este arquivo")}
          destrutiva
          onConfirmar={() => tirando && void tirar(tirando)}
        />
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}

        {item.contains_person && (
          <TermoDaMidia key={`${item.id}|${item.consent_signed_at}|${item.consent_revoked_at}`} item={item} />
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            data-testid="midia-editar"
            onClick={() => {
              setErroEdicao(null);
              setEdicao({ title: item.title, when: item.when_to_use ?? "", tags: item.tags.join(", "), pessoa: item.contains_person, ia: item.offered_to_ai });
            }}
          >
            {t("Editar")}
          </Button>
          <Button variant="outline" size="sm" data-testid="midia-apagar" disabled={apagar.isPending} onClick={() => void apagarItem()}>
            {t("Apagar mídia")}
          </Button>
        </div>
      <Dialog open={edicao !== null} onOpenChange={(aberto) => !aberto && setEdicao(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Editar mídia")}</DialogTitle>
          </DialogHeader>
          {edicao && <CamposDaMidia valor={edicao} onChange={setEdicao} erro={erroEdicao} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEdicao(null)}>{t("Cancelar")}</Button>
            <Button data-testid="midia-editar-salvar" onClick={() => void salvarEdicao()} disabled={editar.isPending || !edicao?.title.trim()}>{t("Salvar")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sanfona>
  );
}
