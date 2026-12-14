/**
 * O CAMPO CONDICIONAL SOME DA TELA E O VALOR GRAVADO FICA (issue #2728).
 *
 * Este é o ponto de renderização EM SI: `CustomFieldsEditor` é o único
 * renderizador de campos personalizados que existe — a ficha do contato
 * (`EditContactDialog`), o painel do CRM na inbox (`CRMSidePanel`), o dossiê e
 * o diálogo de edição de lead (`LeadDossier` → `LeadFieldsForm`) passam todos
 * por ele. Esconder aqui é esconder nos quatro.
 *
 * O que reprova sem o conserto:
 *
 *   1. o import de `@/lib/schemas/mostrar-quando` falha (módulo não existe);
 *   2. sem filtro, `queryByLabelText` acha o campo condicional mesmo com a
 *      condição fora;
 *   3. um filtro que "conserta" limpando o valor — `registro` teria de voltar
 *      sem a chave, e é justamente o contrário: esconder não é limpar.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CustomFieldsEditor, type CustomFieldDef } from "./CustomFieldsEditor";

vi.mock("@/hooks/auth/AuthProvider", () => ({
  useActiveOrg: () => ({ country: "BR" }),
}));
vi.mock("@/hooks/i18n/useT", () => ({
  useT: () => (texto: string) => texto,
}));

afterEach(cleanup);

const CAMPOS: CustomFieldDef[] = [
  { key: "tipo_servico", label: "Tipo de serviço", type: "text" },
  {
    key: "outro_servico",
    label: "Outro serviço (qual?)",
    type: "text",
    mostrar_quando: { campo: "tipo_servico", contem: "Outro" },
  },
];

describe("CustomFieldsEditor — campos com mostrar_quando", () => {
  it("condição não atendida: o campo não aparece e o registro mantém o valor gravado", () => {
    const registro: Record<string, unknown> = {
      tipo_servico: "Limpeza",
      outro_servico: "Piscina",
    };

    render(
      <CustomFieldsEditor
        fields={CAMPOS}
        value={registro}
        onChange={vi.fn()}
        mode="contact"
      />,
    );

    // O campo condicional some da tela…
    expect(screen.queryByLabelText("Outro serviço (qual?)")).toBeNull();
    // …e o que dispara a condição continua lá (controle).
    expect(screen.getByLabelText("Tipo de serviço")).toBeTruthy();

    // Esconder não é limpar: ninguém mexeu no objeto de valores.
    expect(registro).toEqual({ tipo_servico: "Limpeza", outro_servico: "Piscina" });
  });

  it("condição atendida: o campo aparece com o valor que já estava gravado", () => {
    const registro: Record<string, unknown> = {
      tipo_servico: "Outro (especifique)",
      outro_servico: "Piscina",
    };

    render(
      <CustomFieldsEditor
        fields={CAMPOS}
        value={registro}
        onChange={vi.fn()}
        mode="contact"
      />,
    );

    const campo = screen.getByLabelText("Outro serviço (qual?)") as HTMLInputElement;
    expect(campo.value).toBe("Piscina");
    expect(registro).toEqual({
      tipo_servico: "Outro (especifique)",
      outro_servico: "Piscina",
    });
  });

  it("sem condição nenhuma, os campos seguem aparecendo como sempre (controle)", () => {
    render(
      <CustomFieldsEditor
        fields={[{ key: "segmento", label: "Segmento", type: "text" }]}
        value={{}}
        onChange={vi.fn()}
        mode="lead"
      />,
    );
    expect(screen.getByLabelText("Segmento")).toBeTruthy();
  });
});

/**
 * CAMPO LARGO NÃO PODE CRIAR UMA SEGUNDA COLUNA.
 *
 * O texto longo e o sim/não ocupam a linha inteira da grade. Enquanto pediam
 * "duas colunas" (`col-span-2`), a grade de UMA coluna do painel do contato das
 * Conversas (`md:grid-cols-1`) ganhava uma segunda coluna de brinde, e todos os
 * outros campos se espremiam nela: medido em 1440 px, trilhas de 31 e 192 px
 * numa grade de 235 (0 e 223 no WebKit), com rótulo em cima de rótulo. "A linha inteira"
 * (`col-span-full`) dá o mesmo resultado na grade de duas colunas e não cria
 * coluna na de uma.
 *
 * O jsdom não calcula grade, então a guarda daqui é a classe. A medida de
 * verdade (uma trilha só, nenhum campo em cima do outro) está no PR que trouxe
 * este teste, em Chromium, WebKit e Safari.
 */
