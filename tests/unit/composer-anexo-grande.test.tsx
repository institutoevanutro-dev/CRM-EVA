/**
 * A TELA RECUSA ANTES DE SUBIR (porte do #5487 do original, issue #5305).
 *
 * O composer confere o tamanho na ESCOLHA do arquivo, com o mesmo teto das
 * rotas de mídia (`MAX_MEDIA_BYTES`): recusar depois abria a prévia, deixava
 * escrever a legenda e só o "Enviar" falhava. Mesmo nome de arquivo do original
 * para facilitar merges futuros.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ erro: vi.fn() }));
const uploadMock = vi.fn(async () => ({
  storage_path: "org/conv/out-1.jpg",
  media_mime: "image/jpeg",
  media_size_bytes: 3,
  kind: "image" as const,
}));
const sendMock = vi.fn();

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: h.erro, message: vi.fn(), warning: vi.fn() } }));
vi.mock("@/hooks/inbox/useUploadMedia", () => ({
  useUploadMedia: () => ({ mutateAsync: uploadMock, isPending: false }),
}));
vi.mock("@/hooks/inbox/useSendMessage", () => ({
  useSendMessage: () => ({ mutate: sendMock, isPending: false }),
}));
vi.mock("@/hooks/auth/AuthProvider", () => ({ usePermission: () => true }));

import { Composer } from "@/components/inbox/Composer";
import { MAX_MEDIA_BYTES } from "@/lib/messaging/media/types";

const MB = 1024 * 1024;

function renderComposer() {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <Composer conversationId="conv-1" />
    </QueryClientProvider>,
  );
}

/** Um `File` do tamanho pedido sem alocar o conteúdo: o composer só lê `file.size`. */
function arquivoDe(tamanho: number): File {
  const arquivo = new File([new Uint8Array([1, 2, 3])], "video.mp4", { type: "video/mp4" });
  Object.defineProperty(arquivo, "size", { value: tamanho, configurable: true });
  return arquivo;
}

function escolher(arquivo: File) {
  fireEvent.click(screen.getByRole("button", { name: /anexar/i }));
  const input = document.querySelector('input[accept^="image"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [arquivo] } });
}

describe("Composer: anexo acima de 50 MB", () => {
  beforeEach(() => {
    h.erro.mockClear();
    uploadMock.mockClear();
    sendMock.mockClear();
  });

  it("51 MB é recusado na escolha, com a frase das rotas e sem prévia nem upload", () => {
    renderComposer();
    escolher(arquivoDe(51 * MB));

    expect(h.erro).toHaveBeenCalledWith("Arquivo acima de 50MB.");
    expect(screen.queryByRole("button", { name: /^enviar$/i })).not.toBeInTheDocument();
    expect(uploadMock).not.toHaveBeenCalled();
  });

  it("o teto exato (50 MB) é aceito e abre a prévia", async () => {
    renderComposer();
    escolher(arquivoDe(MAX_MEDIA_BYTES));

    expect(h.erro).not.toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: /^enviar$/i })).toBeInTheDocument();
  });

  it("um vídeo de 40 MB não é recusado na escolha", async () => {
    renderComposer();
    escolher(arquivoDe(40 * MB));

    expect(h.erro).not.toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: /^enviar$/i })).toBeInTheDocument();
  });
});
