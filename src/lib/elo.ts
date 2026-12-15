/** Elo simples: o usuário "joga" contra o problema. */
export function updateRating(user: number, puzzle: number, solved: boolean, k = 32): number {
  const expected = 1 / (1 + 10 ** ((puzzle - user) / 400));
  return Math.round(user + k * ((solved ? 1 : 0) - expected));
}
