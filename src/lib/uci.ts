export type Score = { cp: number } | { mate: number };

export type InfoLine = { depth: number; multipv: number; score: Score; pv: string[] };

/** Lê uma linha `info` do Stockfish. Só devolve linhas com profundidade, avaliação e variante principal. */
export function parseInfo(line: string): InfoLine | null {
  if (!line.startsWith('info ')) return null;
  const t = line.split(/\s+/);
  const di = t.indexOf('depth');
  const si = t.indexOf('score');
  const pi = t.indexOf('pv');
  if (di < 0 || si < 0 || pi < 0) return null;
  if (t.includes('lowerbound') || t.includes('upperbound')) return null;
  const mpi = t.indexOf('multipv');
  const multipv = mpi >= 0 ? Number(t[mpi + 1]) : 1;
  const kind = t[si + 1];
  const value = Number(t[si + 2]);
  if (!Number.isFinite(value)) return null;
  let score: Score;
  if (kind === 'cp') score = { cp: value };
  else if (kind === 'mate') score = { mate: value };
  else return null;
  return { depth: Number(t[di + 1]), multipv, score, pv: t.slice(pi + 1).filter(Boolean) };
}

export function parseBestMove(line: string): string | null {
  const m = /^bestmove\s+(\S+)/.exec(line);
  if (!m || m[1] === '(none)') return null;
  return m[1];
}
