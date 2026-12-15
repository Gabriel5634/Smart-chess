import { Chess } from 'chess.js';
import type { PieceSymbol } from 'chess.js';
import type { AnalysisResult, Engine, Score } from './engine';
import { scoreToCp, winChance } from './analysis';
import { OPENINGS } from './openings';

export type Classification =
  | 'brilhante'
  | 'otimo'
  | 'melhor'
  | 'excelente'
  | 'bom'
  | 'livro'
  | 'imprecisao'
  | 'erro'
  | 'perdido'
  | 'capivarada';

/** Ordem de exibição na tabela-resumo. */
export const CLASS_ORDER: Classification[] = [
  'brilhante', 'otimo', 'melhor', 'excelente', 'bom', 'livro', 'imprecisao', 'erro', 'perdido', 'capivarada',
];

export const CLASS_INFO: Record<Classification, { label: string; symbol: string; color: string }> = {
  brilhante: { label: 'Brilhante', symbol: '!!', color: '#2bb3b1' },
  otimo: { label: 'Ótimo', symbol: '!', color: '#5a8fd8' },
  melhor: { label: 'Melhor', symbol: '★', color: '#6aaa3a' },
  excelente: { label: 'Excelente', symbol: '✓', color: '#83b64e' },
  bom: { label: 'Bom', symbol: '·', color: '#93ae7c' },
  livro: { label: 'Livro', symbol: '▤', color: '#a88865' },
  imprecisao: { label: 'Imprecisão', symbol: '?!', color: '#e0b43a' },
  erro: { label: 'Erro', symbol: '?', color: '#e0843a' },
  perdido: { label: 'Lance perdido', symbol: '✗', color: '#d4687c' },
  capivarada: { label: 'Capivarada', symbol: '??', color: '#d94545' },
};

/** Chance de vitória das brancas em % (0–100). */
export function winPct(s: Score): number {
  return 50 + 50 * winChance(scoreToCp(s));
}

/**
 * Precisão de um lance (fórmula pública do Lichess, AccuracyPercent). Entradas em % do ponto de vista de quem jogou.
 * O "+ 1" faz parte da fórmula do Lichess: é o bônus de incerteza pela análise imperfeita.
 */
export function moveAccuracy(before: number, after: number): number {
  const diff = Math.max(0, before - after);
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * diff) - 3.166924740191411 + 1;
  return Math.max(0, Math.min(100, raw));
}

export function gameAccuracy(list: number[]): number | null {
  if (list.length === 0) return null;
  return Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10;
}

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** O lance deixa uma peça (não peão) onde o adversário ganha material com ela? */
export function isSacrifice(fen: string, uci: string): boolean {
  let c: Chess;
  let m;
  try {
    c = new Chess(fen);
    m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return false;
  }
  if ((m.piece === 'p' && !m.promotion) || m.piece === 'k') return false;
  const value = VALUE[m.promotion ?? m.piece];
  const captured = m.captured ? VALUE[m.captured] : 0;
  if (value - captured < 2) return false;
  // Só lances legais contam: uma peça cravada não ataca nem defende.
  const to = m.to;
  const takes = c.moves({ verbose: true }).filter((x) => x.to === to);
  if (takes.length === 0) return false;
  let cheapest = Infinity;
  for (const t of takes) {
    c.move(t);
    const recapture = c.moves({ verbose: true }).some((x) => x.to === to);
    c.undo();
    if (!recapture) return true; // pendurada: o adversário ganha a peça de graça
    cheapest = Math.min(cheapest, VALUE[t.piece] || 99);
  }
  return cheapest < value;
}

const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ');
let bookSet: Set<string> | null = null;
function book(): Set<string> {
  if (bookSet) return bookSet;
  bookSet = new Set();
  for (const o of OPENINGS) {
    const c = new Chess();
    for (const m of o.moves) {
      c.move(m);
      bookSet.add(key(c.fen()));
    }
  }
  return bookSet;
}

