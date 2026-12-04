import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { lerPausaGeralDaIA } from "@/lib/ai/pausa-geral";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";
import { createClient } from "@/lib/supabase/server";
import { fusoUtilizavel } from "@/lib/tempo/fusos";
import { PainelInicio } from "./_components/PainelInicio";
import { PausaGeralDaIA } from "./_components/PausaGeralDaIA";
import { CabecalhoDaPagina } from "@/components/shell/CabecalhoDaPagina";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Início" };

/**
 * INÍCIO — a primeira tela (`homeDaInterface`). O que cada pessoa precisa fazer
 * hoje e, para gerente/admin, o que impede o CRM de funcionar.
 * Spec: docs/superpowers/specs/2026-09-21-painel-inicio-design.md
 */
export default async function InicioPage() {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/app/settings/profile");
  const t = (texto: string) => traduzir(texto, user.idioma);
  // "Pausar a IA": o estado vem do banco a cada visita (página dinâmica). Leitura
  // que falha mostra a IA como ligada — a faixa some, nada é gravado.
  const supabase = await createClient();
  const { data: daOrg } = await supabase
    .from("organizations")
    .select("settings, timezone")
    .eq("id", org.orgId)
    .maybeSingle();
  const pausa = lerPausaGeralDaIA(daOrg?.settings);
  const fuso = fusoUtilizavel(daOrg?.timezone ?? null);
  // Saudação pela hora de Brasília (o servidor roda em UTC) e só o primeiro nome.
  const agora = new Date();
  const hora = Number(agora.toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Sao_Paulo" }));
  const saudacao = hora < 12 ? t("Bom dia") : hora < 18 ? t("Boa tarde") : t("Boa noite");
  const primeiroNome = user.full_name?.trim().split(/\s+/)[0];
  const hoje = agora.toLocaleDateString(user.idioma === "es" ? "es" : "pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Sao_Paulo",
  });
  return (
    <div className="flex h-full flex-col gap-8">
      {/* A sobrancelha é a data (D1.13): "Início" já está no menu e na aba. */}
      <CabecalhoDaPagina
        sobre={hoje}
        titulo={primeiroNome ? `${saudacao}, ${primeiroNome}` : saudacao}
        descricao={t("O que precisa da sua atenção hoje, num lugar só.")}
      />
      <PausaGeralDaIA pausa={pausa} podeMudar={roleAtLeast(org.role, "manager")} fuso={fuso} />
      <PainelInicio />
    </div>
  );
}
