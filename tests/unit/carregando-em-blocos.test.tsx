/**
 * O aviso de "carregando" de página inteira é um só: blocos cinza, como no
 * Radar. A varredura visual de dezembro de 2026 achou três jeitos (blocos no
 * Radar, a palavra "Carregando…" em Atividades, uma frase solta em Desempenho).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CarregandoEmBlocos } from "@/components/ui/carregando-em-blocos";

const TELAS = [
  "app/app/radar/_components/RiskRadarList.tsx",
  "app/app/metrics/_components/MetricsClient.tsx",
  "app/app/metrics/_components/PerdasPanel.tsx",
  "app/app/metrics/_components/AtritoPanel.tsx",
  "app/app/activities/_components/ActivityReportClient.tsx",
  "app/app/painel-do-funil/_components/PainelDoFunilClient.tsx",
  "app/app/tag-report/_components/TagReportClient.tsx",
];

describe("CarregandoEmBlocos", () => {
  it("diz que está carregando a quem não vê os blocos, e os blocos não falam", () => {
    render(<CarregandoEmBlocos rotulo="Carregando…" blocos={2} />);
    const aviso = screen.getByRole("status", { name: "Carregando…" });
    expect(aviso.children).toHaveLength(2);
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });

  it.each(TELAS)("%s usa os blocos, não uma frase solta", (arquivo) => {
    const fonte = readFileSync(join(process.cwd(), arquivo), "utf8");
    expect(fonte).toContain("<CarregandoEmBlocos");
    expect(fonte).not.toMatch(/<p[^>]*>\{t\("Carregando[^"]*"\)\}<\/p>/);
  });
});
