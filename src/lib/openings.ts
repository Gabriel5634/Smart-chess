import catalog from '../data/catalog.json';
import data from '../data/openings.json';

export type Opening = {
  id: string;
  name: string;
  intlName: string;
  eco: string;
  side: 'white' | 'black';
  firstMove: 'e4' | 'd4' | 'outros';
  moves: string[];
  /** Só as aberturas comentadas têm ideia e planos; as do catálogo do Lichess, não. */
  idea?: string;
  plans?: string[];
  trap?: string;
};

/** Aberturas comentadas (scripts/openings-*.txt). */
export const LIBRARY = data as Opening[];

/** Aberturas do Lichess que não estão na biblioteca (scripts/import-lichess.mjs). O último lance é o que dá o nome. */
export const CATALOG: Opening[] = (catalog as string[][]).map(([id, name, intlName, eco, line]) => {
  const moves = line.split(' ');
  const firstMove = moves[0] === 'e4' || moves[0] === 'd4' ? moves[0] : 'outros';
  return { id, name, intlName, eco, side: moves.length % 2 ? 'white' : 'black', firstMove, moves };
});

export const OPENINGS: Opening[] = [...LIBRARY, ...CATALOG];

const BY_ID = new Map(OPENINGS.map((o) => [o.id, o]));

function norm(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function getOpening(id: string): Opening | undefined {
  return BY_ID.get(id);
}

export function filterOpenings(q: string, side?: 'white' | 'black', first?: Opening['firstMove']): Opening[] {
  const nq = norm(q.trim());
  return OPENINGS.filter(
    (o) =>
      (!side || o.side === side) &&
      (!first || o.firstMove === first) &&
      (!nq || norm(o.name).includes(nq) || norm(o.intlName).includes(nq) || norm(o.eco) === nq),
  );
}

/** A abertura mais específica de que esta é continuação. */
export function parentOpening(o: Opening): Opening | undefined {
  let best: Opening | undefined;
  for (const p of OPENINGS) {
    if (p.moves.length >= o.moves.length || (best && p.moves.length <= best.moves.length)) continue;
    if (p.moves.every((m, i) => m === o.moves[i])) best = p;
  }
  return best;
}
