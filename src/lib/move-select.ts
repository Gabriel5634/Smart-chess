/**
 * Escolha do lance do adversário com erros controlados.
 *
 * Recebe os candidatos que o Stockfish (força total, MultiPV) encontrou e escolhe um
 * de forma ponderada. Nada aqui fala com o motor: é tudo puro e testável com um rng fixo.
 * Usado pelo app (via opponent.ts) e pelo script de calibração, por isso os imports têm `.ts`.
 */
import { Chess } from 'chess.js';
import type { Color, PieceSymbol, Square } from 'chess.js';
import { scoreToCp, winChance } from './analysis.ts';
import type { Score } from './uci.ts';

/** Parâmetros de erro de um nível. Probabilidades por lance; Δ em chance de vitória (0 a 1). */
export type ErrorProfile = {
  /** Chance de cometer um erro "posicional": escolher um lance pior que não perde material. */
  errorRate: number;
  /** Chance de cometer um erro tático: um lance que perde material de verdade. */
  tacticalRate: number;
  /** Escala do tamanho do erro: peso de cada candidato = exp(−Δ/τ). τ maior = erros maiores mais prováveis. */
  tau: number;
  /** Maior Δ que o nível aceita num erro posicional. */
  maxDelta: number;
  /**
   * Maior Δ aceito num erro tático. Separado de maxDelta: um lance que perde material quase sempre
   * tem Δ grande, e com o mesmo teto os níveis altos nunca errariam taticamente.
   */
  maxTacticalDelta: number;
  /** Peso extra contra perder material grande: multiplica por exp(−perda/materialScale) (perda em peões). */
  materialScale: number;
  /** Se true, um mate em 1 encontrado é sempre jogado. */
  alwaysMateInOne: boolean;
};

/** Um lance candidato, com a avaliação já do ponto de vista das brancas (como devolve o Engine). */
export type CandidateLine = { score: Score; pv: string[] };

export type MoveKind = 'melhor' | 'bom' | 'posicional' | 'tatico';

export type CandidateInfo = {
  move: string;
  /** Chance de vitória de quem joga, de 0 a 1. */
  win: number;
  /** Chance de vitória perdida em relação ao melhor candidato. */
  delta: number;
  /** Material perdido (em peões) que a heurística atribui ao lance. 0 se não perde nada. */
  materialLoss: number;
  /** Δ suficiente e perda de material real: erro tático. */
  tactical: boolean;
  mateInOne: boolean;
};

export type Choice = { move: string; kind: MoveKind; candidates: CandidateInfo[] };

/** Diferença máxima de Δ para um lance ainda contar como "bom" (praticamente tão bom quanto o melhor). */
export const GOOD_DELTA = 0.02;
/** Δ mínimo para uma perda de material contar como erro tático (abaixo disso há compensação). */
export const TACTICAL_DELTA = 0.06;
/** Perda mínima de material, em peões, para um lance contar como tático. */
export const TACTICAL_MATERIAL = 2;

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function moverWin(score: Score, mover: Color): number {
  const cp = scoreToCp(score) * (mover === 'w' ? 1 : -1);
  return (winChance(cp) + 1) / 2;
}

function material(c: Chess, side: Color): number {
  let sum = 0;
  for (const row of c.board()) for (const p of row) if (p) sum += (p.color === side ? 1 : -1) * VALUE[p.type];
  return sum;
}

function playUci(c: Chess, uci: string): boolean {
  try {
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return true;
  } catch {
    return false;
  }
}

/**
 * Troca estática (SEE) numa casa: quanto o lado a jogar ganha capturando ali, podendo parar
 * quando quiser. Usa lances legais de verdade, então cravadas e peças "atrás" (raio X) contam.
 */
function exchangeGain(c: Chess, sq: Square, depth = 0): number {
  if (depth > 8) return 0;
  const target = c.get(sq);
  if (!target) return 0;
  // Só gera lances das peças que atacam a casa (bem mais barato que todos os lances).
  const captures = c
    .attackers(sq, c.turn())
    .flatMap((from) => c.moves({ square: from, verbose: true }))
    .filter((m) => m.to === sq && m.captured);
  if (!captures.length) return 0;
  // A peça de menor valor captura primeiro.
  captures.sort((a, b) => VALUE[a.piece] - VALUE[b.piece]);
  const m = captures[0];
  const gained = VALUE[target.type] + (m.promotion ? VALUE[m.promotion] - 1 : 0);
  c.move(m);
  const reply = exchangeGain(c, sq, depth + 1);
  c.undo();
  return Math.max(0, gained - reply);
}

/**
 * Quanto material o lance entrega, em peões, do ponto de vista de quem o jogou.
 * Duas visões, fica a maior:
 *  1. SEE: depois do lance, o adversário ganha material capturando alguma peça nossa?
 *  2. Variante principal: material no fim da linha do motor (até 10 meios-lances), que pega
 *     táticas além de uma troca simples (garfo, cravada, peça presa).
 * As duas são heurísticas; a avaliação do motor (Δ) é que decide se houve erro.
 */
