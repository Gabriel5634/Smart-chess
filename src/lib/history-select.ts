/**
 * Escolha das 1000 partidas da aba História. Usado só pelos scripts de build
 * (scripts/build-history.ts), nunca pelo site.
 */
import { Chess } from 'chess.js';
import { COLLECTIONS } from './history.ts';
import type { Collection, GameResult, HistoryEntry, HistoryGame } from './history.ts';
import type { Curated } from '../data/history-curated.ts';

export type RawGame = { collection: Collection; order: number; headers: Record<string, string>; moves: string[] };

const HEADER = /^\[(\w+) "([^"]*)"\]/gm;

/** Lê um arquivo PGN. Descarta partidas ilegais e as que começam de uma posição própria (FEN). */
export function parsePgnFile(text: string, collection: Collection): RawGame[] {
  const out: RawGame[] = [];
  const parts = text.replace(/\r/g, '').split(/\n(?=\[Event )/);
  parts.forEach((part, order) => {
    if (!part.trim()) return;
    const headers = Object.fromEntries([...part.matchAll(HEADER)].map((m) => [m[1], m[2]]));
    if (headers.FEN || headers.SetUp === '1') return;
    const c = new Chess();
    try {
      c.loadPgn(part);
    } catch {
      return;
    }
    const moves = c.history();
    if (moves.length === 0) return;
    out.push({ collection, order, headers, moves });
  });
  return out;
}

const FAST = /blitz|rapid|bullet|simul|blind|exhib|\b[135]'/i;

export function isClassical(g: RawGame): boolean {
  if (FAST.test(g.headers.Event ?? '')) return false;
  return g.moves.length >= 20 && g.moves.length <= 150;
}

function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Coleção do jogador pelo nome ("Kasparov, Gary" → kasparov), ou null. */
function collectionOf(name: string): Collection | null {
  const n = fold(name);
  return COLLECTIONS.find((c) => n.includes(c.id))?.id ?? null;
}

function yearOf(g: RawGame): number | null {
  const m = /^(\d{4})/.exec(g.headers.Date ?? '');
  return m ? Number(m[1]) : null;
}

function resultOf(g: RawGame): GameResult | null {
  const r = g.headers.Result;
  return r === '1-0' || r === '0-1' || r === '1/2-1/2' ? r : null;
}

const RANK = new Map(COLLECTIONS.map((c, i) => [c.id, i]));

/**
 * Remove partidas repetidas entre arquivos. Fica a cópia de quem venceu; no empate,
 * a de quem jogou de brancas; se nenhum dos dois for de uma coleção, a primeira na ordem das cotas.
 */
export function dedupe(games: RawGame[]): RawGame[] {
  const groups = new Map<string, RawGame[]>();
  for (const g of games) {
    const key = [fold(g.headers.White ?? ''), fold(g.headers.Black ?? ''), yearOf(g) ?? '', g.moves.join(' ')].join('|');
    const list = groups.get(key);
    if (list) list.push(g);
    else groups.set(key, [g]);
  }
  const out: RawGame[] = [];
  for (const list of groups.values()) {
    if (list.length === 1) {
      out.push(list[0]);
      continue;
    }
    const g = list[0];
    const r = resultOf(g);
    const winner = r === '1-0' ? g.headers.White : r === '0-1' ? g.headers.Black : g.headers.White;
    const want = collectionOf(winner ?? '');
    const pick =
      list.find((x) => x.collection === want) ??
      [...list].sort((a, b) => (RANK.get(a.collection) ?? 99) - (RANK.get(b.collection) ?? 99))[0];
    out.push(pick);
  }
  return out;
}

function slug(s: string): string {
  return fold(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function surname(name: string): string {
  const s = slug(name.includes(',') ? name.split(',')[0] : name);
  return s || 'nn';
}

export function makeId(g: RawGame, taken: Set<string>): string {
  const base = `${g.collection}-${yearOf(g) ?? 'sd'}-${surname(g.headers.White ?? '')}-${surname(g.headers.Black ?? '')}`;
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

const TITLE_EVENT = /world ch|wch|world championship|candidat/i;

/** Ordem de prioridade dentro da cota: mundial/candidatos, vitória do jogador, o resto; depois ano e ordem. */
function priority(g: RawGame): number {
  if (TITLE_EVENT.test(g.headers.Event ?? '')) return 0;
  const r = resultOf(g);
  const won =
    (r === '1-0' && collectionOf(g.headers.White ?? '') === g.collection) ||
    (r === '0-1' && collectionOf(g.headers.Black ?? '') === g.collection);
  return won ? 1 : 2;
}

function byPriority(a: RawGame, b: RawGame): number {
  return priority(a) - priority(b) || (yearOf(a) ?? 9999) - (yearOf(b) ?? 9999) || a.order - b.order;
}

/** Quem recebe as vagas que sobram, nesta ordem (uma por vez, em rodízio). */
const SPARE_ORDER: Collection[] = ['tal', 'fischer', 'kasparov', 'carlsen', 'karpov', 'capablanca'];

export function selectHistory(
  games: RawGame[],
  curated: Curated[],
  quotas: { id: Collection; quota: number }[] = COLLECTIONS,
): { entries: HistoryEntry[]; games: Omit<HistoryGame, 'evals'>[]; moved: number } {
  const all = dedupe(games).filter((g) => resultOf(g) !== null);
  const used = new Set<RawGame>();
  const chosen: { g: RawGame; c?: Curated }[] = [];

  for (const c of curated) {
    const hits = all.filter(
      (g) =>
        !used.has(g) &&
        (g.headers.White ?? '').includes(c.white) &&
        (g.headers.Black ?? '').includes(c.black) &&
        yearOf(g) === c.year &&
        g.moves[g.moves.length - 1] === c.lastSan &&
        resultOf(g) === c.result,
    );
    if (hits.length === 0) throw new Error(`Partida absurda não encontrada: ${c.title}`);
    const g = { ...hits[0], collection: c.collection };
    used.add(hits[0]);
    chosen.push({ g, c });
  }

  const pools = new Map<Collection, RawGame[]>();
  for (const q of quotas) {
    pools.set(q.id, all.filter((g) => g.collection === q.id && !used.has(g) && isClassical(g)).sort(byPriority));
  }

  let missing = 0;
  for (const q of quotas) {
    const already = chosen.filter((x) => x.g.collection === q.id).length;
    const pool = pools.get(q.id)!;
    const take = pool.splice(0, Math.max(0, q.quota - already));
    for (const g of take) chosen.push({ g });
    missing += Math.max(0, q.quota - already - take.length);
  }

  let moved = 0;
  const spare = SPARE_ORDER.filter((id) => pools.has(id));
  while (missing > 0) {
    let progressed = false;
    for (const id of spare) {
      if (missing === 0) break;
      const g = pools.get(id)!.shift();
      if (!g) continue;
      chosen.push({ g });
      missing--;
      moved++;
      progressed = true;
    }
    if (!progressed) throw new Error(`Faltam ${missing} partidas: não há o bastante para completar as cotas.`);
  }

  chosen.sort((a, b) => (yearOf(a.g) ?? 9999) - (yearOf(b.g) ?? 9999) || (RANK.get(a.g.collection)! - RANK.get(b.g.collection)!) || a.g.order - b.g.order);

  const taken = new Set<string>();
  const entries: HistoryEntry[] = [];
  const out: Omit<HistoryGame, 'evals'>[] = [];
  for (const { g, c } of chosen) {
    const id = makeId(g, taken);
    taken.add(id);
    const entry: HistoryEntry = {
      id,
      white: g.headers.White ?? '?',
      black: g.headers.Black ?? '?',
      event: g.headers.Event ?? '',
      site: g.headers.Site ?? '',
      year: yearOf(g),
      result: resultOf(g)!,
      eco: g.headers.ECO ?? '',
      plies: g.moves.length,
      collection: g.collection,
      absurd: Boolean(c),
      ...(c ? { title: c.title } : {}),
    };
    entries.push(entry);
    out.push({ ...entry, moves: g.moves, ...(c ? { intro: c.intro } : {}) });
  }
  return { entries, games: out, moved };
}
