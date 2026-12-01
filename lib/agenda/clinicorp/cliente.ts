/**
 * O pedido à API da Clinicorp — um lugar só, para a cópia (leitura) e a
 * marcação (escrita).
 *
 * HTTP Basic: "Usuário API" e "Token API" (Swagger oficial,
 * https://sistema.clinicorp.com/api-docs/). Conta de grupo leva `subscriber_id`.
 *
 * ⚠️ DADO DE PACIENTE. Resposta e corpo enviado podem trazer nome, telefone e
 * e-mail. A falha daqui é só um MOTIVO nosso (`FalhaDaClinicorp.motivo`): nunca o
 * corpo, nunca a URL (a busca de paciente leva o telefone na query). O token vai
 * só no cabeçalho.
 */
import { env } from "@/lib/env";

import { jsonComIdsGrandes } from "./item";

const TEMPO_MAXIMO_MS = 20_000;

export interface CredencialDaClinicorp {
  usuario: string;
  token: string;
  assinante: string | null;
}

/**
 * `credencial` (401/403) e `recusada` (outro 4xx) não passam com nova tentativa;
 * `indisponivel` (rede, tempo, 5xx) passa. `formato`: respondeu, mas não JSON.
 */
export type MotivoDaFalha = "credencial" | "recusada" | "indisponivel" | "formato";

export class FalhaDaClinicorp extends Error {
  constructor(readonly motivo: MotivoDaFalha) {
    super(motivo);
  }
}

export const baseDaApi = () =>
  (env.CLINICORP_API_URL?.trim() || "https://api.clinicorp.com/rest/v1").replace(/\/+$/, "");

export async function pedirAClinicorp(
  credencial: CredencialDaClinicorp,
  caminho: string,
  /** `corpo`: o JSON já escrito (ver `jsonComInteiros`); com ele, o pedido é POST. */
  opcoes: { parametros?: Record<string, string>; corpo?: string; fetchImpl?: typeof fetch } = {},
): Promise<unknown> {
  const url = new URL(`${baseDaApi()}${caminho}`);
  for (const [k, v] of Object.entries(opcoes.parametros ?? {})) url.searchParams.set(k, v);
  if (credencial.assinante) url.searchParams.set("subscriber_id", credencial.assinante);
  const comCorpo = opcoes.corpo !== undefined;
  let resposta: Response;
  try {
    resposta = await (opcoes.fetchImpl ?? fetch)(url, {
      method: comCorpo ? "POST" : "GET",
      headers: {
        authorization: `Basic ${Buffer.from(`${credencial.usuario}:${credencial.token}`).toString("base64")}`,
        accept: "application/json",
        ...(comCorpo ? { "content-type": "application/json" } : {}),
      },
      ...(comCorpo ? { body: opcoes.corpo } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(TEMPO_MAXIMO_MS),
    });
  } catch {
    throw new FalhaDaClinicorp("indisponivel");
  }
  if (resposta.status === 401 || resposta.status === 403) throw new FalhaDaClinicorp("credencial");
  if (resposta.status >= 400 && resposta.status < 500) throw new FalhaDaClinicorp("recusada");
  if (!resposta.ok) throw new FalhaDaClinicorp("indisponivel");
  try {
    return jsonComIdsGrandes(await resposta.text());
  } catch {
    throw new FalhaDaClinicorp("formato");
  }
}
