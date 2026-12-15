import { describe, it, expect, vi, afterEach } from 'vitest';
import { toAnalysisResults, filterHistory, loadHistoryGame, COLLECTIONS } from '../src/lib/history';
import type { HistoryEntry } from '../src/lib/history';

afterEach(() => vi.unstubAllGlobals());

const base: HistoryEntry = {
  id: 'x', white: 'A', black: 'B', event: 'E', site: 'S', year: 1900, result: '1-0', eco: 'C00',
  plies: 40, collection: 'tal', absurd: false,
};

describe('history: dados', () => {
  it('collections in quota order sum to 1000', () => {
    expect(COLLECTIONS.map((c) => c.id)).toEqual(['fischer', 'kasparov', 'tal', 'carlsen', 'karpov', 'capablanca', 'morphy', 'anderssen']);
    expect(COLLECTIONS.reduce((s, c) => s + c.quota, 0)).toBe(1000);
  });

  it('toAnalysisResults builds engine-shaped results', () => {
    expect(toAnalysisResults([{ s: { cp: 20 }, b: 'e2e4', pv: ['e2e4', 'e7e5'], s2: { cp: 10 } }])).toEqual([
      { score: { cp: 20 }, bestMove: 'e2e4', pv: ['e2e4', 'e7e5'], lines: [{ score: { cp: 20 }, pv: ['e2e4', 'e7e5'] }, { score: { cp: 10 }, pv: [] }] },
    ]);
    expect(toAnalysisResults([{ s: { mate: 1 }, b: 'd1d8', pv: ['d1d8'] }])[0].lines).toHaveLength(1);
  });

  it('filterHistory ignores accents and case', () => {
    const list: HistoryEntry[] = [
      { ...base, id: 'a', white: 'Capablanca, José Raúl', black: 'Marshall, Frank', site: 'New York', year: 1918, collection: 'capablanca' },
      { ...base, id: 'b', white: 'Tal, Mihail', black: 'Hecht, Hans', site: 'Sao Petersburgo', year: 1962, absurd: true },
      { ...base, id: 'c', white: 'Fischer, Robert James', black: 'Spassky, Boris', event: 'World Championship', year: 1972, collection: 'fischer' },
    ];
    expect(filterHistory(list, { query: 'capablanca' }).map((g) => g.id)).toEqual(['a']);
    expect(filterHistory(list, { query: 'São Petersburgo' }).map((g) => g.id)).toEqual(['b']);
    expect(filterHistory(list, { query: 'TAL' }).map((g) => g.id)).toEqual(['b']);
    expect(filterHistory(list, { query: '1972' }).map((g) => g.id)).toEqual(['c']);
    expect(filterHistory(list, { collection: 'tal', absurd: true }).map((g) => g.id)).toEqual(['b']);
    expect(filterHistory(list, { collection: 'fischer', absurd: true })).toEqual([]);
  });

  it('loadHistoryGame: 404 → null, network error rejects, bad data rejects', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) }) as Response));
    expect(await loadHistoryGame('nada')).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(loadHistoryGame('x')).rejects.toThrow();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: 'x' }) }) as Response));
    await expect(loadHistoryGame('x')).rejects.toThrow('Partida inválida');
  });
});

describe('busca em português (achado da revisão final)', () => {
  const list: HistoryEntry[] = [
    { ...base, id: 'ny', site: 'New York', event: 'New York' },
    { ...base, id: 'mo', site: 'Moscow', event: 'URS-ch' },
    { ...base, id: 'sp', site: 'St Petersburg', event: 'St Petersburg' },
    { ...base, id: 'wc', event: 'World Championship 28th' },
    { ...base, id: 'ca', event: 'Candidats sf1' },
  ];
  it.each([
    ['Nova York', 'ny'], ['nova iorque', 'ny'], ['Moscou', 'mo'], ['São Petersburgo', 'sp'],
    ['mundial', 'wc'], ['candidatos', 'ca'],
  ])('"%s" encontra %s', (q, id) => {
    expect(filterHistory(list, { query: q }).map((g) => g.id)).toEqual([id]);
  });

  it('funciona nos dados publicados', async () => {
    const fs = await import('node:fs');
    const index = JSON.parse(fs.readFileSync('public/history/index.json', 'utf8')) as HistoryEntry[];
    for (const q of ['Nova York', 'Moscou', 'Londres', 'São Petersburgo', 'mundial']) {
      expect(filterHistory(index, { query: q }).length, q).toBeGreaterThan(0);
    }
  });
});
