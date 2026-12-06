import { describe, expect, it } from "vitest";

import { getRegisteredHandlers } from "@/lib/event-log/dispatcher";
import { ensureHandlersRegistered } from "@/lib/event-log/register-handlers";

describe("avisos ao responsável — consumidor registrado", () => {
  it("o handler está no registro, por último, e escuta os quatro eventos", () => {
    ensureHandlersRegistered();
    const handlers = getRegisteredHandlers();
    expect(handlers.at(-1)?.key).toBe("avisos-ao-responsavel");
    expect([...handlers.at(-1)!.events].sort()).toEqual(
      ["ai.case_closed", "ai.case_opened", "ai.handoff_resolved", "central.aviso_criado"],
    );
  });
});
