"use client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/hooks/i18n/useT";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrosDaImportacao } from "@/components/importacao/ErrosDaImportacao";
import { ProgressoDosLotes } from "@/components/importacao/ProgressoDosLotes";
import { useImportContacts, type ImportContactsResult } from "@/hooks/contacts/useImportContacts";
import {
  enviarEmLotes,
  lerPlanilhaEmLotes,
  linhaNaPlanilha,
  type PlanilhaEmLotes,
} from "@/lib/csv/lotes";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

const RESUMO_VAZIO: ImportContactsResult = {
  total_linhas: 0,
  imported: 0,
  skipped_duplicates: 0,
  errors: [],
  avisos: [],
};

/**
 * Diálogo de importação de contatos por CSV, de qualquer tamanho.
 *
 * A planilha é dividida em lotes no navegador (`lib/csv/lotes.ts`) e cada lote
 * vai numa requisição — a rota segue com o teto dela por requisição. O resumo
 * é a SOMA dos lotes, com as linhas de erro e de aviso na numeração da
 * planilha original.
 *
 * O resumo é mostrado NO diálogo (e não só em toast) porque erros por linha são
 * a parte que interessa — fechar sozinho esconderia o que o usuário veio
 * corrigir na planilha.
 *
 * Se um lote falha (rede, servidor), os anteriores já estão gravados: a tela diz
 * em que linha parou e oferece continuar dali. Continuar é seguro porque a rota
 * pula contato que já existe; os totais do lote que falhou é que ficam incertos.
 *
 * Portado do projeto original (DeskcommCRM, PR #5617 de rrfj10).
 */
