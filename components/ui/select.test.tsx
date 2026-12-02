/**
 * O seletor compartilhado não devolve "escolha vazia" que ninguém fez.
 *
 * Dentro de um `<form>`, o Radix mantém um `<select>` oculto e, quando o valor
 * muda, grava nele e dispara `change`. Se o valor chega no MESMO instante das
 * opções (dado que veio da rede), o `<select>` oculto ainda não tem a `<option>`,
 * o navegador zera o valor e o `change` sobe como `onValueChange("")`. A tela
 * guarda o vazio e o filtro fica em branco — medido no Painel do funil, onde a
 * caixa "Funil" abria sem texto com quatro funis disponíveis.
 */
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

// Polyfills que o Radix Select exige e o jsdom não tem.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const FUNIS = [
  { id: "funil-a", nome: "Funil principal" },
  { id: "funil-b", nome: "Retornos" },
];

/** O formato do Painel do funil: o valor em vigor vem da resposta, junto com as opções. */
function Filtro({ aoMudar }: { aoMudar: (valor: string) => void }) {
  const [funis, setFunis] = useState<typeof FUNIS>([]);
  const [escolhido, setEscolhido] = useState<string>();
  return (
    <form>
      <button type="button" onClick={() => setFunis(FUNIS)}>
        a resposta chegou
      </button>
      <Select
        value={escolhido ?? funis[0]?.id ?? ""}
        onValueChange={(valor) => {
          aoMudar(valor);
          setEscolhido(valor);
        }}
      >
        <SelectTrigger aria-label="Funil">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {funis.map((f) => (
            <SelectItem key={f.id} value={f.id}>
              {f.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </form>
  );
}

describe("Select dentro de formulário", () => {
  it("valor que chega junto com as opções aparece, e não volta como escolha vazia", async () => {
    const aoMudar = vi.fn();
    render(<Filtro aoMudar={aoMudar} />);

    fireEvent.click(screen.getByText("a resposta chegou"));

    await waitFor(() => expect(screen.getByLabelText("Funil").textContent).toContain("Funil principal"));
    expect(aoMudar).not.toHaveBeenCalledWith("");
  });
});
