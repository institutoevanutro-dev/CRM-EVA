/**
 * Contato sem nome no cadastro: a ficha o chama pelo nome do WhatsApp, e o
 * "Editar contato" abria só com o telefone. O nome é oferecido com um clique,
 * nunca preenchido sozinho. Porte do upstream DeskcommCRM #5314 (de
 * @allisonwilliancandido), sem o nome da agenda, que o fork não tem.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EditContactDialog } from "@/components/contacts/EditContactDialog";
import type { Contact } from "@/lib/types/contacts";

const { mutateAsync } = vi.hoisted(() => ({ mutateAsync: vi.fn() }));

vi.mock("@/hooks/auth/AuthProvider", () => ({
  useActiveOrg: () => ({ currency: "BRL", country: null, orgId: "org-1" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/contacts/useUpdateContact", () => ({
  useUpdateContact: () => ({ mutateAsync, isPending: false }),
}));

const DO_WHATSAPP = {
  id: "33333333-3333-4333-8333-333333333333",
  organization_id: "22222222-2222-4222-8222-222222222222",
  name: null,
  display_name: "Pessoa do WhatsApp",
  email: null,
  phone_number: "+5511987650000",
  birthdate: null,
  tags: [],
  custom_fields: {},
  source_metadata: {},
} as unknown as Contact;

function abrir(contact: Contact) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <EditContactDialog contact={contact} open onOpenChange={vi.fn()} />
    </QueryClientProvider>,
  );
}
const campoNome = () => screen.getByLabelText("Nome") as HTMLInputElement;

beforeEach(() => {
  vi.clearAllMocks();
  mutateAsync.mockResolvedValue({});
});

describe("nome do WhatsApp no Editar contato", () => {
  it("oferece o nome sem preencher o campo sozinho", () => {
    abrir(DO_WHATSAPP);
    expect(campoNome().value).toBe("");
    expect(screen.getByText("Este contato ainda não tem nome no cadastro.")).toBeInTheDocument();
    expect(screen.getByText(/Pessoa do WhatsApp/)).toBeInTheDocument();
  });

  it("salvar sem escolher não grava nome", async () => {
    const user = userEvent.setup();
    abrir(DO_WHATSAPP);
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(mutateAsync.mock.calls[0]![0]).not.toHaveProperty("name");
  });

  it("um clique preenche o campo, e o Salvar grava o nome escolhido", async () => {
    const user = userEvent.setup();
    abrir(DO_WHATSAPP);
    await user.click(screen.getByRole("button", { name: "Usar este nome: Pessoa do WhatsApp" }));
    expect(campoNome().value).toBe("Pessoa do WhatsApp");
    expect(screen.queryByRole("button", { name: /Usar este nome/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled());
    expect(mutateAsync.mock.calls[0]![0]).toMatchObject({ name: "Pessoa do WhatsApp" });
  });

  it("não oferece nada quando o cadastro já tem nome", () => {
    abrir({ ...DO_WHATSAPP, name: "Pessoa Cadastrada" });
    expect(campoNome().value).toBe("Pessoa Cadastrada");
    expect(screen.queryByRole("button", { name: /Usar este nome/ })).not.toBeInTheDocument();
  });

  it("não oferece identificador técnico como nome", () => {
    abrir({ ...DO_WHATSAPP, display_name: "543134@lid" });
    expect(screen.queryByRole("button", { name: /Usar este nome/ })).not.toBeInTheDocument();
  });
});
