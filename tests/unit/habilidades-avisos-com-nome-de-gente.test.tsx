/**
 * Ressalvas da revisão do #713, na tela de Habilidades:
 *
 *  - os avisos de instalar, desinstalar e enviar mostravam o IDENTIFICADOR
 *    ("objecao-preco") logo depois de a lista mostrar o nome de gente;
 *  - o identificador da habilidade que a clínica enviou passava pelo tradutor,
 *    como se fosse texto do sistema.
 *
 * O tradutor de mentira prefixa `ES:`, para se ver o que passou por ele.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const avisos = vi.hoisted(() => ({ success: vi.fn() }));
vi.mock("sonner", () => ({ toast: avisos }));
vi.mock("@/components/feedback/ApiErrorToast", () => ({ showApiError: vi.fn() }));
vi.mock("@/hooks/auth/AuthProvider", () => ({ usePermission: () => true }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (chave: string) => `ES:${chave}` }));
vi.mock("@/hooks/i18n/useLocaleDeData", () => ({ useTagDeIdioma: () => "pt-BR" }));
vi.mock("@/components/inbox/ConfirmarNaTela", () => ({
  ConfirmarNaTela: (p: { aberto: boolean; titulo: string; onConfirmar: () => void }) =>
    p.aberto ? (
      <div>
        <p data-testid="titulo-da-confirmacao">{p.titulo}</p>
        <button type="button" onClick={p.onConfirmar}>
          confirmar
        </button>
      </div>
    ) : null,
}));

/** As três gravações dão certo na hora: o que se mede é o aviso que vem depois. */
type AoDarCerto = { onSuccess: (r: { data: { name: string } }) => void };
vi.mock("@/hooks/ai/useSkills", () => ({
  useSkills: (inicial: unknown) => ({ data: inicial }),
  useInstallSkill: () => ({ isPending: false, mutate: (name: string, o: AoDarCerto) => o.onSuccess({ data: { name } }) }),
  useUninstallSkill: () => ({ isPending: false, mutate: (name: string, o: AoDarCerto) => o.onSuccess({ data: { name } }) }),
  useImportSkill: () => ({
    isPending: false,
    mutate: (_arquivo: File, o: AoDarCerto) => o.onSuccess({ data: { name: "retorno-pos_consulta" } }),
  }),
}));

import { SkillsClient } from "@/app/app/ai/skills/_client";

const ESTADO = {
  installed: [
    {
      name: "retorno-pos_consulta",
      description: "",
      version_id: "v1",
      source: "manual" as const,
      updated_at: "2030-01-15T12:00:00Z",
    },
  ],
  catalog: [{ name: "objecao-preco", description: "" }],
};

const ultimoAviso = () => String(avisos.success.mock.calls.at(-1)?.[0] ?? "");

beforeEach(() => avisos.success.mockClear());
afterEach(cleanup);

describe("Habilidades: o nome que a pessoa lê", () => {
  it("o nome da habilidade que a clínica enviou NÃO passa pelo tradutor; o do catálogo passa", () => {
    render(<SkillsClient initialState={ESTADO} />);
    expect(screen.getByTitle("retorno-pos_consulta")).toHaveTextContent(/^Retorno pos consulta$/);
    expect(screen.getByTitle("objecao-preco")).toHaveTextContent(/^ES:Objeção de preço$/);
  });

  it("instalar avisa com o nome de gente, não com o identificador", () => {
    render(<SkillsClient initialState={ESTADO} />);
    fireEvent.click(screen.getByRole("button", { name: /Instalar/ }));
    expect(ultimoAviso()).toContain('"ES:Objeção de preço"');
    expect(ultimoAviso()).not.toContain("objecao-preco");
  });

  it("desinstalar pergunta e avisa com o nome de gente", () => {
    render(<SkillsClient initialState={ESTADO} />);
    fireEvent.click(screen.getByRole("button", { name: /Desinstalar/ }));
    expect(screen.getByTestId("titulo-da-confirmacao")).toHaveTextContent('"Retorno pos consulta"');
    fireEvent.click(screen.getByRole("button", { name: "confirmar" }));
    expect(ultimoAviso()).toContain('"Retorno pos consulta"');
    expect(ultimoAviso()).not.toContain("retorno-pos_consulta");
  });

  it("enviar um .zip avisa com o nome de gente", () => {
    const { container } = render(<SkillsClient initialState={ESTADO} />);
    const campo = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(campo, { target: { files: [new File(["zip"], "retorno.zip")] } });
    expect(ultimoAviso()).toContain('"Retorno pos consulta"');
  });
});
