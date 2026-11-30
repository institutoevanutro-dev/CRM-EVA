/**
 * O controle do horário próprio do fluxo (0444). O que ele promete: desligado,
 * o fluxo segue o horário da organização (e a tela diz qual é); ligado, a
 * primeira faixa começa igual ao da organização e "Adicionar faixa" oferece os
 * dias que sobraram, o dia inteiro — o caso do pedido (fim de semana livre).
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { HorarioDoFluxoControl, resumoDasFaixas } from "./HorarioDoFluxoControl";

const mutate = vi.fn();
vi.mock("@/hooks/followup/useFollowupFlow", () => ({
  useUpdateSendWindow: () => ({ mutate, isPending: false }),
}));

const ORG = { dias: [1, 2, 3, 4, 5], intervalos: [{ inicio: "09:00", fim: "20:00" }] };

describe("HorarioDoFluxoControl", () => {
  it("desligado diz que segue o horário da organização, com o horário", async () => {
    render(<HorarioDoFluxoControl flowId="f1" sendWindow={null} horarioDaOrganizacao={ORG} />);
    expect(screen.getByTestId("horario-do-fluxo-button")).toHaveTextContent("Horário: da organização");
    await userEvent.click(screen.getByTestId("horario-do-fluxo-button"));
    expect(screen.getByText(/Segue o horário da organização: Seg a Sex 09:00–20:00/)).toBeInTheDocument();
  });

  it("ligar + adicionar faixa salva dias úteis da organização e fim de semana o dia inteiro", async () => {
    mutate.mockClear();
    render(<HorarioDoFluxoControl flowId="f1" sendWindow={null} horarioDaOrganizacao={ORG} />);
    await userEvent.click(screen.getByTestId("horario-do-fluxo-button"));
    await userEvent.click(screen.getByRole("switch", { name: "Horário próprio deste fluxo" }));
    await userEvent.click(screen.getByTestId("horario-do-fluxo-adicionar"));
    expect(screen.getAllByTestId("horario-do-fluxo-faixa")).toHaveLength(2);
    await userEvent.click(screen.getByTestId("horario-do-fluxo-save"));
    expect(mutate).toHaveBeenCalledWith(
      {
        faixas: [
          { dias: [1, 2, 3, 4, 5], intervalos: [{ inicio: "09:00", fim: "20:00" }] },
          { dias: [0, 6], intervalos: [{ inicio: "00:00", fim: "23:59" }] },
        ],
      },
      expect.anything(),
    );
  });

  it("faixa sem dia não salva", async () => {
    mutate.mockClear();
    render(<HorarioDoFluxoControl flowId="f1" sendWindow={null} horarioDaOrganizacao={null} />);
    await userEvent.click(screen.getByTestId("horario-do-fluxo-button"));
    await userEvent.click(screen.getByRole("switch", { name: "Horário próprio deste fluxo" }));
    for (const dia of ["Seg", "Ter", "Qua", "Qui", "Sex"]) await userEvent.click(screen.getByRole("button", { name: dia }));
    expect(screen.getByText("Escolha pelo menos um dia em cada faixa.")).toBeInTheDocument();
    expect(screen.getByTestId("horario-do-fluxo-save")).toBeDisabled();
  });

  it("resumo lê o fim de semana na ordem em que se fala", () => {
    expect(resumoDasFaixas([{ dias: [0, 6], inicio: "00:00", fim: "23:59" }])).toBe("Sáb, Dom 00:00–23:59");
  });
});

describe("HorarioDoFluxoControl com valor ilegível no banco", () => {
  it("não quebra a tela: abre como 'da organização' e deixa salvar o conserto", async () => {
    mutate.mockClear();
    render(<HorarioDoFluxoControl flowId="f1" sendWindow={{ faixas: "quebrado" }} horarioDaOrganizacao={ORG} />);
    expect(screen.getByTestId("horario-do-fluxo-button")).toHaveTextContent("Horário: da organização");
    await userEvent.click(screen.getByTestId("horario-do-fluxo-button"));
    await userEvent.click(screen.getByTestId("horario-do-fluxo-save"));
    expect(mutate).toHaveBeenCalledWith(null, expect.anything());
  });
});
