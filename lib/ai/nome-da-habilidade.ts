/**
 * O nome de gente de uma habilidade. O identificador (`objecao-preco`) é o que o
 * agente carrega e o que vai nas chamadas; a tela mostra este nome e guarda o
 * identificador no `title`.
 *
 * As do catálogo da plataforma têm nome escrito à mão (são CHAVES do dicionário:
 * quem pinta passa por `t()`); a que a clínica enviou vira frase pelo próprio
 * identificador, que é só o que se sabe dela.
 */
// `Map`, não objeto: o identificador vem de fora, e `objeto["constructor"]`
// devolve a função `Object` em vez de "não achei".
const DO_CATALOGO: ReadonlyMap<string, string> = new Map([
  ["objecao-preco", "Objeção de preço"],
  ["agendamento", "Agendamento"],
]);

export function nomeDaHabilidade(identificador: string): string {
  const escrito = DO_CATALOGO.get(identificador);
  if (escrito) return escrito;
  const frase = identificador.replace(/[-_]+/g, " ").trim();
  return frase ? frase.charAt(0).toUpperCase() + frase.slice(1) : identificador;
}

/**
 * O nome que a TELA mostra. Só o do catálogo passa pelo tradutor, porque é texto
 * nosso; o da habilidade que a clínica enviou é dado dela e sai como é (um
 * identificador igual a uma chave do dicionário não vira texto do sistema).
 */
export function nomeDaHabilidadeNaTela(identificador: string, t: (chave: string) => string): string {
  const escrito = DO_CATALOGO.get(identificador);
  return escrito ? t(escrito) : nomeDaHabilidade(identificador);
}
