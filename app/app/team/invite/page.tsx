import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";
import { InviteForm } from "./_components/InviteForm";

export const metadata = { title: "Convidar membros" };

export const dynamic = "force-dynamic";

export default async function TeamInvitePage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg || ROLE_RANK[activeOrg.role] < ROLE_RANK.admin) {
    redirect("/403");
  }
  const idioma = user.idioma;
  const t = (texto: string) => traduzir(texto, idioma);

  return (
    <div className="flex h-full flex-col gap-6">
      <header>
        <h1 className="titulo-tela">{t("Convidar membros")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("Cole até 20 e-mails (um por linha) e escolha o papel de todos.")}
        </p>
      </header>
      <InviteForm />
    </div>
  );
}
