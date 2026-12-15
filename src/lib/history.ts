import type { Score } from './uci';
import type { AnalysisResult } from './engine';

export type Collection = 'fischer' | 'kasparov' | 'tal' | 'carlsen' | 'karpov' | 'capablanca' | 'morphy' | 'anderssen';

/** Coleções na ordem das cotas (a mesma ordem decide quem fica com partidas repetidas). */
export const COLLECTIONS: { id: Collection; name: string; quota: number }[] = [
  { id: 'fischer', name: 'Fischer', quota: 160 },
  { id: 'kasparov', name: 'Kasparov', quota: 160 },
  { id: 'tal', name: 'Tal', quota: 160 },
  { id: 'carlsen', name: 'Carlsen', quota: 160 },
  { id: 'karpov', name: 'Karpov', quota: 140 },
  { id: 'capablanca', name: 'Capablanca', quota: 140 },
  { id: 'morphy', name: 'Morphy', quota: 40 },
  { id: 'anderssen', name: 'Anderssen', quota: 40 },
];

export type GameResult = '1-0' | '0-1' | '1/2-1/2';

export type HistoryEntry = {
  id: string;
  white: string;
  black: string;
  event: string;
  site: string;
  year: number | null;
  result: GameResult;
  eco: string;
  plies: number;
  collection: Collection;
  absurd: boolean;
  title?: string;
};

/** Avaliação pronta de uma posição: s = brancas, b = melhor lance UCI, pv até 6 lances, s2 = 2ª linha. */
export type PositionEval = { s: Score; b: string; pv: string[]; s2?: Score };

export type HistoryGame = HistoryEntry & { moves: string[]; intro?: string; evals: PositionEval[] };

export function toAnalysisResults(evals: PositionEval[]): AnalysisResult[] {
  return evals.map((e) => ({
    score: e.s,
    bestMove: e.b,
    pv: e.pv,
    lines: e.s2 ? [{ score: e.s, pv: e.pv }, { score: e.s2, pv: [] }] : [{ score: e.s, pv: e.pv }],
  }));
}

function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Nomes em português → como aparecem nos PGN (em inglês). Comparação já sem acento e minúscula. */
const ALIASES: [string, string][] = [
  ['nova york', 'new york'],
  ['nova iorque', 'new york'],
  ['moscou', 'moscow'],
  ['londres', 'london'],
  ['sao petersburgo', 'petersburg'],
  ['leningrado', 'leningrad'],
  ['paris', 'paris'],
  ['berlim', 'berlin'],
  ['viena', 'vienna'],
  ['haia', 'hague'],
  ['mundial', 'world ch'],
  ['candidatos', 'candid'],
  ['olimpiada', 'olm'],
];

function queryForms(q: string): string[] {
  const out = [q];
  for (const [pt, en] of ALIASES) if (q.includes(pt)) out.push(q.replace(pt, en));
  if (q.includes('mundial')) out.push(q.replace('mundial', 'wch'));
  return out;
}

export function filterHistory(
  list: HistoryEntry[],
  f: { collection?: Collection; absurd?: boolean; query?: string },
): HistoryEntry[] {
  const q = fold(f.query?.trim() ?? '');
  const forms = queryForms(q);
  return list.filter((g) => {
    if (f.collection && g.collection !== f.collection) return false;
    if (f.absurd && !g.absurd) return false;
    if (!q) return true;
    const hay = fold([g.white, g.black, g.event, g.site, g.year ?? '', g.title ?? ''].join(' '));
    return forms.some((f) => hay.includes(f));
  });
}

/** Calculado na hora: este módulo também roda nos scripts de build (Node), sem import.meta.env. */
const base = () => `${import.meta.env.BASE_URL}history/`;

export async function loadHistoryIndex(): Promise<HistoryEntry[]> {
  const r = await fetch(`${base()}index.json`);
  if (!r.ok) throw new Error(`Não foi possível carregar a lista (HTTP ${r.status}).`);
  const data = (await r.json()) as unknown;
  if (!Array.isArray(data)) throw new Error('Lista de partidas inválida.');
  return data as HistoryEntry[];
}

/** null quando a partida não existe (404). Rejeita em falha de rede ou dados quebrados. */
export async function loadHistoryGame(id: string): Promise<HistoryGame | null> {
  if (!/^[a-z0-9-]+$/.test(id)) return null;
  const r = await fetch(`${base()}games/${id}.json`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Não foi possível carregar a partida (HTTP ${r.status}).`);
  const g = (await r.json()) as Partial<HistoryGame>;
  if (!g || !Array.isArray(g.moves) || !Array.isArray(g.evals) || typeof g.white !== 'string') {
    throw new Error('Partida inválida.');
  }
  return g as HistoryGame;
}
