/**
 * Quem aparece na lista de destinos da janela Encaminhar.
 *
 * A busca filtrava com `rotulo.toLowerCase().includes(termo)`, que ignora caixa
 * mas não acento: quem digitava `joao` não achava "João". Os dois lados passam
 * agora por `termoSemAcento` (`lib/inbox/termo-de-busca.ts`).
 *
 * Portado do projeto original (DeskcommCRM, PR #4078 de @bfs2021, issue #4072).
 *
 * O telefone só era achado quando ele mesmo era o rótulo: duas "Maria" na lista
 * e a busca pelo número de uma delas devolvia "Nenhuma conversa encontrada".
 * Termo que só tem dígitos e pontuação de telefone agora compara também com o
 * telefone gravado, pelas duas grafias do nono dígito (`phoneLookupVariants`),
 * a partir de 4 dígitos (a mesma régua da busca da Inbox: menos que isso casa
 * com quase todo mundo).
 *
 * Portado do projeto original (DeskcommCRM, PR #5698 de samirhvbr).
 */
import { phoneLookupVariants } from "@/lib/channels/phone-variants";
import { termoSemAcento } from "@/lib/inbox/termo-de-busca";

export interface DestinoDeEncaminhamento {
  id: string;
  rotulo: string;
  /** Telefone do contato, em qualquer formatação: a comparação é só por dígitos. */
  telefone?: string | null;
}

/** Filtra pelo termo, preservando a ordem. Termo vazio devolve a lista inteira. */
export function filtrarDestinos<T extends DestinoDeEncaminhamento>(destinos: T[], busca: string): T[] {
  const termo = termoSemAcento(busca.trim());
  if (!termo) return destinos;
  const digitos = /^[+\d\s().-]+$/.test(termo) ? termo.replace(/\D/g, "") : "";
  return destinos.filter(
    (destino) =>
      termoSemAcento(destino.rotulo).includes(termo) ||
      (digitos.length >= 4 &&
        phoneLookupVariants(destino.telefone ?? "").some((numero) => numero.includes(digitos))),
  );
}
