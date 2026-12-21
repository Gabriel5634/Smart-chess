import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { CATALOG, LIBRARY, OPENINGS, getOpening, filterOpenings, parentOpening } from '../src/lib/openings';

describe('openings', () => {
  it('library has 149 white and 141 black', () => {
    expect(LIBRARY.filter((o) => o.side === 'white')).toHaveLength(149);
    expect(LIBRARY.filter((o) => o.side === 'black')).toHaveLength(141);
  });
  it('move sequences unique', () => {
    expect(new Set(OPENINGS.map((o) => o.moves.join(' '))).size).toBe(OPENINGS.length);
  });
  it('includes the Alien Gambit, with the knight sacrifice on f7', () => {
    const o = filterOpenings('alien', 'white', 'e4')[0];
    expect(o.id).toBe('gambito-alien');
    expect(o.moves.slice(0, 11).join(' ')).toBe('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7');
  });
  it('ids unique', () => {
    expect(new Set(OPENINGS.map((o) => o.id)).size).toBe(OPENINGS.length);
  });
  it('names unique', () => {
    expect(new Set(OPENINGS.map((o) => o.name)).size).toBe(OPENINGS.length);
  });
  it.each(LIBRARY.map((o) => [o.id, o] as const))('all move sequences legal: %s', (_id, o) => {
    const c = new Chess();
    for (const m of o.moves) expect(c.move(m).san, `${o.id}: ${m}`).toBe(m);
  });
  it('moves length between 12 and 24 plies', () => {
    for (const o of LIBRARY) {
      expect(o.moves.length, o.id).toBeGreaterThanOrEqual(12);
      expect(o.moves.length, o.id).toBeLessThanOrEqual(24);
    }
  });
  it('first move matches firstMove field', () => {
    for (const o of OPENINGS) {
      const expected = o.moves[0] === 'e4' ? 'e4' : o.moves[0] === 'd4' ? 'd4' : 'outros';
      expect(o.firstMove, o.id).toBe(expected);
    }
  });
  it('eco matches pattern', () => {
    for (const o of OPENINGS) expect(o.eco, o.id).toMatch(/^[A-E]\d\d$/);
  });
  it('idea non-empty and plans >= 2', () => {
    for (const o of LIBRARY) {
      expect(o.idea!.length, o.id).toBeGreaterThan(40);
      expect(o.plans!.length, o.id).toBeGreaterThanOrEqual(2);
    }
  });
  it('getOpening finds by id', () => {
    expect(getOpening(OPENINGS[0].id)).toBe(OPENINGS[0]);
    expect(getOpening('nao-existe')).toBeUndefined();
  });
  it("filterOpenings('siciliana') finds Defesa Siciliana", () => {
    expect(filterOpenings('siciliana').some((o) => o.name.startsWith('Defesa Siciliana'))).toBe(true);
  });
  it("filterOpenings('italiana') ignores accents and case", () => {
    expect(filterOpenings('ITALIANA').some((o) => o.name.includes('Italiana'))).toBe(true);
    expect(filterOpenings('indiana').length).toBe(0);
    expect(filterOpenings('india do rei').some((o) => o.name.includes('Índia do Rei'))).toBe(true);
  });
  it('filters by side and first move', () => {
    const r = filterOpenings('', 'black', 'd4');
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((o) => o.side === 'black' && o.firstMove === 'd4')).toBe(true);
  });
  it('catalog lines are legal and never repeat a position, not even by transposition', () => {
    const end = (moves: string[]) => {
      const c = new Chess();
      for (const m of moves) expect(c.move(m).san).toBe(m);
      return c.fen().split(' ').slice(0, 4).join(' ');
    };
    const seen = new Set(LIBRARY.map((o) => end(o.moves)));
    for (const o of CATALOG) {
      const position = end(o.moves);
      expect(seen.has(position), o.id).toBe(false);
      seen.add(position);
    }
  }, 30_000);
  it('names unique ignoring case, accents and punctuation', () => {
    const plain = (s: string) => s.normalize('NFD').replace(/[^a-z0-9 ]/gi, '').toLowerCase();
    expect(new Set(OPENINGS.map((o) => plain(o.intlName))).size).toBe(OPENINGS.length);
    expect(new Set(OPENINGS.map((o) => plain(o.name))).size).toBe(OPENINGS.length);
  });
  it('parentOpening finds the most specific opening the line comes from', () => {
    for (const o of CATALOG.slice(0, 200)) {
      const p = parentOpening(o);
      if (p) expect(o.moves.slice(0, p.moves.length)).toEqual(p.moves);
    }
    expect(parentOpening(getOpening('amar-opening-paris-gambit')!)?.moves).toEqual(['Nh3']);
  });
});