describe("CustomFieldsEditor — campo largo ocupa a linha inteira, não duas colunas", () => {
  it.each(["textarea", "boolean"] as const)("%s", (type) => {
    render(
      <CustomFieldsEditor
        fields={[{ key: "largo", label: "Campo largo", type }]}
        value={{}}
        onChange={vi.fn()}
        mode="lead"
      />,
    );
    const caixa = screen.getByText("Campo largo").closest("div")!;
    expect(caixa.className).toContain("md:col-span-full");
    expect(caixa.className).not.toContain("col-span-2");
  });
});

describe("CustomFieldsEditor — campo numérico aceita string numérica gravada", () => {
  const CAMPOS_NUM: CustomFieldDef[] = [
    { key: "convidados", label: "Convidados aprox.", type: "number" },
  ];

  it("exibe valor gravado como string numérica (ex.: de agente IA ou webhook)", () => {
    render(
      <CustomFieldsEditor
        mode="lead"
        fields={CAMPOS_NUM}
        value={{ convidados: "20" }}
        onChange={vi.fn()}
      />,
    );
    const input = screen.getByLabelText("Convidados aprox.") as HTMLInputElement;
    expect(input.value).toBe("20");
  });

  it("exibe zero e decimais com espaços, e mantém vazio para texto não numérico", () => {
    const { rerender } = render(
      <CustomFieldsEditor
        mode="lead"
        fields={CAMPOS_NUM}
        value={{ convidados: "0" }}
        onChange={vi.fn()}
      />,
    );
    expect((screen.getByLabelText("Convidados aprox.") as HTMLInputElement).value).toBe("0");

    rerender(
      <CustomFieldsEditor
        mode="lead"
        fields={CAMPOS_NUM}
        value={{ convidados: " 3.5 " }}
        onChange={vi.fn()}
      />,
    );
    expect((screen.getByLabelText("Convidados aprox.") as HTMLInputElement).value).toBe("3.5");

    rerender(
      <CustomFieldsEditor
        mode="lead"
        fields={CAMPOS_NUM}
        value={{ convidados: "vinte" }}
        onChange={vi.fn()}
      />,
    );
    expect((screen.getByLabelText("Convidados aprox.") as HTMLInputElement).value).toBe("");

    rerender(
      <CustomFieldsEditor
        mode="lead"
        fields={CAMPOS_NUM}
        value={{ convidados: "   " }}
        onChange={vi.fn()}
      />,
    );
    expect((screen.getByLabelText("Convidados aprox.") as HTMLInputElement).value).toBe("");
  });

  it("continua gravando number puro ao editar e null ao limpar", () => {
    const onChange = vi.fn();
    render(
      <CustomFieldsEditor
        mode="lead"
        fields={CAMPOS_NUM}
        value={{ convidados: "20" }}
        onChange={onChange}
      />,
    );
    const input = screen.getByLabelText("Convidados aprox.");
    fireEvent.change(input, { target: { value: "25" } });
    expect(onChange).toHaveBeenCalledWith({ convidados: 25 });

    fireEvent.change(input, { target: { value: "" } });
    expect(onChange).toHaveBeenCalledWith({ convidados: null });
  });
});
