import { describe, expect, it } from "vitest";

import {
  buildVcard,
  parseDialablePhone,
  parseVcard,
  phoneToWhatsappId,
  resolveSharedContact,
  sharedContactFromMetadata,
} from "./contact-card";

describe("contact-card", () => {
  it("parseVcard extrai nome e telefone", () => {
    const vcard = buildVcard("Maria Silva", "+5511999887766");
    const parsed = parseVcard(vcard);
    expect(parsed?.name).toBe("Maria Silva");
    expect(parsed?.phone_number).toBe("+5511999887766");
  });

  // Portado do projeto original (DeskcommCRM, PR #5682).
  it("buildVcard escapa `;` e `,` do nome e o parse desescapa na volta", () => {
    const vcard = buildVcard("Silva; Filhos, Ltda.", "+5511999887766");
    expect(vcard).toContain(String.raw`FN:Silva\; Filhos\, Ltda.`);
    expect(vcard).toContain(String.raw`N:Silva\; Filhos\, Ltda.;;;;`);
    expect(parseVcard(vcard)?.name).toBe("Silva; Filhos, Ltda.");
  });

  it("parseVcard desescapa o nome escrito por outro app", () => {
    const vcard = String.raw`BEGIN:VCARD
VERSION:3.0
FN:Loja\, Ltda. \\ Filial
TEL:+5511999887766
END:VCARD`;
    expect(parseVcard(vcard)?.name).toBe(String.raw`Loja, Ltda. \ Filial`);
  });

  // Portado do projeto original (DeskcommCRM, PR #2712).
  it("parseVcard reconhece telefone agrupado do WhatsApp", () => {
    const vcard =
      "BEGIN:VCARD\nVERSION:3.0\nFN:Maria Sant Projetista\nitem1.TEL;waid=5511968914004:+55 11 96891-4004\nEND:VCARD";
    expect(parseVcard(vcard)).toEqual({ name: "Maria Sant Projetista", phone_number: "+55 11 96891-4004" });
  });

  it("vCard ilegível não vira nome do contato", () => {
    expect(resolveSharedContact({ type: "contact", body: "BEGIN:VCARD\nEND:VCARD", metadata: {} })).toBeNull();
  });

  it("sharedContactFromMetadata lê objeto gravado", () => {
    const c = sharedContactFromMetadata({
      shared_contact: { contact_id: "abc", name: "João", phone_number: "+5511888777666" },
    });
    expect(c?.contact_id).toBe("abc");
    expect(c?.name).toBe("João");
  });

  it("resolveSharedContact prioriza metadata", () => {
    const c = resolveSharedContact({
      type: "contact",
      body: "BEGIN:VCARD...",
      metadata: { shared_contact: { name: "CRM", phone_number: "+5511000000000" } },
    });
    expect(c?.name).toBe("CRM");
  });

  
  
  
  it("parseDialablePhone aceita E.164 com +", () => {
    expect(parseDialablePhone("+5532984793302")).toBe("+5532984793302");
  });

  it("parseDialablePhone rejeita curto demais", () => {
    expect(parseDialablePhone("123")).toBeNull();
  });
});
