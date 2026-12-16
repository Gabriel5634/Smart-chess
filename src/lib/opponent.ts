/**
 * Um lance do adversário: pede os candidatos ao motor e deixa o move-select escolher.
 * Não depende do navegador: o script de calibração usa a mesma função com outro motor.
 */
import { levelConfig } from './levels.ts';
import type { LevelConfig, SearchSpec } from './levels.ts';
import { selectMove } from './move-select.ts';
import type { CandidateLine, Choice } from './move-select.ts';

/** Candidatos pedidos ao motor quando o lance sorteou tentar um erro tático. */
export const TACTICAL_MULTIPV = 10;

/** O que o adversário precisa de um motor: os N melhores lances com força total. */
export type CandidateSource = {
  candidates(fen: string, spec: SearchSpec): Promise<{ bestMove: string; lines: CandidateLine[] }>;
};

/** Escolhe o lance do nível; null se a posição não tem lances (fim de partida). */
export async function chooseMove(
  source: CandidateSource,
  fen: string,
  level: number | LevelConfig,
  rng: () => number = Math.random,
): Promise<Choice | null> {
  const cfg = typeof level === 'number' ? levelConfig(level) : level;
  // A tentativa de erro tático é sorteada antes da busca: só nesses lances (raros) pedimos mais
  // candidatos, porque entre os poucos melhores de uma busca forte quase nunca há um que perca material.
  const tacticalAttempt = rng() < cfg.profile.tacticalRate;
  const spec = tacticalAttempt
    ? { ...cfg.search, multipv: Math.max(cfg.search.multipv, TACTICAL_MULTIPV) }
    : cfg.search;
  const r = await source.candidates(fen, spec);
  if (!r.bestMove) return null;
  const lines = r.lines.filter((l) => l.pv.length > 0);
  return selectMove(fen, lines.length ? lines : [{ score: { cp: 0 }, pv: [r.bestMove] }], cfg.profile, rng, tacticalAttempt);
}

/** Liga/desliga a espera mínima do lance (os testes desligam para não esperar à toa). */
export const responseTiming = { enabled: true };

/** Espera o que faltar para o lance completar `minMs` desde `startedAt` (performance.now()). */
export function waitMinResponse(startedAt: number, minMs: number): Promise<void> {
  const left = minMs - (performance.now() - startedAt);
  if (!responseTiming.enabled || left <= 0) return Promise.resolve();
  return new Promise((r) => setTimeout(r, left));
}
