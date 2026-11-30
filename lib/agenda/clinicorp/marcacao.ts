/**
 * A ESCRITA na Clinicorp: criar e desmarcar o agendamento que o CRM marcou.
 *
 * Contrato (Swagger oficial, https://sistema.clinicorp.com/api-docs/):
 *
 * - `POST /appointment/create_appointment_by_api`: `date` (ISO 8601, o dia), `fromTime`/
 *   `toTime` ("HH:mm"), `Clinic_BusinessId`, `Dentist_PersonId`, `CategoryId`,
 *   `Procedures`, e o paciente: `Patient_PersonId` OU `PatientName`/`MobilePhone`/`Email`.
 *   Nenhum campo é declarado obrigatório. Resposta 200: `[{ Status: "CREATED", id }]`.
 * - `POST /appointment/cancel_appointment`: `{ subscriber_id, id }`. A resposta traz o
 *   paciente inteiro e é DESCARTADA sem ser lida.
 * - `GET /patient/get?Phone=`: um paciente pelo telefone ("aceita qualquer formato").
 *
 * O `date` do exemplo do Swagger é `2025-04-12T03:00:00.000Z`: a meia-noite de
 * São Paulo. Então `date` = a meia-noite LOCAL do dia, e as horas vão no relógio da
 * clínica, como a cópia (`./item.ts`) as lê de volta.
 *
 * ⚠️ PACIENTE DUPLICADO x PACIENTE ERRADO. Sem `Patient_PersonId`, a Clinicorp pode
 * abrir um cadastro novo (NÃO MEDIDO). Com o id errado, a consulta cai na ficha de
 * outra pessoa, e telefone de família é comum (a mãe marca pelo filho). O id só vai
 * quando o telefone acha um paciente ativo E o primeiro nome bate; na dúvida, o nome.
 *
 * ⚠️ DADO DE PACIENTE só vai no pedido. Nada daqui escreve log; a falha é
 * `FalhaDaClinicorp` com motivo nosso (`./cliente.ts`).
 */
import { instanteDe, partesNoFuso } from "@/lib/agenda/fuso";

import { type CredencialDaClinicorp, FalhaDaClinicorp, pedirAClinicorp } from "./cliente";

const ID = /^\d{1,30}$/;

export interface PacienteDoCrm {
  nome: string | null;
  telefone: string | null;
  email: string | null;
}

export interface AgendamentoParaAClinicorp {
  inicio: Date;
  fim: Date;
  /** O fuso da clínica (o da organização, o mesmo com que a cópia lê). */
  fuso: string;
  profissionalId: string;
  clinicaId: string | null;
  categoriaId: string | null;
  /** O nome do tipo de agendamento ("Avaliação"). Nunca dado do paciente. */
  procedimento: string | null;
  paciente: PacienteDoCrm;
  pacienteId: string | null;
}

const doisDigitos = (n: number) => String(n).padStart(2, "0");

/** Telefone do Brasil (+55, DDD, 8 ou 9 dígitos) no formato do exemplo: "(11) 91234-5678". */
export function telefoneParaAClinicorp(telefone: string | null): string | null {
  const d = (telefone ?? "").replace(/\D/g, "");
  if (!d) return null;
  const nacional = d.startsWith("55") && (d.length === 12 || d.length === 13) ? d.slice(2) : null;
  if (!nacional) return telefone!.trim();
  const ddd = nacional.slice(0, 2);
  const numero = nacional.slice(2);
  return `(${ddd}) ${numero.slice(0, numero.length - 4)}-${numero.slice(-4)}`;
}

/**
 * JSON com os ids da Clinicorp como NÚMERO sem passar pelo `number` do JavaScript:
 * id acima de 2^53 perderia dígitos (o mesmo cuidado de `jsonComIdsGrandes`, na volta).
 */
export function jsonComInteiros(corpo: Record<string, unknown>, inteiros: readonly string[]): string {
  const marcados = Object.fromEntries(
    Object.entries(corpo).map(([k, v]) =>
      inteiros.includes(k) && typeof v === "string" && ID.test(v) ? [k, `\u0000${v}\u0000`] : [k, v],
    ),
  );
  return JSON.stringify(marcados).replace(/"\\u0000(\d+)\\u0000"/g, "$1");
}

const CAMPOS_INTEIROS = ["Patient_PersonId", "Clinic_BusinessId", "Dentist_PersonId", "CategoryId"] as const;

/** O corpo de `create_appointment_by_api`. Chave sem valor não vai. */
export function corpoDoAgendamento(a: AgendamentoParaAClinicorp): string {
  const de = partesNoFuso(a.inicio, a.fuso);
  const ate = partesNoFuso(a.fim, a.fuso);
  const corpo: Record<string, unknown> = {
    date: instanteDe({ ano: de.ano, mes: de.mes, dia: de.dia }, a.fuso).toISOString(),
    fromTime: `${doisDigitos(de.hora)}:${doisDigitos(de.minuto)}`,
    toTime: `${doisDigitos(ate.hora)}:${doisDigitos(ate.minuto)}`,
    Dentist_PersonId: a.profissionalId,
    Clinic_BusinessId: a.clinicaId ?? undefined,
    CategoryId: a.categoriaId ?? undefined,
    Procedures: a.procedimento?.trim() || undefined,
  };
  if (a.pacienteId) corpo.Patient_PersonId = a.pacienteId;
  else {
    corpo.PatientName = a.paciente.nome?.trim() || telefoneParaAClinicorp(a.paciente.telefone) || undefined;
    corpo.MobilePhone = telefoneParaAClinicorp(a.paciente.telefone) ?? undefined;
    corpo.Email = a.paciente.email?.trim() || undefined;
  }
  return jsonComInteiros(corpo, CAMPOS_INTEIROS);
}

