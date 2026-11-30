/**
 * O aviso "quantas mídias a IA vê" da Biblioteca (migration 0445).
 *
 * O turno põe no prompt só as mídias prontas e oferecidas à IA, até
 * LIMITE_DE_MIDIAS_NA_CONVERSA, em ordem de título. Antes, o que passava do
 * teto sumia sem aviso; a tela agora conta quantas ficaram de fora.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/ai/useMidias", () => ({}));

import type { MidiaItem } from "@/hooks/ai/useMidias";
import { LIMITE_DE_MIDIAS_NA_CONVERSA } from "@/lib/midias/esquemas";
import { VistasPelaIA } from "./_client";

const item = (n: number, o: Partial<MidiaItem> = {}): MidiaItem => ({
  id: `i${n}`,
  title: `Item ${n}`,
  when_to_use: null,
  tags: [],
  contains_person: false,
  offered_to_ai: true,
  consent_subject: null,
  consent_scope: null,
  consent_signed_at: null,
  consent_expires_at: null,
  consent_revoked_at: null,
  situacao: "pronta",
  variantes: [],
  ...o,
});

describe("VistasPelaIA", () => {
  it("conta só as prontas oferecidas à IA e não avisa corte quando cabem", () => {
    render(
      <VistasPelaIA
        itens={[item(1), item(2), item(3, { offered_to_ai: false }), item(4, { situacao: "sem_termo" })]}
      />,
    );
    expect(screen.getByTestId("midias-vistas-pela-ia")).toHaveTextContent("A IA pode escolher entre 2 mídias prontas na conversa.");
    expect(screen.queryByTestId("midias-fora-do-limite")).toBeNull();
  });

  it("além do limite, diz quantas ficaram de fora — item fora da IA não entra na conta", () => {
    const itens = [
      ...Array.from({ length: LIMITE_DE_MIDIAS_NA_CONVERSA + 2 }, (_, i) => item(i)),
      ...Array.from({ length: 26 }, (_, i) => item(1000 + i, { offered_to_ai: false })),
    ];
    render(<VistasPelaIA itens={itens} />);
    expect(screen.getByTestId("midias-vistas-pela-ia")).toHaveTextContent(`entre ${LIMITE_DE_MIDIAS_NA_CONVERSA} mídias`);
    expect(screen.getByTestId("midias-fora-do-limite")).toHaveTextContent(
      `2 mídias prontas ficaram de fora: a IA vê só as ${LIMITE_DE_MIDIAS_NA_CONVERSA} primeiras`,
    );
  });
});
