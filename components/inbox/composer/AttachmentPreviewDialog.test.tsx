// Porte do #5880 do original: imagem que o navegador entrega sem tipo ganha prévia.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { AttachmentPreviewDialog } from "@/components/inbox/composer/AttachmentPreviewDialog";

vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (texto: string) => texto }));

afterEach(cleanup);

describe("AttachmentPreviewDialog", () => {
  it("mostra a prévia de uma imagem conhecida mesmo sem tipo informado pelo navegador", () => {
    URL.createObjectURL = vi.fn(() => "blob:previa");
    URL.revokeObjectURL = vi.fn();
    render(
      <AttachmentPreviewDialog
        file={new File([new Uint8Array([1])], "print.png", { type: "" })}
        sending={false}
        onCancel={() => {}}
        onSend={() => {}}
      />,
    );
    expect(screen.getByRole("img", { name: "print.png" })).toBeTruthy();
  });
});
