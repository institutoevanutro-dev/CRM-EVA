import { describe, expect, it } from "vitest";

import { turnPayloadExtras } from "./engine";
import { resumoDoNo } from "./eventos-legiveis";
import type { FlowNode } from "./graph-schema";

const id = "123e4567-e89b-42d3-a456-426614174000";
const no = (caption?: string): FlowNode => ({
  id: "a1",
  type: "action",
  label: "Foto",
  position: { x: 0, y: 0 },
  config: { mode: "media", media_id: id, ...(caption ? { caption } : {}) },
});

describe("modo media", () => {
  it("payload leva media_id/media_caption, sem fixed_body nem prompt_hint", () => {
    const out = turnPayloadExtras(no("Volta {{volta}}"), [], []);
    expect(out).toEqual({ media_id: id, media_caption: "Volta {{volta}}" });
    expect(out).not.toHaveProperty("fixed_body");
    expect(out).not.toHaveProperty("prompt_hint");
  });
  it("sem legenda, sem media_caption", () => {
    expect(turnPayloadExtras(no(), [], [])).toEqual({ media_id: id });
  });
  it("resumo não fala de modelo nem de agente", () => {
    const r = resumoDoNo(no()).resumo;
    expect(r).toBe("envia uma imagem ou vídeo da biblioteca");
    expect(r).not.toMatch(/modelo|agente/);
  });
});

describe("modelo aprovado de fora das 24h vai no payload do turno", () => {
  const modelo = { name: "retomada_generica", language: "pt_BR", values: { "1": "{{primeiro_nome}}" } };
  it("passo de mídia", () => {
    const n = no();
    if (n.type === "action" && n.config.mode === "media") n.config.modelo_fora_da_janela = modelo;
    expect(turnPayloadExtras(n, [], [])).toEqual({ media_id: id, modelo_fora_da_janela: modelo });
  });
  it("passo de texto, com e sem variantes", () => {
    const texto = (variants?: string[]): FlowNode => ({
      id: "a1",
      type: "action",
      label: "Texto",
      position: { x: 0, y: 0 },
      config: { mode: "text", body: "Oi", ...(variants ? { variants } : {}), modelo_fora_da_janela: modelo },
    });
    expect(turnPayloadExtras(texto(), [], [])).toMatchObject({ fixed_body: "Oi", modelo_fora_da_janela: modelo });
    expect(turnPayloadExtras(texto(["Olá"]), [], [], "contato-1")).toMatchObject({ modelo_fora_da_janela: modelo });
  });
});
