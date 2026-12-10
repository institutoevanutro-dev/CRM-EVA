/**
 * O formato do Guia do CRM e a escolha do idioma.
 *
 * O texto mora em `conteudo-pt.ts` e `conteudo-es.ts`, os dois com este tipo:
 * capítulo ou passo que existe num e falta no outro não compila, e
 * `tests/unit/guia-do-crm.test.ts` confere que os ids batem.
 *
 * `**assim**` marca um rótulo de tela (botão, aba, campo, mensagem). Ele sai em
 * negrito e é o que o teste confere no código: rótulo que sumiu do app reprova
 * o CI, porque o guia envelhece no dia em que a tela muda de nome. Frase de
 * paciente ou exemplo vai entre «aspas» e não é conferida.
 */
import type { Idioma } from "@/lib/i18n/idiomas";

import { GUIA_ES } from "./conteudo-es";
import { GUIA_PT } from "./conteudo-pt";

/** Quem age numa parada do caminho do paciente. */
export type QuemFaz = "sistema" | "equipe" | "paciente";

export interface Parada {
  titulo: string;
  texto: string;
  quem: QuemFaz;
  /** Id do capítulo que explica a parada. */
  capitulo?: string;
}

export interface Item {
  termo: string;
  texto: string;
}

export interface Passo {
  /** Igual nos dois idiomas: é o que liga o pt ao es. */
  id: string;
  titulo: string;
  /** Quem pode fazer, em palavras de papel ("Atendente ou acima"). */
  quem: string;
  paraQueServe: string;
  ondeClicar?: string;
  /** Parágrafos antes da lista. */
  antes?: string[];
  passos?: string[];
  itens?: Item[];
  depois?: string;
  cuidado?: string;
}

export interface Capitulo {
  id: string;
  titulo: string;
  resumo: string;
  quem?: string;
  rota?: Parada[];
  /** Frase depois da rota. */
  notaDaRota?: string;
  passos: Passo[];
}

export interface Guia {
  tela: {
    titulo: string;
    descricao: string;
    capitulos: string;
    paraQueServe: string;
    ondeClicar: string;
    depois: string;
    cuidado: string;
    quemPode: string;
    quemFaz: Record<QuemFaz, string>;
    verCapitulo: string;
    conferido: string;
  };
  capitulos: Capitulo[];
}

export function guiaNoIdioma(idioma: Idioma): Guia {
  return idioma === "es" ? GUIA_ES : GUIA_PT;
}
