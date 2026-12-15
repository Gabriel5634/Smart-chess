import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import type { Puzzle } from '../src/lib/puzzles';

const dir = 'public/puzzles';

describe('puzzle data', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  it('has 11 rating buckets', () => expect(files).toHaveLength(11));
  it.each(files)('%s: every puzzle is legal and within its bucket', (f) => {
    const list = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Puzzle[];
    const low = Number(f.slice(1, 5));
    expect(list.length).toBeGreaterThan(800);
    for (const p of list) {
      expect(p.rating).toBeGreaterThanOrEqual(low);
      expect(p.rating).toBeLessThan(low + 200);
      const c = new Chess(p.fen);
      for (const u of p.moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    }
  });
});
