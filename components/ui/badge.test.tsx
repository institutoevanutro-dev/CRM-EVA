import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge } from "./badge";

describe("Badge", () => {
  // O selo vive dentro de frase: no resumo da sanfona, em botão, em parágrafo.
  // Como `<div>` ele era HTML inválido nesses três lugares; o desenho não
  // depende da etiqueta (vem do `inline-flex`).
  it("é conteúdo de frase (span), não bloco", () => {
    render(<Badge>Pronta</Badge>);
    expect(screen.getByText("Pronta").tagName).toBe("SPAN");
  });
});
