/**
 * Matemática da calibração (usada pelo relatório e testada à parte).
 * Elo: E = 1 / (1 + 10^(−d/400)). Empate vale meio ponto.
 */
export type Game = { white: string; black: string; result: '1-0' | '0-1' | '1/2-1/2' };

/** Pontos das brancas numa partida. */
function whitePoints(g: Game): number {
  return g.result === '1-0' ? 1 : g.result === '0-1' ? 0 : 0.5;
}

/** Diferença de Elo que corresponde a uma porcentagem de pontos (0 < s < 1). */
export function scoreToElo(s: number): number {
  if (s <= 0) return -Infinity;
  if (s >= 1) return Infinity;
  const d = -400 * Math.log10(1 / s - 1);
  return d === 0 ? 0 : d;
}

/**
 * Resultado de um confronto do ponto de vista de `player`, com IC 95%.
 * O erro padrão usa a variância observada por partida (vitória/empate/derrota),
 * então empates frequentes estreitam o intervalo como devem.
 */
export function pairElo(games: Game[], player: string) {
  let w = 0;
  let d = 0;
  let l = 0;
  for (const g of games) {
    const p = g.white === player ? whitePoints(g) : 1 - whitePoints(g);
    if (p === 1) w++;
    else if (p === 0) l++;
    else d++;
  }
  const n = games.length;
  const score = (w + d / 2) / n;
  const variance = (w * (1 - score) ** 2 + d * (0.5 - score) ** 2 + l * score ** 2) / n;
  const se = Math.sqrt(variance / n);
  return {
    w,
    d,
    l,
    score,
    elo: scoreToElo(score),
    lo: scoreToElo(score - 1.96 * se),
    hi: scoreToElo(score + 1.96 * se),
  };
}

/**
 * Ajuste conjunto (Bradley–Terry com meio ponto no empate), por Newton completo:
 * a cada passo resolve o sistema linear com a matriz de informação inteira, então converge
 * mesmo numa cadeia de confrontos (L1×L2, L2×L3, …), onde ajustar um jogador por vez é lento.
 * Um prior gaussiano muito fraco (σ ≈ 3900 Elo) só evita ratings infinitos quando um confronto
 * termina 100% a 0%; não puxa resultados normais. Devolve Elo com `anchor` = 0.
 */
export function fitRatings(games: Game[], anchor: string): Record<string, number> {
  const players = [...new Set(games.flatMap((g) => [g.white, g.black]))];
  const n = players.length;
  const idx = new Map(players.map((p, i) => [p, i]));
  const r = new Float64Array(n);
  const K = Math.log(10) / 400;
  const prior = 0.002 * K * K;
  for (let it = 0; it < 200; it++) {
    const grad = new Float64Array(n);
    const info = Array.from({ length: n }, () => new Float64Array(n));
    for (const g of games) {
      const a = idx.get(g.white)!;
      const b = idx.get(g.black)!;
      const e = 1 / (1 + Math.exp(-K * (r[a] - r[b])));
      const s = whitePoints(g);
      const w = K * K * e * (1 - e);
      grad[a] += K * (s - e);
      grad[b] -= K * (s - e);
      info[a][a] += w;
      info[b][b] += w;
      info[a][b] -= w;
      info[b][a] -= w;
    }
    for (let i = 0; i < n; i++) {
      grad[i] -= prior * r[i];
      info[i][i] += prior;
    }
    const step = solve(info, grad);
    let max = 0;
    for (const s of step) max = Math.max(max, Math.abs(s));
    // Passo limitado: longe da solução (resultados 100% a 0%) o Newton pode exagerar.
    const scale = max > 400 ? 400 / max : 1;
    for (let i = 0; i < n; i++) r[i] += step[i] * scale;
    if (max < 1e-6) break;
  }
  const base = r[idx.get(anchor) ?? 0];
  return Object.fromEntries(players.map((p, i) => [p, r[i] - base]));
}

/** Resolve A·x = b por eliminação de Gauss com pivô parcial (A pequena: um jogador por linha). */
function solve(A: Float64Array[], b: Float64Array): Float64Array {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
    [M[c], M[p]] = [M[p], M[c]];
    for (let i = c + 1; i < n; i++) {
      const f = M[i][c] / M[c][c];
      for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j];
    }
  }
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
    x[i] = s / M[i][i];
  }
  return x;
}
