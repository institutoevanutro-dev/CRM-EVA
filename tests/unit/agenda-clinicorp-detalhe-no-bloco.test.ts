import { describe, expect, it } from "vitest";

import { lerOcupacaoExterna, tituloDoBlocoExterno } from "@/lib/agenda/ocupacao-externa";

/**
 * Migration 0452: o bloco da Clinicorp ganha paciente, cor, categoria e o nome
 * da agenda — lidos À PARTE da ocupação (que é a mesma da IA) e casados pelo
 * intervalo cru, antes de fatiar no recorte. Dado fictício.
 */
const ORG = "00000000-0000-4000-8000-000000000001";
const DONA = "00000000-0000-4000-8000-000000000002";
const RECORTE = { organizationId: ORG, de: "2026-12-07T03:00:00.000Z", ate: "2026-12-08T03:00:00.000Z" };

function cliente(ocupacao: object[], detalhes: object[]) {
  const chamadas: string[] = [];
  return {
    chamadas,
    supabase: {
      async rpc(nome: string) {
        chamadas.push(nome);
        return { data: nome === "fn_agenda_clinicorp_detalhes_do_dono" ? detalhes : ocupacao, error: null };
      },
    } as unknown as Parameters<typeof lerOcupacaoExterna>[0],
  };
}

const linha = (starts_at: string, ends_at: string, fonte: string) => ({
  starts_at,
  ends_at,
  transparency: "opaque",
  status: "confirmed",
  fonte,
});

describe("o detalhe da Clinicorp no bloco da grade", () => {
  it("casa pelo intervalo e leva paciente, cor, categoria e agenda; dois iguais levam um cada", async () => {
    const c = cliente(
      [
        linha("2026-12-07T13:00:00Z", "2026-12-07T14:30:00Z", "clinicorp"),
        linha("2026-12-07T13:00:00Z", "2026-12-07T14:30:00Z", "clinicorp"),
        linha("2026-12-07T17:00:00Z", "2026-12-07T18:00:00Z", "clinicorp"), // importado: sem detalhe
      ],
      [
        { starts_at: "2026-12-07T13:00:00+00:00", ends_at: "2026-12-07T14:30:00+00:00", patient_name: "Paciente Um", category_color: "#800000", category_description: "Revisão", professional_name: "Dra. Ficticia" },
        { starts_at: "2026-12-07T13:00:00+00:00", ends_at: "2026-12-07T14:30:00+00:00", patient_name: "Paciente Dois", category_color: null, category_description: null, professional_name: null },
      ],
    );
    const { blocos } = await lerOcupacaoExterna(c.supabase, RECORTE, [DONA]);
    expect(blocos.map((b) => [b.paciente, b.cor, b.categoria, b.profissional])).toEqual([
      ["Paciente Um", "#800000", "Revisão", "Dra. Ficticia"],
      ["Paciente Dois", undefined, undefined, undefined],
      [undefined, undefined, undefined, undefined],
    ]);
    expect(blocos.map(tituloDoBlocoExterno)).toEqual(["Revisão · Dra. Ficticia", "Clinicorp", "Ocupado (Clinicorp)"]);
  });

  it("só do Google: o detalhe nem é perguntado, e o título segue 'Ocupado'", async () => {
    const c = cliente([linha("2026-12-07T13:00:00Z", "2026-12-07T14:00:00Z", "google")], []);
    const { blocos } = await lerOcupacaoExterna(c.supabase, RECORTE, [DONA]);
    expect(c.chamadas).toEqual(["fn_agenda_ocupacao_externa_do_dono"]);
    expect(blocos.map(tituloDoBlocoExterno)).toEqual(["Ocupado"]);
    expect(blocos[0]).not.toHaveProperty("paciente");
  });
});
