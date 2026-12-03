import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { ApiTokensClient } from "./_components/ApiTokensClient";
import { traduzir } from "@/lib/i18n/dicionario";
import { CabecalhoDaPagina } from "@/components/shell/CabecalhoDaPagina";

export const metadata = { title: "Chaves de integração" };

export const dynamic = "force-dynamic";

export default async function ApiTokensPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg || ROLE_RANK[activeOrg.role] < ROLE_RANK.admin) {
    redirect("/403");
  }
  const idioma = user.idioma;

  return (
    <div className="flex h-full flex-col gap-6">
      <CabecalhoDaPagina
        titulo={traduzir("Chaves de integração", idioma)}
        descricao={
          <>
            {traduzir("Chaves para outros sistemas acessarem o CRM. A chave aparece", idioma)}{" "}
            <strong>{traduzir("uma única vez", idioma)}</strong>{" "}
            {traduzir("na criação.", idioma)}
          </>
        }
      />
      <ApiTokensClient />
    </div>
  );
}
