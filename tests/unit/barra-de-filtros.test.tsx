/**
 * UMA BARRA DE FILTROS, IGUAL EM TODA TELA.
 *
 * Eram sete jeitos de filtrar: rótulo em cima ou ao lado, lista do navegador ou
 * do sistema, campo de data cru, umas telas aplicando sozinhas e outras pedindo
 * "Aplicar". A regra agora é uma só, a que Contatos e o quadro do funil já
 * seguiam: uma caixa abaixo do título, cada filtro um botão "Nome: valor",
 * aplica sozinho, e "Limpar filtros" só existe quando há o que limpar.
 *
 *  1. a cerca: as seis telas usam a barra comum, sem `<select>` nem campo de
 *     data do navegador escritos à mão, sem "Aplicar"; "Atualizar" só no Meta
 *     Ads, onde cada leitura gasta a cota da plataforma;
 *  2. o componente: a caixa, o filtro "Nome: valor" e o período com "Outro
 *     período".
 *
 * Roda com: npx vitest run tests/unit/barra-de-filtros.test.tsx
 */
import { readFileSync } from "node:fs";
import { useState } from "react";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BarraDeFiltros,
  FiltroDeEscolha,
  FiltroDePeriodo,
  OUTRO_PERIODO,
} from "@/components/shell/BarraDeFiltros";

// O Select do Radix pede estas APIs do navegador, que o jsdom não tem.
window.HTMLElement.prototype.scrollIntoView = vi.fn();
window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
window.HTMLElement.prototype.setPointerCapture = vi.fn();
window.HTMLElement.prototype.releasePointerCapture = vi.fn();

afterEach(cleanup);

const TELAS: Record<string, string> = {
  Vendas: "components/relatorios/painel-de-vendas.tsx",
  "Painel do funil": "app/app/painel-do-funil/_components/PainelDoFunilClient.tsx",
  "Meta Ads": "app/app/ads/meta/_components/MetaAdsClient.tsx",
  Desempenho: "app/app/metrics/_components/MetricsClient.tsx",
  Campanhas: "app/app/campaigns/_client.tsx",
  Tarefas: "app/app/tasks/_components/TarefasClient.tsx",
};

describe("a cerca: as telas com filtro usam a barra comum", () => {
  it.each(Object.entries(TELAS))("%s", (_tela, caminho) => {
    const fonte = readFileSync(caminho, "utf8");
    expect(fonte, "usa a barra comum").toContain("<BarraDeFiltros");
    expect(fonte, "lista do navegador escrita à mão").not.toMatch(/<select\b/);
    expect(fonte, "campo de data escrito à mão").not.toMatch(/type="date"/);
    expect(fonte, "filtro aplica sozinho: sem botão Aplicar").not.toContain('t("Aplicar")');
  });

  it("só o Meta Ads tem Atualizar: lá cada leitura gasta a cota da plataforma", () => {
    for (const [tela, caminho] of Object.entries(TELAS)) {
      const temAtualizar = readFileSync(caminho, "utf8").includes('t("Atualizar")');
      expect(temAtualizar, tela).toBe(tela === "Meta Ads");
    }
  });
});

function escolher(filtro: string, opcao: string) {
  fireEvent.click(screen.getByRole("combobox", { name: filtro }));
  fireEvent.click(screen.getByRole("option", { name: opcao }));
}

describe("BarraDeFiltros", () => {
  it("é um grupo chamado Filtros, e Limpar filtros só existe quando há o que limpar", () => {
    const aoLimpar = vi.fn();
    const { rerender } = render(<BarraDeFiltros>conteúdo</BarraDeFiltros>);
    expect(screen.getByRole("group", { name: "Filtros" }).textContent).toContain("conteúdo");
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();

    rerender(<BarraDeFiltros aoLimpar={aoLimpar}>conteúdo</BarraDeFiltros>);
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(aoLimpar).toHaveBeenCalledTimes(1);
  });

  it("depois de limpar, o foco fica na barra: o botão some e o teclado não pode cair no vazio", () => {
    function Tela() {
      const [ligado, setLigado] = useState(true);
      return (
        <BarraDeFiltros aoLimpar={ligado ? () => setLigado(false) : undefined}>conteúdo</BarraDeFiltros>
      );
    }
    render(<Tela />);
    const botao = screen.getByRole("button", { name: "Limpar filtros" });
    botao.focus();
    fireEvent.click(botao);

    expect(screen.queryByRole("button", { name: "Limpar filtros" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "Filtros" }));
  });
});