export function materialLoss(fen: string, line: CandidateLine): number {
  const c = new Chess(fen);
  const mover = c.turn();
  const before = material(c, mover);
  if (!line.pv.length || !playUci(c, line.pv[0])) return 0;

  // 1) SEE nas casas das nossas peças atacadas.
  let see = 0;
  const opp: Color = mover === 'w' ? 'b' : 'w';
  for (const row of c.board()) {
    for (const p of row) {
      if (!p || p.color !== mover || p.type === 'k') continue;
      if (!c.isAttacked(p.square, opp)) continue;
      see = Math.max(see, exchangeGain(c, p.square));
    }
  }
  const afterMove = material(c, mover);
  const seeLoss = before - afterMove + see;

  // 2) Material no fim da variante principal.
  for (const uci of line.pv.slice(1, 10)) if (!playUci(c, uci)) break;
  const pvLoss = before - material(c, mover);

  return Math.max(0, seeLoss, pvLoss);
}

/** Avalia os candidatos: chance de vitória, Δ, perda de material e se é erro tático. */
export function describeCandidates(fen: string, lines: CandidateLine[]): CandidateInfo[] {
  const c = new Chess(fen);
  const mover = c.turn();
  const seen = new Set<string>();
  const out: CandidateInfo[] = [];
  for (const l of lines) {
    const move = l.pv[0];
    if (!move || seen.has(move)) continue;
    seen.add(move);
    out.push({
      move,
      win: moverWin(l.score, mover),
      delta: 0,
      materialLoss: 0,
      tactical: false,
      mateInOne: 'mate' in l.score && l.score.mate * (mover === 'w' ? 1 : -1) === 1,
    });
  }
  const best = Math.max(...out.map((o) => o.win));
  for (let i = 0; i < out.length; i++) {
    const o = out[i];
    o.delta = Math.max(0, best - o.win);
    o.materialLoss = materialLoss(fen, lines.find((l) => l.pv[0] === o.move)!);
    o.tactical = o.delta >= TACTICAL_DELTA && o.materialLoss >= TACTICAL_MATERIAL;
  }
  return out;
}

function weighted<T>(items: T[], weight: (t: T) => number, rng: () => number): T | undefined {
  const ws = items.map(weight);
  const total = ws.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return undefined;
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= ws[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

/**
 * Escolhe o lance. Ordem de decisão a cada jogada:
 *  1. com probabilidade `tacticalRate`, tenta um erro tático (entre os candidatos que perdem material);
 *     quem chama pode sortear isso antes (`tacticalAttempt`) para pedir mais candidatos ao motor;
 *  2. senão, com probabilidade `errorRate` no total, um erro posicional (pior, mas sem perder material);
 *  3. senão, um lance bom (Δ ≤ GOOD_DELTA), quase sempre o melhor.
 * Se o tipo sorteado não tiver candidato, cai para o próximo. Erros respeitam maxDelta (posicional)
 * e maxTacticalDelta (tático).
 */
export function selectMove(
  fen: string,
  lines: CandidateLine[],
  p: ErrorProfile,
  rng: () => number,
  tacticalAttempt?: boolean,
): Choice {
  return chooseFrom(describeCandidates(fen, lines), p, rng, tacticalAttempt);
}

/** Só o sorteio, sobre candidatos já avaliados (barato: dá para repetir milhares de vezes). */
export function chooseFrom(
  candidates: CandidateInfo[],
  p: ErrorProfile,
  rng: () => number,
  tacticalAttempt?: boolean,
): Choice {
  if (!candidates.length) throw new Error('Nenhum candidato para escolher.');
  const best = candidates.reduce((a, b) => (b.win > a.win ? b : a));
  const done = (c: CandidateInfo, kind: MoveKind): Choice => ({ move: c.move, kind, candidates });
  if (candidates.length === 1) return done(best, 'melhor');
  if (p.alwaysMateInOne) {
    const mate = candidates.find((c) => c.mateInOne);
    if (mate) return done(mate, 'melhor');
  }

  const allowed = candidates.filter((c) => c.delta <= p.maxDelta);
  const errWeight = (c: CandidateInfo) => Math.exp(-c.delta / p.tau) * Math.exp(-c.materialLoss / p.materialScale);
  const attempt = tacticalAttempt ?? rng() < p.tacticalRate;
  if (attempt) {
    const pick = weighted(
      candidates.filter((c) => c.tactical && c.delta <= p.maxTacticalDelta),
      errWeight,
      rng,
    );
    if (pick) return done(pick, 'tatico');
  }
  // Condicional ao "não errou taticamente", para que o total de erros posicionais seja errorRate.
  if (rng() < p.errorRate / Math.max(1e-9, 1 - p.tacticalRate)) {
    const pick = weighted(
      allowed.filter((c) => !c.tactical && c.delta > GOOD_DELTA),
      errWeight,
      rng,
    );
    if (pick) return done(pick, 'posicional');
  }
  const good = candidates.filter((c) => c.delta <= GOOD_DELTA);
  const pick = weighted(good, (c) => Math.exp(-c.delta / 0.005), rng) ?? best;
  return done(pick, pick === best ? 'melhor' : 'bom');
}

/** Gerador pseudoaleatório com semente (mulberry32), para testes e calibração reproduzíveis. */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
