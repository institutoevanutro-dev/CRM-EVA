"use client";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/i18n/useT";
import { neutralizarFormula } from "@/lib/csv/neutralizar-formula";

/** Quantas linhas de erro a tela desenha; o resto vai no arquivo para baixar. */
const MAXIMO_NA_TELA = 200;

/** O motivo pode citar a célula da planilha: sai sem virar fórmula ao abrir no Excel. */
function celula(v: string): string {
  const seguro = neutralizarFormula(v);
  return /[",\r\n;]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

/**
 * Linhas recusadas de uma importação. Com volume, a lista passa de milhares:
 * desenhar todas trava o diálogo, e ler todas na tela não é o gesto de quem
 * vai corrigir a planilha. A tela mostra as primeiras e oferece o CSV completo
 * (linha;motivo), que abre no Excel ao lado da planilha original.
 *
 * Portado do projeto original (DeskcommCRM, PR #5617 de rrfj10).
 */
export function ErrosDaImportacao({ erros }: { erros: Array<{ linha: number; motivo: string }> }) {
  const t = useT();
  if (erros.length === 0) return null;
  const ordenados = [...erros].sort((a, b) => a.linha - b.linha);

  function baixar() {
    const linhas = [
      `${t("Linha")};${t("Motivo")}`,
      ...ordenados.map((e) => `${e.linha};${celula(e.motivo)}`),
    ];
    // BOM: sem ele o Excel em português abre o UTF-8 como cp1252.
    const blob = new Blob(["\uFEFF" + linhas.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "linhas-com-erro.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-2" data-testid="erros-da-importacao">
      <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-border p-2 text-sm">
        {ordenados.slice(0, MAXIMO_NA_TELA).map((err) => (
          <p key={`${err.linha}-${err.motivo}`}>
            {t("Linha")} {err.linha}: {err.motivo}
          </p>
        ))}
        {ordenados.length > MAXIMO_NA_TELA && (
          <p className="text-xs text-muted-foreground">
            {t("e mais")} {ordenados.length - MAXIMO_NA_TELA} {t("— baixe a lista completa.")}
          </p>
        )}
      </div>
      <Button type="button" variant="outline" size="sm" onClick={baixar}>
        {t("Baixar linhas com erro (.csv)")}
      </Button>
    </div>
  );
}
