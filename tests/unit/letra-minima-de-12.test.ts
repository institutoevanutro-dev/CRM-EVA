/**
 * NADA ABAIXO DE 12 px NA TELA.
 *
 * A varredura visual de 01/12/2026 contou 12 tamanhos de letra no produto, de
 * 10 a 30 px, com 10 e 11 px no quadro do funil, na Agenda, na linha do tempo
 * do negócio e nas conversas. O piso passou a ser 12 px (`text-xs`): quem
 * precisa de um texto menor do que isso precisa, na verdade, de menos texto.
 *
 * A cerca lê a FONTE de `app/` e `components/` e reprova as três grafias em
 * que uma letra pequena entra:
 *
 *   - `text-[10px]`, `text-[0.7rem]` (tamanho arbitrário do Tailwind);
 *   - `fontSize: 11`, `fontSize="11px"` (estilo em linha e eixo de gráfico);
 *   - `font-size: 10px` no CSS do tema.
 *
 * FORA do alcance, de propósito: `lib/` (os PDFs medem em pontos de papel, não
 * em pixel de tela) e `app/design/` (a vitrine do design system, que não é tela
 * do produto).
 *
 * O PAINEL DO CONTATO, nas Conversas, é onde se lê e se edita: ali o que se
 * preenche (campo de texto, seleção) e o telefone vão em 14 px, o tamanho padrão
 * dos campos do produto; rótulo e texto de apoio ficam em 12.
 *
 * O tamanho que a tela de verdade pinta é medido no navegador, na prova do PR;
 * esta cerca impede a letra pequena de voltar.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const raiz = process.cwd();
const PISO = 12;

/**
 * LETRA DENTRO DE BOLINHA: iniciais de avatar e o sinal do passo. Não é texto
 * de leitura, e 12 px não cabe numa bolinha de 16 px. arquivo → quantas.
 *
 * A lista SÓ ENCOLHE: a conta é exata, então quem tirar uma letra pequena daqui
 * tira também a linha, e quem puser uma nova em qualquer arquivo reprova.
 */
const BOLINHAS: Readonly<Record<string, number>> = {
  // Iniciais do responsável: bolinha de 16 px (8 px) e de 24 px (10 px), duas variantes.
  "components/kanban/OwnerBadge.tsx": 4,
  // Iniciais na bolinha de 24 px da Agenda.
  "components/agenda/AvatarDaPessoa.tsx": 1,
  // O sinal do passo, numa bolinha de 16 px.
  "app/onboarding/done/_client.tsx": 1,
};

/** O nome da clínica sob a marca, no menu: assinatura do contrato visual comum, não texto de leitura. */
const PAPEIS_DO_TEMA_ABAIXO_DO_PISO = ["nome-da-clinica"];

function arquivosDeTela(dir: string): string[] {
  return readdirSync(join(raiz, dir), { withFileTypes: true }).flatMap((e) => {
    const caminho = `${dir}/${e.name}`;
    if (e.isDirectory()) return caminho === "app/design" ? [] : arquivosDeTela(caminho);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [caminho] : [];
  });
}

const emPx = (n: string, unidade: string | undefined) => Number(n) * (unidade === "rem" || unidade === "em" ? 16 : 1);

/** Quantas letras abaixo do piso a fonte escreve, em qualquer das grafias. */
function letrasPequenas(fonte: string): number {
  const grafias = /text-\[(\d+(?:\.\d+)?)(px|rem|em)\]|fontSize\s*[:=]\s*\{?\s*["'`]?(\d+(?:\.\d+)?)(px|rem|em)?/g;
  return [...fonte.matchAll(grafias)].filter((m) => emPx(m[1] ?? m[3] ?? "", m[2] ?? m[4]) < PISO).length;
}

describe("nada abaixo de 12 px na tela", () => {
  it("⭐ nenhuma tela escreve letra menor que o piso, fora as bolinhas declaradas", () => {
    const achadas: Record<string, number> = {};
    for (const arquivo of [...arquivosDeTela("app"), ...arquivosDeTela("components")]) {
      const n = letrasPequenas(readFileSync(join(raiz, arquivo), "utf8"));
      if (n > 0) achadas[relative(raiz, join(raiz, arquivo))] = n;
    }
    expect(achadas).toEqual(BOLINHAS);
  });

  it("no CSS do tema, só a assinatura da clínica fica abaixo do piso", () => {
    const tema = readFileSync(join(raiz, "app/globals.css"), "utf8");
    const pequenos = [...tema.matchAll(/@utility\s+([\w-]+)\s*\{[^}]*?font-size:\s*(\d+(?:\.\d+)?)(px|rem)/g)]
      .filter((m) => emPx(m[2] ?? "", m[3]) < PISO)
      .map((m) => m[1]);
    expect(pequenos).toEqual(PAPEIS_DO_TEMA_ABAIXO_DO_PISO);
    // Fora de `@utility` não há letra pequena nenhuma: a conta do arquivo inteiro é a mesma.
    const noArquivo = [...tema.matchAll(/font-size:\s*(\d+(?:\.\d+)?)(px|rem)\b/g)].filter(
      (m) => emPx(m[1] ?? "", m[2]) < PISO,
    );
    expect(noArquivo).toHaveLength(PAPEIS_DO_TEMA_ABAIXO_DO_PISO.length);
  });

  it("a régua pega as três grafias (e não pega o que está no piso)", () => {
    expect(letrasPequenas('className="text-[10px]"')).toBe(1);
    expect(letrasPequenas('className="text-[0.7rem]"')).toBe(1);
    expect(letrasPequenas("tick={{ fontSize: 11 }}")).toBe(1);
    expect(letrasPequenas('fontSize="11px"')).toBe(1);
    expect(letrasPequenas('className="text-xs text-[13px]" style={{ fontSize: "0.75rem" }} tick={{ fontSize: 12 }}')).toBe(0);
  });

  it("no painel do contato, campo e telefone não são escritos em 12 px", () => {
    const caminho = "components/inbox/CRMSidePanel.tsx";
    const fonte = readFileSync(join(raiz, caminho), "utf8");
    const arvore = ts.createSourceFile(caminho, fonte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const CAMPOS = new Set(["input", "textarea", "Input", "Textarea", "SelectTrigger", "SelectItem"]);
    const pequenos: string[] = [];
    let campos = 0;
    const visitar = (no: ts.Node): void => {
      if ((ts.isJsxOpeningElement(no) || ts.isJsxSelfClosingElement(no)) && CAMPOS.has(no.tagName.getText())) {
        campos += 1;
        if (/\btext-xs\b/.test(no.getText())) pequenos.push(no.tagName.getText());
      }
      ts.forEachChild(no, visitar);
    };
    visitar(arvore);
    // Sem isto, um painel reescrito sem campo nenhum passaria por falta de assunto.
    expect(campos).toBeGreaterThanOrEqual(3);
    expect(pequenos).toEqual([]);

    const telefone = fonte.split("\n").find((l) => l.includes("telefoneLegivel(contact.phone_number)"));
    expect(telefone).toBeDefined();
    expect(telefone).not.toMatch(/\btext-xs\b/);
  });
});