export function ImportContactsDialog({ open, onOpenChange }: Props) {
  const t = useT();
  const { enviarLote, aoTerminar } = useImportContacts();
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelarRef = useRef(false);
  // `enviando` só liga dentro de rodar(), depois de ler e dividir o arquivo (até 50 MB):
  // sem esta trava, um duplo clique em Importar abria duas sequências de lotes em paralelo.
  const ocupadoRef = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [planilha, setPlanilha] = useState<PlanilhaEmLotes | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [resultadoIncerto, setResultadoIncerto] = useState(false);
  const [lotesFeitos, setLotesFeitos] = useState(0);
  const [resumo, setResumo] = useState<ImportContactsResult | null>(null);
  const [parada, setParada] = useState<{
    lote: number;
    motivo: string;
    cancelado: boolean;
    recusado: boolean;
  } | null>(null);

  function reset() {
    setFile(null);
    setPlanilha(null);
    setResumo(null);
    setParada(null);
    setLotesFeitos(0);
    setResultadoIncerto(false);
  }

  async function rodar(alvo: PlanilhaEmLotes, aPartirDe: number, base: ImportContactsResult) {
    setEnviando(true);
    setParada(null);
    cancelarRef.current = false;
    let acumulado = base;
    const desfecho = await enviarEmLotes(alvo.lotes, (lote) => enviarLote(lote.texto), {
      aPartirDe,
      cancelado: () => cancelarRef.current,
      aoConcluirLote: (i, r) => {
        const lote = alvo.lotes[i]!;
        const naPlanilha = (e: { linha: number; motivo: string }) => ({
          linha: linhaNaPlanilha(lote, e.linha),
          motivo: e.motivo,
        });
        acumulado = {
          total_linhas: acumulado.total_linhas + r.total_linhas,
          imported: acumulado.imported + r.imported,
          skipped_duplicates: acumulado.skipped_duplicates + r.skipped_duplicates,
          errors: [...acumulado.errors, ...r.errors.map(naPlanilha)],
          avisos: [...acumulado.avisos, ...(r.avisos ?? []).map(naPlanilha)],
        };
        setResumo(acumulado);
        setLotesFeitos(i + 1);
      },
    });
    setEnviando(false);
    setResumo(acumulado);
    aoTerminar();

    if (desfecho.parouNoLote !== undefined) {
      const recusado = desfecho.recusado === true;
      const cancelado = desfecho.cancelado === true;
      setParada({
        lote: desfecho.parouNoLote,
        motivo: desfecho.motivo ? t(desfecho.motivo) : "",
        cancelado,
        recusado,
      });
      // A rota que RECUSOU respondeu: nada ficou sem confirmação. Rede e
      // servidor caído, sim: o lote pode ter entrado em parte.
      if (!recusado && !cancelado) setResultadoIncerto(true);
      if (recusado) {
        toast.error(desfecho.motivo ? t(desfecho.motivo) : t("Não foi possível importar o arquivo."));
      } else if (!cancelado) {
        toast.error(t("A importação parou no meio. Os lotes anteriores já foram gravados."));
      }
      return;
    }
    if (acumulado.imported > 0) toast.success(`${acumulado.imported} ${t("contato(s) importado(s)")}`);
    if (acumulado.errors.length > 0) toast.warning(`${acumulado.errors.length} ${t("linha(s) com problema")}`);
    if (acumulado.avisos.length > 0) toast.warning(`${acumulado.avisos.length} ${t("importado(s) sem CPF")}`);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || enviando || ocupadoRef.current) return;
    ocupadoRef.current = true;
    try {
      const lida = await lerPlanilhaEmLotes(file);
      if ("erro" in lida) {
        toast.error(t(lida.erro) + (lida.complemento ?? ""));
        return;
      }
      setPlanilha(lida);
      setLotesFeitos(0);
      await rodar(lida, 0, RESUMO_VAZIO);
    } finally {
      ocupadoRef.current = false;
    }
  }

  const primeiraLinhaPendente =
    planilha && parada ? (planilha.lotes[parada.lote]?.linhasOriginais[0] ?? null) : null;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        // Fechar no meio esconderia o progresso de um envio que continua: use Parar.
        if (!v && enviando) return;
        if (!v) reset();
        onOpenChange(v);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Importar contatos de planilha")}</DialogTitle>
          <DialogDescription>
            {t(
              "Envie um arquivo .csv com cabeçalho — colunas reconhecidas: nome, telefone, email, cpf, nascimento, tags. Excel: use “Salvar como” → “CSV UTF-8”. Planilhas grandes são enviadas em lotes de 500 linhas, automaticamente.",
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          {!resumo && !enviando && (
            <>
              <div className="space-y-2">
                <Label htmlFor="csv-file">{t("Arquivo CSV")}</Label>
                <Input
                  id="csv-file"
                  ref={inputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                {file && (
                  <p className="text-xs text-muted-foreground">
                    {file.name} · {(file.size / 1024).toFixed(1)} KB
                  </p>
                )}
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                  {t("Cancelar")}
                </Button>
                <Button type="submit" disabled={!file}>
                  {t("Importar")}
                </Button>
              </DialogFooter>
            </>
          )}

          {planilha && (enviando || resumo) && (
            <ProgressoDosLotes
              lotesFeitos={lotesFeitos}
              totalDeLotes={planilha.lotes.length}
              totalDeLinhas={planilha.totalDeLinhas}
              enviando={enviando}
            />
          )}

          {resumo && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 text-sm" data-testid="resumo-dos-contatos">
                <span className="rounded-md bg-surface px-2 py-1">
                  {resumo.total_linhas} {t("linha(s) lidas")}
                </span>
                <span className="rounded-md px-2 py-1 font-medium">
                  {resumo.imported} {t("importado(s)")}
                </span>
                {resumo.skipped_duplicates > 0 && (
                  <span className="rounded-md bg-surface px-2 py-1">
                    {resumo.skipped_duplicates} {t("já existente(s)")}
                  </span>
                )}
                {resumo.errors.length > 0 && (
                  <span className="rounded-md px-2 py-1 font-medium">
                    {resumo.errors.length} {t("com erro")}
                  </span>
                )}
                {resumo.avisos.length > 0 && (
                  <span className="rounded-md px-2 py-1 font-medium">
                    {resumo.avisos.length} {t("importado(s) sem CPF")}
                  </span>
                )}
              </div>

              {parada && !enviando && (
                <p
                  role="alert"
                  className="rounded-md bg-destructive/10 p-2 text-xs font-medium text-destructive"
                >
                  {parada.recusado ? (
                    <>
                      {parada.motivo}
                      {parada.lote > 0 && primeiraLinhaPendente !== null
                        ? ` ${t("Recusado a partir da linha")} ${primeiraLinhaPendente}; ${t("as linhas anteriores já foram gravadas.")}`
                        : null}
                    </>
                  ) : (
                    <>
                      {parada.cancelado ? t("Importação interrompida.") : t("A importação parou no meio.")}{" "}
                      {primeiraLinhaPendente !== null &&
                        `${t(parada.cancelado ? "Ainda não enviadas: a partir da linha" : "A importação parou a partir da linha")} ${primeiraLinhaPendente}.`}{" "}
                      {parada.motivo}
                    </>
                  )}
                </p>
              )}

              {resultadoIncerto && (
                <p role="status" className="text-sm">
                  {t(
                    "Um lote ficou sem confirmação. Os totais de importados e já existentes podem não refletir o que foi gravado antes da falha. Confira os contatos antes de continuar.",
                  )}
                </p>
              )}

              {resumo.avisos.length > 0 && (
                <div
                  data-testid="import-avisos"
                  className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-border p-2 text-sm"
                >
                  {resumo.avisos.map((aviso) => (
                    <p key={`${aviso.linha}-${aviso.motivo}`}>
                      {t("Linha")} {aviso.linha}: {aviso.motivo}
                    </p>
                  ))}
                </div>
              )}

              <ErrosDaImportacao erros={resumo.errors} />

              {!enviando && (
                // Três botões em linha passam de 462px: sem quebrar, o diálogo rolava 22px de lado.
                <DialogFooter className="flex-wrap gap-2 sm:space-x-0">
                  {parada && planilha && !parada.recusado ? (
                    <Button type="button" onClick={() => void rodar(planilha, parada.lote, resumo)}>
                      {t("Continuar de onde parou")}
                    </Button>
                  ) : null}
                  <Button type="button" variant="ghost" onClick={reset}>
                    {t("Importar outro arquivo")}
                  </Button>
                  <Button type="button" onClick={() => onOpenChange(false)}>
                    {t("Concluir")}
                  </Button>
                </DialogFooter>
              )}
            </div>
          )}

          {enviando && (
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  cancelarRef.current = true;
                }}
              >
                {t("Parar depois deste lote")}
              </Button>
            </DialogFooter>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
