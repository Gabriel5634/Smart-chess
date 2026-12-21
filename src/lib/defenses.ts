import catalog from '../data/catalog-defenses.json';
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

/** Aberturas do catálogo: id da defesa da biblioteca ou [linha do motor, avaliação]. */
const CATALOG_DEFENSES = catalog as unknown as Record<string, string | [string, number]>;

function entryFor(o: Opening): Entry | undefined {
  const c = CATALOG_DEFENSES[o.id];
  if (!c) return DEFENSES[o.id];
  const ply = o.moves.length;
  return typeof c === 'string' ? { ply, opening: c } : { ply, line: c[0].split(' '), cp: c[1] };
}

/** Melhor defesa das pretas contra uma abertura de brancas. */
export function getDefense(o: Opening): Defense | undefined {
  const e = entryFor(o);
  if (!e) return undefined;
  const opening = e.opening ? getOpening(e.opening) : undefined;
  if (opening) return { ply: e.ply, opening, label: opening.name };
  if (!e.line) return undefined;
  const n = (e.ply + 1) / 2;
  const [reply, white, next] = e.line;
  const label = [`${n}...${reply}`, white && `${n + 1}.${white}`, next].filter(Boolean).join(' ');
  return { ply: e.ply, line: e.line, cp: e.cp, label };
}

/** A partir daqui a avaliação é mate, não centipeões (ver scripts/build-defenses.mjs). */
const MATE = 10000;

export function defenseVerdict(cp: number): string {
  if (cp <= -MATE) return 'As pretas têm mate forçado.';
  if (cp >= MATE) return 'As brancas têm mate forçado; esta é a resposta que mais resiste.';
  const value = `${cp > 0 ? '+' : cp < 0 ? '−' : ''}${(Math.abs(cp) / 100).toFixed(1).replace('.', ',')}`;
  const text =
    cp <= -100
      ? 'As pretas ficam com clara vantagem'
      : cp <= -30
        ? 'As pretas ficam um pouco melhor'
        : cp < 40
          ? 'A posição fica equilibrada'
          : cp < 150
            ? 'As brancas ainda ficam um pouco melhor, mas é a resposta mais firme'
            : 'As brancas ficam com clara vantagem, mas é a resposta mais firme';
  return `${text} (avaliação ${value}).`;
}
