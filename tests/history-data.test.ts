// Confere os dados publicados em public/history (gerados pelos scripts de build).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { Chess } from 'chess.js';
import { COLLECTIONS } from '../src/lib/history';
import type { HistoryEntry, HistoryGame } from '../src/lib/history';
import { CURATED } from '../src/data/history-curated';

const DIR = path.resolve(__dirname, '../public/history');
const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')) as HistoryEntry[];
const games = index.map((e) => JSON.parse(fs.readFileSync(path.join(DIR, 'games', `${e.id}.json`), 'utf8')) as HistoryGame);

// Refaz as 1000 partidas no chess.js: precisa de mais tempo que o padrão de 5 s.
describe('dados da História', { timeout: 30_000 }, () => {
  it('1000 partidas, ids únicos e seguros, cotas cheias', () => {
    expect(index).toHaveLength(1000);
    expect(new Set(index.map((e) => e.id)).size).toBe(1000);
    for (const e of index) expect(e.id).toMatch(/^[a-z0-9-]+$/);
    for (const c of COLLECTIONS) expect(index.filter((e) => e.collection === c.id).length).toBeGreaterThanOrEqual(c.quota);
    expect(fs.readdirSync(path.join(DIR, 'games'))).toHaveLength(1000);
  });

  it('lances legais e análise completa em todas', () => {
    const bad: string[] = [];
    for (const g of games) {
      const c = new Chess();
      try {
        for (const san of g.moves) c.move(san);
      } catch {
        bad.push(`${g.id}: lance ilegal`);
      }
      if (g.evals.length !== g.moves.length + 1) bad.push(`${g.id}: evals ${g.evals.length}/${g.moves.length + 1}`);
      if (g.plies !== g.moves.length) bad.push(`${g.id}: plies`);
    }
    expect(bad).toEqual([]);
  });

  it('todas as absurdas estão lá, com último lance e resultado certos', () => {
    const absurd = games.filter((g) => g.absurd);
    expect(absurd).toHaveLength(CURATED.length);
    for (const c of CURATED) {
      const g = absurd.find((x) => x.title === c.title);
      expect(g, c.title).toBeDefined();
      expect(g!.moves.at(-1)).toBe(c.lastSan);
      expect(g!.result).toBe(c.result);
      expect(g!.intro).toBe(c.intro);
    }
  });

  it('tem partidas com roque, promoção e en passant', () => {
    let castle = false;
    let promo = false;
    let ep = false;
    for (const g of games) {
      const c = new Chess();
      for (const san of g.moves) {
        const m = c.move(san);
        if (m.isKingsideCastle() || m.isQueensideCastle()) castle = true;
        if (m.isPromotion()) promo = true;
        if (m.isEnPassant()) ep = true;
      }
      if (castle && promo && ep) break;
    }
    expect([castle, promo, ep]).toEqual([true, true, true]);
  });

  it('cabe nos limites de tamanho', () => {
    expect(fs.statSync(path.join(DIR, 'index.json')).size).toBeLessThan(300 * 1024);
    const biggest = Math.max(...index.map((e) => fs.statSync(path.join(DIR, 'games', `${e.id}.json`)).size));
    expect(biggest).toBeLessThan(25 * 1024);
  });
});
