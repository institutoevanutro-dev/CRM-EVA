import { asSchema } from "ai";
import { countTokens } from "gpt-tokenizer";
import { z } from "zod";
import { describe, expect, it } from "vitest";

import { allTools } from "@/lib/mcp/tools";

/**
 * CERCA DE PESO DAS FERRAMENTAS DE AGENDA DO AGENTE.
 *
 * Equivalente, no fork, ao `tests/unit/peso-das-ferramentas.test.ts` do projeto
 * original (DeskcommCRM), recortado às ferramentas que o atendimento da clínica
 * usa para consultar e marcar. Toda ferramenta vai INTEIRA em todo passo do
 * turno (nome, descrição e esquema), e o peso cresce calado: uma frase a mais
 * numa descrição. A régua é o JSON que vai no fio (`asSchema` do AI SDK, o mesmo
 * caminho de `lib/ai/runtime/tools.ts`) contado com o tokenizer o200k_base do
 * `gpt-tokenizer` — não é o tokenizer de todo provedor, é uma régua estável para
 * comparar consigo mesma.
 *
 * Reprova quando uma ferramenta passa do teto (suba o teto E reescreva o motivo)
 * ou fica abaixo de 90% dele (CATRACA: desça o teto no mesmo PR).
 */
const TETO: Readonly<Record<string, { tokens: number; motivo: string }>> = {
  crm_find_free_slots: {
    tokens: 1031,
    motivo:
      "DeskcommCRM #5620 (+29 sobre 949): a descrição diz que `motivo: data_no_passado` é data que já passou, e não reserva; " +
      "DeskcommCRM #2889 (+53): cada horário traz `dia` completo, `dia` deve ser OMITIDO em pedido aberto, e o esquema " +
      "aceita null no `dia` e no `dias_a_frente` (anyOf), que é o que o GPT manda no opcional que não usa",
  },
  crm_find_and_book_appointment: { tokens: 928, motivo: "linha de base, medida quando a cerca nasceu (2026-12-07)" },
};

async function medir(nome: string): Promise<number> {
  const t = allTools.find((f) => f.name === nome);
  if (!t) throw new Error(`ferramenta ausente do catálogo: ${nome}`);
  const parameters = await asSchema(z.object(t.inputSchema as Record<string, z.ZodTypeAny>)).jsonSchema;
  return countTokens(JSON.stringify({ name: t.name, description: t.description, parameters }));
}

describe("o peso das ferramentas de agenda tem teto", () => {
  it.each(Object.entries(TETO))("%s cabe no teto, e a catraca não deixa o teto sobrar", async (nome, teto) => {
    const n = await medir(nome);
    expect(n, `${nome} mede ${n}`).toBeLessThanOrEqual(teto.tokens);
    expect(n, `${nome} mede ${n}, abaixo de 90% do teto ${teto.tokens} — desça o teto`).toBeGreaterThanOrEqual(
      0.9 * teto.tokens,
    );
  });
});
