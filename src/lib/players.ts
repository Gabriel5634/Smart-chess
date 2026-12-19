import PHOTOS from '../data/players.json';

/** Foto de um jogador histórico (Wikimedia Commons), gerada por scripts/fetch-player-photos.mjs. */
export type PlayerPhoto = {
  key: string;
  initial: string;
  name: string;
  file: string;
  author: string;
  license: string;
  url: string;
};

export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q';
export type SideMaterial = { captured: PieceType[]; advantage: number };

const ORDER: PieceType[] = ['p', 'n', 'b', 'r', 'q'];
const VALUE: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const START: Record<PieceType, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };

function fold(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** "Capablanca, Jose Raul" → { last: "Capablanca", first: "Jose Raul" }; sem vírgula, tudo é o nome. */
function split(pgnName: string): { last: string; first: string } {
  const i = pgnName.indexOf(',');
  if (i < 0) return { last: pgnName.trim(), first: '' };
  return { last: pgnName.slice(0, i).trim(), first: pgnName.slice(i + 1).trim() };
}

/** Acha a foto pelo sobrenome; se o PGN traz o primeiro nome, a inicial tem de bater. */
export function findPlayer(pgnName: string): PlayerPhoto | null {
  const { last, first } = split(pgnName);
  if (!first) return null;
  const key = fold(last);
  const initial = fold(first)[0];
  return (PHOTOS as PlayerPhoto[]).find((p) => p.key === key && (!initial || p.initial === initial)) ?? null;
}

/** Nome para mostrar: "Nome Sobrenome"; jogadores com foto usam o nome conhecido. */
export function displayName(pgnName: string): string {
  const photo = findPlayer(pgnName);
  if (photo) return photo.name;
  const { last, first } = split(pgnName);
  return first ? `${first} ${last}` : last;
}

/** Iniciais do primeiro e do último nome. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const a = words[0][0];
  const b = words.length > 1 ? words[words.length - 1][0] : '';
  return (a + b).toUpperCase();
}

/**
 * Peças que cada lado capturou (as que faltam ao adversário) e a vantagem de material.
 * Peça promovida conta como peça a mais, nunca como captura negativa.
 */
export function material(fen: string): Record<'white' | 'black', SideMaterial> {
  const count = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const ch of fen.split(' ')[0]) {
    const t = ch.toLowerCase() as PieceType;
    if (!(t in VALUE)) continue;
    count[ch === t ? 'b' : 'w'][t]++;
  }
  const missing = (side: 'w' | 'b') =>
    ORDER.flatMap((t) => Array<PieceType>(Math.max(0, START[t] - count[side][t])).fill(t));
  const points = (side: 'w' | 'b') => ORDER.reduce((s, t) => s + VALUE[t] * count[side][t], 0);
  const diff = points('w') - points('b');
  return {
    white: { captured: missing('b'), advantage: Math.max(0, diff) },
    black: { captured: missing('w'), advantage: Math.max(0, -diff) },
  };
}
