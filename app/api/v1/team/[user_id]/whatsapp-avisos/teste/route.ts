import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { NextRequest } from "next/server";

import { checkRateLimit } from "@/lib/ai/dispatcher/rate-limit";
import { ok, fail } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { depsDeProducao } from "@/lib/avisos-ao-responsavel/handler";
import { enviarTeste } from "@/lib/avisos-ao-responsavel/motor";
import { ERRO_NUMERO_SEM_WHATSAPP } from "@/lib/avisos-ao-responsavel/regras";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";

/**
 * "Enviar teste" do WhatsApp para avisos (spec 2026-12-05, revisão final).
 *
 * Um número digitado errado mandaria título de caso e primeiro nome de paciente
 * a um estranho — e a resposta dele sumiria na guarda da ingestão. O teste
 * prova o número ANTES do primeiro aviso de verdade.
 *
 * Mesmo gate da PATCH irmã (suporte só-leitura, `manager`+, organização da
 * SESSÃO). O corpo não aceita número nenhum: o motor envia só ao número JÁ
 * salvo do membro, senão a rota seria relé de spam para qualquer telefone.
 * Três por hora por membro. Audita sem o número.
 */
const corpo = z.object({}).strict();
const TETO_POR_HORA = 3;
const JANELA_SEGUNDOS = 3600;

export async function POST(req: NextRequest, ctx: { params: Promise<{ user_id: string }> }) {
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "team" });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);
  const orgId = authz.org.orgId;

  const { user_id } = await ctx.params;
  if (!z.string().uuid().safeParse(user_id).success)
    return fail("not_found", t("Membro ativo não encontrado."), 404, { requestId });
  if (!corpo.safeParse(await req.json().catch(() => ({}))).success)
    return fail("validation_error", t("O teste vai para o número salvo; não envie número no pedido."), 400, { requestId });

  const teto = await checkRateLimit(`whatsapp-avisos-teste:${orgId}:${user_id}`, TETO_POR_HORA, JANELA_SEGUNDOS);
  if (!teto.allowed) {
    return fail("rate_limited", t("Já foram três testes nesta hora. Tente mais tarde."), 429, {
      requestId,
      headers: {
        "Retry-After": String(JANELA_SEGUNDOS),
        "X-RateLimit-Limit": String(teto.limit),
        "X-RateLimit-Remaining": String(Math.max(0, teto.limit - teto.count)),
      },
    });
  }

  const r = await enviarTeste(depsDeProducao(), orgId, user_id);
  switch (r.tipo) {
    case "enviado":
      void audit({
        action: "team.whatsapp_avisos_testado",
        organizationId: orgId,
        actorUserId: authz.user.id,
        resourceType: "membership",
        requestId,
        metadata: { user_id },
      });
      return ok({ user_id, enviado: true }, { requestId });
    case "sem_membro":
      return fail("not_found", t("Membro ativo não encontrado."), 404, { requestId });
    case "nao_atende":
      return fail("membro_nao_atende", t("Este papel não recebe avisos. Aqui só dá para apagar o número."), 422, { requestId });
    case "sem_numero":
      return fail("sem_whatsapp_de_avisos", t("Salve o número antes de enviar o teste."), 422, { requestId });
    case "sem_canal":
      return fail("canal_de_avisos_indisponivel", t("Nenhum WhatsApp da clínica conectado para enviar o teste."), 409, { requestId });
    case "adiado":
      return fail("fora_da_janela_de_envio", t("O WhatsApp da clínica não pode enviar agora (horário ou ritmo do número). Tente mais tarde."), 409, { requestId });
    case "falhou":
      return r.erro === ERRO_NUMERO_SEM_WHATSAPP
        ? fail("numero_sem_whatsapp", t("Este número não tem WhatsApp."), 422, { requestId })
        : fail("envio_nao_confirmado", t("O WhatsApp não confirmou o envio. Confira no celular antes de tentar de novo."), 502, { requestId });
  }
}
