import { describe, it, expect } from 'vitest';
import { parsePgnFile, isClassical, dedupe, makeId, selectHistory } from '../src/lib/history-select';
import type { RawGame } from '../src/lib/history-select';
import { CURATED } from '../src/data/history-curated';
import type { Curated } from '../src/data/history-curated';

const PGN = `[Event "Linares"]
[Site "Linares"]
[Date "1994.??.??"]
[White "Karpov, Anatoly"]
[Black "Topalov, Veselin"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 1-0

[Event "Casual"]
[Site "?"]
[Date "1900.??.??"]
[White "A"]
[Black "B"]
[Result "1-0"]

1. e4 e5 2. Ke3 1-0

[Event "Odds"]
[FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN1 w Qkq - 0 1"]
[White "A"]
[Black "B"]
[Result "1-0"]

1. e4 1-0

[Event "London"]
[Site "London"]
[Date "1851.??.??"]
[White "Anderssen, Adolf"]
[Black "Kieseritzky, Lionel"]
[Result "0-1"]

1. e4 e5 2. f4 exf4 0-1
`;

let order = 0;
function raw(over: Partial<RawGame> & { white?: string; black?: string; event?: string; date?: string; result?: string; plies?: number }): RawGame {
  const plies = over.plies ?? 40;
  return {
    collection: over.collection ?? 'tal',
    order: over.order ?? order++,
    headers: {
      Event: over.event ?? 'Riga',
      Site: 'Riga',
      Date: over.date ?? '1960.??.??',
      White: over.white ?? 'Tal, Mihail',
      Black: over.black ?? `Rival${order}, X`,
      Result: over.result ?? '1-0',
      ECO: 'B00',
    },
    moves: over.moves ?? Array.from({ length: plies }, (_, i) => `m${i}-${order}`),
  };
}

describe('parsePgnFile', () => {
  it('reads legal games and skips illegal ones and FEN starts', () => {
    const games = parsePgnFile(PGN, 'karpov');
    expect(games.map((g) => g.headers.White)).toEqual(['Karpov, Anatoly', 'Anderssen, Adolf']);
    expect(games[0].moves).toEqual(['e4', 'e5', 'Nf3', 'Nc6']);
    expect(games[0].collection).toBe('karpov');
  });
});

describe('isClassical', () => {
  it('drops fast, simul, blind and too short/long games', () => {
    expect(isClassical(raw({ event: 'Moscow blitz' }))).toBe(false);
    expect(isClassical(raw({ event: 'Tal Memorial Rapid' }))).toBe(false);
    expect(isClassical(raw({ event: "Hoogovens 5'" }))).toBe(false);
    expect(isClassical(raw({ event: 'Simul, 30b' }))).toBe(false);
    expect(isClassical(raw({ event: 'Blindfold exhibition' }))).toBe(false);
    expect(isClassical(raw({ plies: 19 }))).toBe(false);
    expect(isClassical(raw({ plies: 151 }))).toBe(false);
    expect(isClassical(raw({ event: 'Linares', plies: 60 }))).toBe(true);
  });
});

describe('dedupe', () => {
  const moves = ['e4', 'c5', 'Nf3', 'e6'];
  it('keeps the copy of the winner', () => {
    const a = raw({ collection: 'karpov', white: 'Karpov, Anatoly', black: 'Kasparov, Gary', result: '0-1', moves });
    const b = raw({ collection: 'kasparov', white: 'Karpov, Anatoly', black: 'Kasparov, Gary', result: '0-1', moves });
    expect(dedupe([a, b]).map((g) => g.collection)).toEqual(['kasparov']);
  });
  it('draw stays with White', () => {
    const a = raw({ collection: 'karpov', white: 'Karpov, Anatoly', black: 'Kasparov, Gary', result: '1/2-1/2', moves });
    const b = raw({ collection: 'kasparov', white: 'Karpov, Anatoly', black: 'Kasparov, Gary', result: '1/2-1/2', moves });
    expect(dedupe([b, a]).map((g) => g.collection)).toEqual(['karpov']);
  });
});

