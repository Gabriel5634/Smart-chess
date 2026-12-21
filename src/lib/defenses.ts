import data from '../data/defenses.json';
import { getOpening } from './openings';
import type { Opening } from './openings';

/** Gerado por scripts/build-defenses.mjs: defesa da biblioteca ou, na falta dela, linha do Stockfish. */
type Entry = { ply: number; opening?: string; line?: string[]; cp?: number };

export type Defense = {
  /** Meios-lances até a posição em que as pretas respondem à abertura. */
  ply: number;
  /** Texto curto: nome da defesa ou os primeiros lances ("7...c5 8.Bc4+ e6"). */
  label: string;
  opening?: Opening;
  line?: string[];
  /** Avaliação em centipeões, do ponto de vista das brancas. */
  cp?: number;
};

const DEFENSES = data as Record<string, Entry>;

/** Melhor defesa das pretas contra uma abertura de brancas. */
export function getDefense(o: Opening): Defense | undefined {
  const e = DEFENSES[o.id];
  if (!e) return undefined;
  const opening = e.opening ? getOpening(e.opening) : undefined;
  if (opening) return { ply: e.ply, opening, label: opening.name };
  if (!e.line) return undefined;
  const n = (e.ply + 1) / 2;
  const [reply, white, next] = e.line;
  return { ply: e.ply, line: e.line, cp: e.cp, label: `${n}...${reply} ${n + 1}.${white} ${next}` };
}

export function defenseVerdict(cp: number): string {
  const value = `${cp > 0 ? '+' : cp < 0 ? '−' : ''}${(Math.abs(cp) / 100).toFixed(1).replace('.', ',')}`;
  const text =
    cp <= -100
      ? 'As pretas ficam com clara vantagem'
      : cp <= -30
        ? 'As pretas ficam um pouco melhor'
        : cp < 40
          ? 'A posição fica equilibrada'
          : 'As brancas ainda ficam um pouco melhor, mas é a resposta mais firme';
  return `${text} (avaliação ${value}).`;
}
