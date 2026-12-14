import { describe, expect, it } from "vitest";

import {
  atrasoDaEntrega,
  avisoDeAtraso,
  avisoDeMensagemAtrasada,
  decidirVigiaDeAtraso,
  ehAvisoDeAtraso,
} from "./vigia-de-atraso";

const MIN = 60_000;
const BASE = Date.parse("2026-12-02T12:00:00Z");
/** Mensagem gravada `gravadaMin` depois da base, enviada `atrasoMin` antes disso. */
const m = (gravadaMin: number, atrasoMin: number) => ({
  created_at: new Date(BASE + gravadaMin * MIN).toISOString(),
  sent_at: new Date(BASE + gravadaMin * MIN - atrasoMin * MIN).toISOString(),
});

describe("atrasoDaEntrega", () => {
  it("é created_at − sent_at, e null sem data", () => {
    expect(atrasoDaEntrega("2026-12-02T12:10:00Z", "2026-12-02T12:00:00Z")).toBe(10 * MIN);
    expect(atrasoDaEntrega("2026-12-02T12:10:00Z", null)).toBeNull();
    expect(atrasoDaEntrega("lixo", "2026-12-02T12:00:00Z")).toBeNull();
  });
});

describe("decidirVigiaDeAtraso", () => {
  it("o caso de 02/12: dois lotes atrasados de horas → avisa", () => {
    const d = decidirVigiaDeAtraso([m(0, 16 * 60), m(0, 15 * 60), m(1, 900), m(50, 18 * 60), m(50, 17 * 60)]);
    expect(d).toEqual({ acao: "avisar", atrasadas: 5, maiorAtrasoMs: 18 * 60 * MIN });
  });

  it("um lote só (queda comum do servidor) não avisa", () => {
    expect(decidirVigiaDeAtraso([m(0, 40), m(1, 41), m(2, 42), m(3, 43)]).acao).toBe("sem_dado");
  });

  it("menos de 3 atrasadas não avisa", () => {
    expect(decidirVigiaDeAtraso([m(0, 60), m(40, 60), m(41, 0)]).acao).toBe("sem_dado");
  });

  it("15 min exatos não contam como atraso", () => {
    expect(decidirVigiaDeAtraso([m(0, 15), m(30, 15), m(60, 15)]).acao).toBe("normal");
  });

  it("tudo na hora → normal (fecha aviso aberto)", () => {
    expect(decidirVigiaDeAtraso([m(0, 0), m(10, 0.03)]).acao).toBe("normal");
  });

  it("sem mensagem → sem_dado (silêncio não fecha nem abre)", () => {
    expect(decidirVigiaDeAtraso([]).acao).toBe("sem_dado");
  });
});

describe("textos", () => {
  it("o título do aviso de atraso é reconhecido; os outros não", () => {
    const a = avisoDeAtraso({ apelido: "Clínica", atrasadas: 5, maiorAtrasoMs: 18 * 60 * MIN });
    expect(ehAvisoDeAtraso(a.title)).toBe(true);
    expect(ehAvisoDeAtraso('WhatsApp "Clínica" voltou a receber mensagens')).toBe(false);
    expect(a.body).toMatch(/^Um administrador pode reconectar em Configurações › Conexões/);
    expect(a.body).toContain("18 h");
  });

  it("o aviso por conversa diz a idade e não leva dado do cliente", () => {
    const a = avisoDeMensagemAtrasada(16 * 60 * MIN + 5 * MIN);
    expect(a.body).toContain("16 h 5 min");
  });
});
