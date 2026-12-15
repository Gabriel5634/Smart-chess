import { Chess } from 'chess.js';
import type { Move } from 'chess.js';

export type Puzzle = { id: string; fen: string; moves: string[]; rating: number; themes: string[] };
export type TryResult = 'correct' | 'wrong' | 'solved';

export const PUZZLE_THEMES: { key: string; label: string }[] = [
  { key: 'mateIn1', label: 'Mate em 1' },
  { key: 'mateIn2', label: 'Mate em 2' },
  { key: 'mateIn3', label: 'Mate em 3' },
  { key: 'fork', label: 'Garfo' },
  { key: 'pin', label: 'Cravada' },
  { key: 'skewer', label: 'Espeto' },
  { key: 'sacrifice', label: 'Sacrifício' },
  { key: 'endgame', label: 'Final' },
  { key: 'discoveredAttack', label: 'Ataque descoberto' },
  { key: 'hangingPiece', label: 'Peça solta' },
  { key: 'backRankMate', label: 'Mate no corredor' },
  { key: 'promotion', label: 'Promoção' },
];

function uciToMove(uci: string) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined };
}

/**
 * Um problema do Lichess: o primeiro lance é do adversário; depois os lances
 * alternam usuário/adversário. Qualquer lance que dê mate também resolve.
 */
export class PuzzleSession {
  readonly puzzle: Puzzle;
  readonly orientation: 'white' | 'black';
  failed = false;
  private chess: Chess;
  private index = 0;

  constructor(p: Puzzle) {
    this.puzzle = p;
    this.chess = new Chess(p.fen);
    this.orientation = this.chess.turn() === 'w' ? 'black' : 'white';
  }

  get fen(): string {
    return this.chess.fen();
  }

  get done(): boolean {
    return this.index >= this.puzzle.moves.length;
  }

  /** Lances já jogados (UCI), para destacar o último. */
  get lastMove(): [string, string] | undefined {
    const h = this.chess.history({ verbose: true });
    const m = h[h.length - 1];
    return m ? [m.from, m.to] : undefined;
  }

  /** Último lance completo (para escolher o som). */
  get lastMoveFull(): Move | undefined {
    const h = this.chess.history({ verbose: true });
    return h[h.length - 1];
  }

  playOpponentMove(): string {
    const uci = this.puzzle.moves[this.index];
    this.chess.move(uciToMove(uci));
    this.index++;
    return uci;
  }

  /** Lança erro se o lance for ilegal. Lance errado não altera a posição. */
  tryMove(uci: string): TryResult {
    const expected = this.puzzle.moves[this.index];
    const probe = new Chess(this.chess.fen());
    probe.move(uciToMove(uci)); // lança se ilegal
    const isExpected = uci.toLowerCase() === expected?.toLowerCase();
    if (!isExpected && !probe.isCheckmate()) {
      this.failed = true;
      return 'wrong';
    }
    this.chess.move(uciToMove(uci));
    this.index++;
    if (probe.isCheckmate() || this.done) {
      this.index = this.puzzle.moves.length;
      return 'solved';
    }
    return 'correct';
  }

  hint(): string {
    return this.puzzle.moves[this.index]?.slice(0, 2) ?? '';
  }

  solution(): string[] {
    return this.puzzle.moves.slice(this.index);
  }
}

const MIN = 600;
const MAX_KEY = 2600;
const STEP = 200;
const cache = new Map<number, Promise<Puzzle[]>>();

export function bucketKey(rating: number): number {
  const k = MIN + Math.floor((rating - MIN) / STEP) * STEP;
  return Math.min(MAX_KEY, Math.max(MIN, k));
}

/** Confere se o problema tem o formato certo e uma posição válida. */
function isValidPuzzle(p: unknown): p is Puzzle {
  if (!p || typeof p !== 'object') return false;
  const x = p as Record<string, unknown>;
  if (
    typeof x.id !== 'string' ||
    typeof x.fen !== 'string' ||
    typeof x.rating !== 'number' ||
    !Array.isArray(x.themes) ||
    !Array.isArray(x.moves) ||
    x.moves.length < 2 ||
    !x.moves.every((m) => typeof m === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m))
  ) {
    return false;
  }
  try {
    new Chess(x.fen);
    return true;
  } catch {
    return false;
  }
}

/**
 * Joga a sequência inteira: um lance ilegal no meio travaria o problema no meio da solução.
 * Fica fora de isValidPuzzle de propósito: conferir os ~1000 problemas de um arquivo levaria
 * quase meio segundo. Os arquivos publicados já são conferidos inteiros nos testes
 * (tests/puzzles.test.ts); aqui só o problema sorteado.
 */
export function isPlayable(p: Puzzle): boolean {
  try {
    const c = new Chess(p.fen);
    for (const m of p.moves) c.move(uciToMove(m));
    return true;
  } catch {
    return false;
  }
}

/** Carrega uma faixa de rating. Uma falha não fica guardada: o próximo pedido tenta de novo. */
export function loadBucket(rating: number): Promise<Puzzle[]> {
  const key = bucketKey(rating);
  let p = cache.get(key);
  if (!p) {
    const url = `${import.meta.env.BASE_URL}puzzles/r${String(key).padStart(4, '0')}.json`;
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`);
        return r.json() as Promise<unknown>;
      })
      .then((data) => {
        if (!Array.isArray(data)) throw new Error(`Arquivo de problemas inválido: ${url}`);
        return data.filter(isValidPuzzle);
      });
    cache.set(key, p);
    p.catch(() => cache.delete(key));
  }
  return p;
}

async function inRange(rating: number, spread: number): Promise<{ puzzles: Puzzle[]; failed: boolean }> {
  const keys = new Set<number>();
  for (let r = rating - spread; r <= rating + spread + STEP; r += STEP) {
    keys.add(bucketKey(Math.min(r, rating + spread)));
  }
  const results = await Promise.allSettled([...keys].map((k) => loadBucket(k)));
  const lists = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  return {
    puzzles: lists.flat().filter((p) => Math.abs(p.rating - rating) <= spread),
    failed: results.some((r) => r.status === 'rejected'),
  };
}

export async function pickPuzzle(rating: number, theme?: string, exclude?: Set<string>): Promise<Puzzle> {
  const ok = (p: Puzzle) => (!theme || p.themes.includes(theme)) && !exclude?.has(p.id);
  let failed = false;
  for (const spread of [150, 300, 600, 2400]) {
    const r = await inRange(rating, spread);
    failed ||= r.failed;
    const options = r.puzzles.filter(ok);
    // Sorteia até achar um problema jogável do começo ao fim.
    while (options.length) {
      const i = Math.floor(Math.random() * options.length);
      if (isPlayable(options[i])) return options[i];
      options.splice(i, 1);
    }
  }
  throw new Error(failed ? 'Falha ao baixar os problemas. Verifique a conexão.' : 'Nenhum problema encontrado');
}