const primeiroNome = (nome: string | null | undefined): string =>
  (nome ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .trim()
    .split(/\s+/)[0] ?? "";

/**
 * O paciente da Clinicorp com este telefone, se for a MESMA pessoa (ver o
 * cabeçalho). Achar é otimização contra cadastro duplicado: só a credencial
 * recusada interrompe; qualquer outra falha segue sem id.
 */
export async function pacienteDaClinicorp(
  credencial: CredencialDaClinicorp,
  paciente: PacienteDoCrm,
  fetchImpl?: typeof fetch,
): Promise<string | null> {
  const digitos = (paciente.telefone ?? "").replace(/\D/g, "");
  const nome = primeiroNome(paciente.nome);
  if (digitos.length < 8 || !nome) return null;
  let resposta: unknown;
  try {
    resposta = await pedirAClinicorp(credencial, "/patient/get", { parametros: { Phone: digitos }, fetchImpl });
  } catch (erro) {
    if (erro instanceof FalhaDaClinicorp && erro.motivo === "credencial") throw erro;
    return null;
  }
  const achado = (Array.isArray(resposta) ? resposta[0] : resposta) as
    | { PatientId?: unknown; Name?: unknown; Status?: unknown }
    | null
    | undefined;
  const id = achado?.PatientId === undefined || achado?.PatientId === null ? "" : String(achado.PatientId);
  if (!ID.test(id)) return null;
  if (typeof achado?.Status === "string" && achado.Status.toUpperCase() !== "ACTIVE") return null;
  return primeiroNome(typeof achado?.Name === "string" ? achado.Name : null) === nome ? id : null;
}

/** Cria e devolve o id da Clinicorp. Resposta sem id é `formato`. */
export async function criarNaClinicorp(
  credencial: CredencialDaClinicorp,
  agendamento: AgendamentoParaAClinicorp,
  fetchImpl?: typeof fetch,
): Promise<string> {
  const resposta = await pedirAClinicorp(credencial, "/appointment/create_appointment_by_api", {
    corpo: corpoDoAgendamento(agendamento),
    fetchImpl,
  });
  const primeiro = (Array.isArray(resposta) ? resposta[0] : resposta) as { id?: unknown; Status?: unknown } | null;
  const id = primeiro?.id === undefined || primeiro?.id === null ? "" : String(primeiro.id);
  if (!ID.test(id)) throw new FalhaDaClinicorp("formato");
  if (typeof primeiro?.Status === "string" && primeiro.Status.toUpperCase() !== "CREATED") {
    throw new FalhaDaClinicorp("recusada");
  }
  return id;
}

/**
 * Desmarca. `subscriber_id` é obrigatório no corpo pelo Swagger; sem o "ID do
 * assinante" salvo, vai o Usuário API, que o Swagger chama de "ID de acesso ao
 * Sistema" (SUPOSIÇÃO: não medido com credencial real).
 */
export async function desmarcarNaClinicorp(
  credencial: CredencialDaClinicorp,
  id: string,
  fetchImpl?: typeof fetch,
): Promise<void> {
  await pedirAClinicorp(credencial, "/appointment/cancel_appointment", {
    corpo: JSON.stringify({ subscriber_id: credencial.assinante ?? credencial.usuario, id }),
    fetchImpl,
  });
}

const opcaoSchema = (rotulo: "Name" | "Description") => (cru: unknown) => {
  const o = (cru ?? {}) as Record<string, unknown>;
  const id = o.id === undefined || o.id === null ? "" : String(o.id);
  const nome = [o[rotulo], o.BusinessName].find((v) => typeof v === "string" && v.trim()) as string | undefined;
  return ID.test(id) ? [{ id, nome: (nome ?? id).trim().slice(0, 200) }] : [];
};

/** `GET /business/list` → id e nome da clínica. Endereço, e-mail e telefone ficam de fora. */
export function lerClinicasDaClinicorp(resposta: unknown): Array<{ id: string; nome: string }> {
  if (!Array.isArray(resposta)) throw new FalhaDaClinicorp("formato");
  return resposta.flatMap(opcaoSchema("Name"));
}

/** `GET /appointment/list_categories` → id e descrição. */
export function lerCategoriasDaClinicorp(resposta: unknown): Array<{ id: string; nome: string }> {
  if (!Array.isArray(resposta)) throw new FalhaDaClinicorp("formato");
  return resposta.flatMap(opcaoSchema("Description"));
}
