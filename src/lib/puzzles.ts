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

export function loadBucket(rating: number): Promise<Puzzle[]> {
  const key = bucketKey(rating);
  let p = cache.get(key);
  if (!p) {
    const url = `${import.meta.env.BASE_URL}puzzles/r${String(key).padStart(4, '0')}.json`;
    p = fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<Puzzle[]>) : []))
      .catch(() => []);
    cache.set(key, p);
  }
  return p;
}

async function inRange(rating: number, spread: number): Promise<Puzzle[]> {
  const keys = new Set<number>();
  for (let r = rating - spread; r <= rating + spread + STEP; r += STEP) {
    keys.add(bucketKey(Math.min(r, rating + spread)));
  }
  const lists = await Promise.all([...keys].map((k) => loadBucket(k)));
  return lists.flat().filter((p) => Math.abs(p.rating - rating) <= spread);
}

export async function pickPuzzle(rating: number, theme?: string, exclude?: Set<string>): Promise<Puzzle> {
  const ok = (p: Puzzle) => (!theme || p.themes.includes(theme)) && !exclude?.has(p.id);
  for (const spread of [150, 300, 600, 2400]) {
    const options = (await inRange(rating, spread)).filter(ok);
    if (options.length) return options[Math.floor(Math.random() * options.length)];
  }
  throw new Error('Nenhum problema encontrado');
}
