import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * O descarte da resposta obsoleta (antes da 1ª bolha) não grava motivo no
 * `job_queue`: nenhum consumidor lia o campo (evento sem consumidor), e a
 * escrita saía por OUTRA conexão do pool com a transação da trava do número
 * aberta — o padrão que `guardrails/before-send.ts` evita.
 */
describe("descarte da resposta obsoleta", () => {
  it("não escreve `motivo_do_descarte` no job", () => {
    const fonte = readFileSync("lib/agent-engine/agent/inbound-turn.ts", "utf8");
    expect(fonte).not.toMatch(/jsonb_build_object\('motivo_do_descarte'/);
  });
});