const STANDARD = key(new Chess().fen());

/** Quantos lances iniciais da partida estão na biblioteca de aberturas. */
export function bookPlies(startFen: string, sanMoves: string[]): number {
  if (key(startFen) !== STANDARD) return 0;
  const c = new Chess();
  let n = 0;
  for (const m of sanMoves) {
    try {
      c.move(m);
    } catch {
      break;
    }
    if (!book().has(key(c.fen()))) break;
    n++;
  }
  return n;
}

/** Valores de vitória em 0..1 do ponto de vista de quem jogou. */
export type ClassifyInput = {
  loss: number;
  isBest: boolean;
  secondLoss: number | null;
  sacrifice: boolean;
  book: boolean;
  winBefore: number;
  winAfter: number;
  opponentErred: boolean;
  recapture: boolean;
};

export function classify(i: ClassifyInput): Classification {
  if (i.book) return 'livro';
  const nearBest = i.isBest || i.loss < 0.005;
  if (nearBest) {
    if (i.sacrifice && i.winBefore < 0.97 && i.winAfter >= 0.5) return 'brilhante';
    if (i.isBest && !i.recapture && i.secondLoss !== null && i.secondLoss >= 0.1) return 'otimo';
    return 'melhor';
  }
  if (i.loss < 0.02) return 'excelente';
  if (i.loss < 0.05) return 'bom';
  if (i.loss < 0.1) return 'imprecisao';
  if (i.opponentErred && i.winAfter >= 0.4) return 'perdido';
  if (i.loss < 0.2) return 'erro';
  return 'capivarada';
}

export function commentFor(c: Classification, san: string, bestSan: string | null): string {
  const best = bestSan ? ` O melhor era ${bestSan}.` : '';
  switch (c) {
    case 'brilhante':
      return `${san} é um lance brilhante! Um sacrifício que funciona.`;
    case 'otimo':
      return `${san} é ótimo: era o único lance bom nesta posição.`;
    case 'melhor':
      return `${san} é o melhor lance.`;
    case 'excelente':
      return `${san} é excelente, quase tão bom quanto o melhor.${best}`;
    case 'bom':
      return `${san} é um bom lance.${best}`;
    case 'livro':
      return `${san} é um lance de teoria (está na biblioteca de aberturas).`;
    case 'imprecisao':
      return `${san} é uma imprecisão.${best}`;
    case 'erro':
      return `${san} é um erro.${best}`;
    case 'perdido':
      return `${san} deixou passar a chance de punir o erro do adversário.${best}`;
    case 'capivarada':
      return `${san} é uma capivarada!${best}`;
  }
}

export type ReviewedMove = {
  ply: number;
  san: string;
  uci: string;
  from: string;
  to: string;
  mover: 'white' | 'black';
  fenBefore: string;
  fenAfter: string;
  classification: Classification;
  /** O lance entrega material (ver isSacrifice). */
  sacrifice: boolean;
  accuracy: number;
  bestUci: string;
  bestSan: string | null;
  bestLineSan: string[];
  comment: string;
};

export type GameReview = {
  positions: AnalysisResult[];
  moves: ReviewedMove[];
  accuracy: { white: number | null; black: number | null };
  counts: { white: Record<Classification, number>; black: Record<Classification, number> };
};

function pvSan(fen: string, pv: string[], max = 8): string[] {
  const out: string[] = [];
  try {
    const c = new Chess(fen);
    for (const u of pv.slice(0, max)) out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san);
  } catch {
    /* linha inválida: corta aqui */
  }
  return out;
}

function emptyCounts(): Record<Classification, number> {
  return Object.fromEntries(CLASS_ORDER.map((c) => [c, 0])) as Record<Classification, number>;
}

/** Monta a revisão lance a lance: cada lance é calculado uma vez, quando chega a posição seguinte. */
export class ReviewBuilder {
  private c: Chess;
  private bookN: number;
  private positions: AnalysisResult[] = [];
  private moves: ReviewedMove[] = [];
  private acc = { white: [] as number[], black: [] as number[] };
  private counts = { white: emptyCounts(), black: emptyCounts() };
  private prevTo: string | null = null;
  private prevClass: Classification | null = null;

