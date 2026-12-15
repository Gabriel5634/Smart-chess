import data from '../data/openings.json';

export type Opening = {
  id: string;
  name: string;
  intlName: string;
  eco: string;
  side: 'white' | 'black';
  firstMove: 'e4' | 'd4' | 'outros';
  moves: string[];
  idea: string;
  plans: string[];
  trap?: string;
};

export const OPENINGS = data as Opening[];

function norm(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function getOpening(id: string): Opening | undefined {
  return OPENINGS.find((o) => o.id === id);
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