describe("FiltroDeEscolha", () => {
  const OPCOES = [
    { valor: "aberta", rotulo: "Em aberto" },
    { valor: "feita", rotulo: "Concluída" },
  ];

  it("mostra Nome: valor, chama-se pelo nome e devolve a escolha", () => {
    const aoMudar = vi.fn();
    render(<FiltroDeEscolha rotulo="Situação" valor="aberta" aoMudar={aoMudar} opcoes={OPCOES} />);

    expect(screen.getByRole("combobox", { name: "Situação" }).textContent).toBe("Situação: Em aberto");
    escolher("Situação", "Concluída");
    expect(aoMudar).toHaveBeenCalledWith("feita");
  });

  it("com `todos`, o vazio é uma opção: aparece com esse nome e volta como vazio", () => {
    const aoMudar = vi.fn();
    const { rerender } = render(
      <FiltroDeEscolha rotulo="Situação" valor="" todos="Todas" aoMudar={aoMudar} opcoes={OPCOES} />,
    );
    expect(screen.getByRole("combobox", { name: "Situação" }).textContent).toBe("Situação: Todas");

    rerender(
      <FiltroDeEscolha rotulo="Situação" valor="feita" todos="Todas" aoMudar={aoMudar} opcoes={OPCOES} />,
    );
    escolher("Situação", "Todas");
    expect(aoMudar).toHaveBeenCalledWith("");
  });
});

describe("FiltroDePeriodo", () => {
  const ATALHOS = [
    { valor: "7", rotulo: "Últimos 7 dias" },
    { valor: "30", rotulo: "Últimos 30 dias" },
  ];
  const base = { opcoes: ATALHOS, de: "2026-11-01", ate: "2026-11-30" };

  it("com atalho, mostra só o botão; a escolha sobe para a tela", () => {
    const aoMudar = vi.fn();
    render(<FiltroDePeriodo {...base} valor="30" aoMudar={aoMudar} aoMudarDatas={vi.fn()} />);

    expect(screen.getByRole("combobox", { name: "Período" }).textContent).toBe(
      "Período: Últimos 30 dias",
    );
    expect(screen.queryByLabelText("Data inicial")).toBeNull();
    escolher("Período", "Outro período");
    expect(aoMudar).toHaveBeenCalledWith(OUTRO_PERIODO);
  });

  it("em Outro período, as duas datas aparecem e cada mudança sobe com o período inteiro", () => {
    const aoMudarDatas = vi.fn();
    render(
      <FiltroDePeriodo
        {...base}
        valor={OUTRO_PERIODO}
        aoMudar={vi.fn()}
        aoMudarDatas={aoMudarDatas}
        max="2026-12-02"
      />,
    );
    const de = screen.getByLabelText("Data inicial") as HTMLInputElement;
    const ate = screen.getByLabelText("Data final") as HTMLInputElement;
    expect([de.value, ate.value]).toEqual(["2026-11-01", "2026-11-30"]);
    // Uma data não passa da outra, e a final respeita o teto da tela.
    expect([de.max, ate.min, ate.max]).toEqual(["2026-11-30", "2026-11-01", "2026-12-02"]);

    fireEvent.change(de, { target: { value: "2026-11-10" } });
    expect(aoMudarDatas).toHaveBeenLastCalledWith({ de: "2026-11-10", ate: "2026-11-30" });
    fireEvent.change(ate, { target: { value: "2026-11-20" } });
    expect(aoMudarDatas).toHaveBeenLastCalledWith({ de: "2026-11-01", ate: "2026-11-20" });
  });

  it("campo apagado no meio da digitação não vira período vazio", () => {
    const aoMudarDatas = vi.fn();
    render(
      <FiltroDePeriodo {...base} valor={OUTRO_PERIODO} aoMudar={vi.fn()} aoMudarDatas={aoMudarDatas} />,
    );
    fireEvent.change(screen.getByLabelText("Data inicial"), { target: { value: "" } });
    expect(aoMudarDatas).not.toHaveBeenCalled();
  });
});
