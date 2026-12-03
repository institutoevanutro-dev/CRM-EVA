import type { Metadata } from "next";
import { requireAuth } from "@/lib/auth/server";
import { traduzir } from "@/lib/i18n/dicionario";

import { TagReportClient } from "./_components/TagReportClient";
import { CabecalhoDaPagina } from "@/components/shell/CabecalhoDaPagina";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Por etiqueta" };

export default async function TagReportPage() {
  const user = await requireAuth();
  const t = (texto: string) => traduzir(texto, user.idioma);

  return (
    <div className="flex h-full flex-col gap-6">
      <CabecalhoDaPagina
        titulo={t("Por etiqueta")}
        descricao={t("Qual assunto ocupou a operação no período — e quanto tempo ele esperou.")}
      />

      <TagReportClient />
    </div>
  );
}