  constructor(
    startFen: string,
    private sanMoves: string[],
  ) {
    this.c = new Chess(startFen);
    this.bookN = bookPlies(startFen, sanMoves);
  }

  add(position: AnalysisResult): GameReview {
    this.positions.push(position);
    const i = this.positions.length - 2;
    if (i >= 0 && i < this.sanMoves.length) this.step(i);
    return this.snapshot();
  }

  snapshot(): GameReview {
    return {
      positions: this.positions.slice(),
      moves: this.moves.slice(),
      accuracy: { white: gameAccuracy(this.acc.white), black: gameAccuracy(this.acc.black) },
      counts: { white: { ...this.counts.white }, black: { ...this.counts.black } },
    };
  }

  private step(i: number) {
    const c = this.c;
    const fenBefore = c.fen();
    const mover: 'white' | 'black' = c.turn() === 'w' ? 'white' : 'black';
    const m = c.move(this.sanMoves[i]);
    const uci = m.from + m.to + (m.promotion ?? '');
    const before = this.positions[i];
    const after = this.positions[i + 1];
    const sign = mover === 'white' ? 1 : -1;
    const mine = (sc: Score) => (sign === 1 ? winPct(sc) : 100 - winPct(sc));
    const wb = mine(before.score);
    const wa = mine(after.score);
    const second = before.lines?.[1];
    const secondLoss = second ? Math.max(0, wb - mine(second.score)) / 100 : null;
    const sacrifice = isSacrifice(fenBefore, uci);
    const classification = classify({
      loss: Math.max(0, wb - wa) / 100,
      isBest: uci === before.bestMove,
      secondLoss,
      sacrifice,
      book: i < this.bookN,
      winBefore: wb / 100,
      winAfter: wa / 100,
      opponentErred: this.prevClass === 'erro' || this.prevClass === 'capivarada',
      recapture: Boolean(m.captured) && this.prevTo === m.to,
    });
    const accuracy = moveAccuracy(wb, wa);
    const bestLineSan = pvSan(fenBefore, before.pv);
    const bestSan = bestLineSan[0] ?? null;
    const showBest = bestSan && bestSan !== m.san ? bestSan : null;
    this.acc[mover].push(accuracy);
    this.counts[mover][classification]++;
    this.moves.push({
      ply: i + 1,
      san: m.san,
      uci,
      from: m.from,
      to: m.to,
      mover,
      fenBefore,
      fenAfter: c.fen(),
      classification,
      sacrifice,
      accuracy,
      bestUci: before.bestMove,
      bestSan,
      bestLineSan,
      comment: commentFor(classification, m.san, showBest),
    });
    this.prevTo = m.to;
    this.prevClass = classification;
  }
}

export function buildReview(startFen: string, sanMoves: string[], positions: AnalysisResult[]): GameReview {
  const b = new ReviewBuilder(startFen, sanMoves);
  let r = b.snapshot();
  for (const p of positions) r = b.add(p);
  return r;
}

/** Analisa todas as posições (MultiPV 2) e monta a revisão. */
export async function reviewGame(
  engine: Engine,
  sanMoves: string[],
  depth: number,
  onProgress: (done: number, total: number, partial: GameReview) => void,
  startFen?: string,
): Promise<GameReview> {
  const start = startFen ?? new Chess().fen();
  const c = new Chess(start);
  const fens = [c.fen()];
  for (const m of sanMoves) {
    c.move(m);
    fens.push(c.fen());
  }
  const builder = new ReviewBuilder(start, sanMoves);
  let review = builder.snapshot();
  for (let i = 0; i < fens.length; i++) {
    review = builder.add(await engine.analyze(fens[i], depth, 2));
    onProgress(i + 1, fens.length, review);
  }
  return review;
}
