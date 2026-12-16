/**
 * Os 8 níveis do adversário.
 *
 * Força e tempo de resposta são coisas separadas:
 *  - A força vem de `search` (profundidade e nós, iguais em qualquer computador) e de `profile`
 *    (frequência e tamanho dos erros, ver move-select.ts).
 *  - `minResponseMs` só faz o lance não sair instantâneo; não muda o lance escolhido.
 *
 * Não há rating aqui de propósito: só entra na interface depois de calibrado
 * (ver docs/calibration). Imports com `.ts` porque o script de calibração usa este arquivo no Node.
 */
import type { ErrorProfile } from './move-select.ts';

/** Limites da busca. `depth` e `nodes` não dependem da velocidade da máquina: o primeiro que chegar encerra. */
export type SearchSpec = { multipv: number; depth: number; nodes: number };

export type LevelConfig = {
  level: number;
  search: SearchSpec;
  profile: ErrorProfile;
  /** Tempo mínimo até o lance aparecer, em ms (só sensação; não afeta a força). */
  minResponseMs: number;
};

export const LEVELS: LevelConfig[] = [
  {
    level: 1,
    search: { multipv: 12, depth: 2, nodes: 3_000 },
    profile: { errorRate: 0.4, tacticalRate: 0.12, tau: 0.12, maxDelta: 0.55, maxTacticalDelta: 0.6, materialScale: 3, alwaysMateInOne: false },
    minResponseMs: 900,
  },
  {
    level: 2,
    search: { multipv: 12, depth: 3, nodes: 6_000 },
    profile: { errorRate: 0.32, tacticalRate: 0.08, tau: 0.1, maxDelta: 0.45, maxTacticalDelta: 0.5, materialScale: 3.5, alwaysMateInOne: false },
    minResponseMs: 850,
  },
  {
    level: 3,
    search: { multipv: 10, depth: 5, nodes: 15_000 },
    profile: { errorRate: 0.25, tacticalRate: 0.05, tau: 0.08, maxDelta: 0.35, maxTacticalDelta: 0.45, materialScale: 4, alwaysMateInOne: true },
    minResponseMs: 800,
  },
  {
    level: 4,
    search: { multipv: 8, depth: 7, nodes: 40_000 },
    profile: { errorRate: 0.18, tacticalRate: 0.03, tau: 0.06, maxDelta: 0.28, maxTacticalDelta: 0.4, materialScale: 5, alwaysMateInOne: true },
    minResponseMs: 700,
  },
  {
    level: 5,
    search: { multipv: 6, depth: 9, nodes: 100_000 },
    profile: { errorRate: 0.12, tacticalRate: 0.018, tau: 0.045, maxDelta: 0.22, maxTacticalDelta: 0.35, materialScale: 6, alwaysMateInOne: true },
    minResponseMs: 600,
  },
  {
    level: 6,
    search: { multipv: 5, depth: 11, nodes: 250_000 },
    profile: { errorRate: 0.07, tacticalRate: 0.01, tau: 0.035, maxDelta: 0.16, maxTacticalDelta: 0.3, materialScale: 7, alwaysMateInOne: true },
    minResponseMs: 500,
  },
  {
    level: 7,
    search: { multipv: 4, depth: 13, nodes: 350_000 },
    profile: { errorRate: 0.04, tacticalRate: 0.005, tau: 0.025, maxDelta: 0.12, maxTacticalDelta: 0.25, materialScale: 8, alwaysMateInOne: true },
    minResponseMs: 400,
  },
  {
    level: 8,
    search: { multipv: 4, depth: 22, nodes: 1_500_000 },
    profile: { errorRate: 0.015, tacticalRate: 0.004, tau: 0.02, maxDelta: 0.08, maxTacticalDelta: 0.2, materialScale: 9, alwaysMateInOne: true },
    minResponseMs: 300,
  },
];

/**
 * A Lua como adversária: o Stockfish no máximo (rating 3200), sem nenhum erro controlado.
 * Fica fora de LEVELS para não entrar na calibração nem nos 8 níveis; usa `level: 8` só
 * para guardar a partida (o campo `opponent` da partida salva diz que foi contra a Lua).
 */
export const LUA_RATING = 3200;
export const LUA: LevelConfig = {
  level: 8,
  search: { multipv: 1, depth: 24, nodes: 4_000_000 },
  profile: { errorRate: 0, tacticalRate: 0, tau: 0.02, maxDelta: 0, maxTacticalDelta: 0, materialScale: 9, alwaysMateInOne: true },
  minResponseMs: 300,
};

export function levelConfig(level: number): LevelConfig {
  const c = LEVELS[level - 1];
  if (!c) throw new Error(`Nível inválido: ${level}`);
  return c;
}

/**
 * Comandos UCI que põem o motor em força total antes de buscar candidatos.
 * Sempre os três: assim nenhuma opção de um pedido anterior (ou de outra tela) sobra.
 * UCI_LimitStrength anularia o Skill Level e Skill < 20 sortearia o lance por conta própria;
 * o enfraquecimento é todo nosso (move-select.ts), por isso os dois ficam desligados.
 */
export function fullStrengthCommands(multipv: number): string[] {
  return [
    'setoption name UCI_LimitStrength value false',
    'setoption name Skill Level value 20',
    `setoption name MultiPV value ${multipv}`,
  ];
}

export function goCommand(s: SearchSpec): string {
  return `go depth ${s.depth} nodes ${s.nodes}`;
}
