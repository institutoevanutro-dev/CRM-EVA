/**
 * O SUBTÍTULO DA CENTRAL NÃO ATRIBUI AO ASSISTENTE O QUE ELE NÃO PASSOU.
 *
 * Dizia "O que o assistente passou para a equipe: … atendimentos passados a
 * pessoas", logo acima do assunto "Conversas que precisam de uma pessoa". Esse
 * assunto junta a passagem feita por alguém da equipe e avisos em que ninguém
 * passou nada (mensagem que chegou atrasada, urgência represada).
 */
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const idioma = vi.hoisted(() => ({ atual: "pt-BR" }));
vi.mock("@/lib/auth/server", () => ({
  requireAuth: async () => ({ idioma: idioma.atual }),
  resolveActiveOrg: async () => ({ role: "agent" }),
}));
vi.mock("./_components/AgentInboxList", () => ({ AgentInboxList: () => null }));

import AgentInboxPage from "./page";

describe("Central de avisos: o subtítulo", () => {
  it.each([
    ["pt-BR", /conversas que precisam de uma pessoa\.$/, /assistente passou|passados a pessoas/i],
    ["es", /conversaciones que necesitan a una persona\.$/, /asistente pasó|pasadas a personas|assistente|precisam/i],
  ])("em %s, diz o que a lista tem sem dizer quem passou", async (qual, esperado, proibido) => {
    idioma.atual = qual;
    const { container } = render(await AgentInboxPage());
    const subtitulo = container.querySelector("header p")?.textContent ?? "";
    expect(subtitulo).toMatch(esperado);
    expect(subtitulo).not.toMatch(proibido);
  });
});