describe('makeId', () => {
  it('slugifies surnames and avoids collisions', () => {
    const g = raw({ collection: 'capablanca', white: 'Capablanca, José Raúl', black: 'Marshall, Frank', date: '1918.??.??' });
    const taken = new Set<string>();
    const id1 = makeId(g, taken);
    taken.add(id1);
    expect(id1).toBe('capablanca-1918-capablanca-marshall');
    expect(makeId(g, taken)).toBe('capablanca-1918-capablanca-marshall-2');
  });
});

describe('selectHistory', () => {
  const quotas = [
    { id: 'tal' as const, quota: 3 },
    { id: 'fischer' as const, quota: 3 },
  ];
  const curated: Curated[] = [
    { collection: 'tal', white: 'Tal', black: 'Casual', year: 1950, lastSan: 'Qh7#', result: '1-0', title: 'Teste', intro: 'Uma. Duas.' },
  ];
  function pool(): RawGame[] {
    order = 0;
    return [
      raw({ collection: 'tal', white: 'Tal, Mihail', black: 'Casual, X', date: '1950.??.??', event: 'casual game', plies: 18, moves: [...Array(17).fill('x'), 'Qh7#'] }),
      raw({ collection: 'tal', event: 'World Championship', date: '1961.??.??' }),
      raw({ collection: 'tal', event: 'Riga', date: '1955.??.??', result: '0-1' }),
      raw({ collection: 'tal', event: 'Riga', date: '1956.??.??', result: '1-0' }),
      raw({ collection: 'tal', event: 'Riga', date: '1957.??.??', result: '1-0' }),
      raw({ collection: 'fischer', white: 'Fischer, Robert James', event: 'USA-ch', date: '1963.??.??' }),
    ];
  }

  it('curated games bypass filters, priority order, shortfall goes to Tal', () => {
    const r = selectHistory(pool(), curated, quotas);
    expect(r.entries).toHaveLength(6);
    expect(r.moved).toBe(2);
    const tal = r.entries.filter((e) => e.collection === 'tal');
    expect(tal).toHaveLength(5);
    const absurd = r.entries.find((e) => e.absurd)!;
    expect(absurd.title).toBe('Teste');
    expect(r.games.find((g) => g.id === absurd.id)!.intro).toBe('Uma. Duas.');
    // Sem vagas sobrando: entram o mundial (1961) e a vitória mais antiga (1956); a derrota fica de fora.
    const exact = selectHistory(pool(), curated, [{ id: 'tal', quota: 3 }, { id: 'fischer', quota: 1 }]);
    expect(exact.moved).toBe(0);
    expect(exact.entries.filter((e) => e.collection === 'tal').map((e) => e.year).sort()).toEqual([1950, 1956, 1961]);
  });

  it('is deterministic', () => {
    expect(selectHistory(pool(), curated, quotas)).toEqual(selectHistory(pool(), curated, quotas));
  });

  it('fails loudly when a curated game is missing', () => {
    expect(() => selectHistory(pool().slice(1), curated, quotas)).toThrow(/Teste/);
  });
});

describe('CURATED', () => {
  it('has titles, short intros, and the Immortal ends in Be7#', () => {
    expect(CURATED.length).toBeGreaterThanOrEqual(20);
    for (const c of CURATED) {
      expect(c.title.trim()).not.toBe('');
      const sentences = c.intro.split(/[.!?](\s|$)/).filter((s) => s && s.trim().length > 2);
      expect(sentences.length).toBeGreaterThanOrEqual(2);
      expect(sentences.length).toBeLessThanOrEqual(4);
    }
    const imortal = CURATED.find((c) => c.white === 'Anderssen' && c.black === 'Kieseritzky')!;
    expect(imortal).toMatchObject({ lastSan: 'Be7#', result: '1-0', year: 1851 });
  });
});

describe('fatos das introduções (achados da revisão final)', () => {
  it('sem as afirmações duvidosas', () => {
    const all = CURATED.map((c) => `${c.title} ${c.intro}`).join('\n');
    expect(all).not.toContain('Primeira vitória contra Anand');
    expect(all).not.toMatch(/guardou um ataque surpresa|devolve o material/);
    expect(all).not.toContain('tabuleiro inteiro');
  });
});
