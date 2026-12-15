import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { OPENINGS, getOpening, filterOpenings } from '../src/lib/openings';

describe('openings', () => {
  it('has 50 white and 50 black', () => {
    expect(OPENINGS.filter((o) => o.side === 'white')).toHaveLength(50);
    expect(OPENINGS.filter((o) => o.side === 'black')).toHaveLength(50);
  });
  it('ids unique', () => {
    expect(new Set(OPENINGS.map((o) => o.id)).size).toBe(OPENINGS.length);
  });
  it('names unique', () => {
    expect(new Set(OPENINGS.map((o) => o.name)).size).toBe(OPENINGS.length);
  });
  it.each(OPENINGS.map((o) => [o.id, o] as const))('all move sequences legal: %s', (_id, o) => {
    const c = new Chess();
    for (const m of o.moves) expect(() => c.move(m), `${o.id}: ${m}`).not.toThrow();
  });
  it('moves length between 12 and 24 plies', () => {
    for (const o of OPENINGS) {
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
    for (const o of OPENINGS) {
      expect(o.idea.length, o.id).toBeGreaterThan(40);
      expect(o.plans.length, o.id).toBeGreaterThanOrEqual(2);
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
});
