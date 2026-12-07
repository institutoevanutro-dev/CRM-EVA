/**
 * O nome de gente de uma habilidade. O identificador (`objecao-preco`) é o que o
 * agente carrega e o que vai nas chamadas; a tela mostra este nome e guarda o
 * identificador no `title`.
 *
 * As do catálogo da plataforma têm nome escrito à mão (são CHAVES do dicionário:
 * quem pinta passa por `t()`); a que a clínica enviou vira frase pelo próprio
 * identificador, que é só o que se sabe dela.
 */
const DO_CATALOGO: Record<string, string> = {
  "objecao-preco": "Objeção de preço",
  agendamento: "Agendamento",
};

export function nomeDaHabilidade(identificador: string): string {
  const escrito = DO_CATALOGO[identificador];
  if (escrito) return escrito;
  const frase = identificador.replace(/[-_]+/g, " ").trim();
  return frase ? frase.charAt(0).toUpperCase() + frase.slice(1) : identificador;
}
