import { describe, it, expect } from 'vitest';
import { parseInfo, parseBestMove } from '../src/lib/uci';

describe('uci', () => {
  it('parses cp info', () => {
    const r = parseInfo('info depth 12 seldepth 18 multipv 1 score cp -35 nodes 1000 nps 5000 time 200 pv e7e5 g1f3');
    expect(r).toEqual({ depth: 12, score: { cp: -35 }, pv: ['e7e5', 'g1f3'] });
  });
  it('parses mate info', () => {
    const r = parseInfo('info depth 20 score mate 3 nodes 10 pv d1h5 g8f6 h5f7');
    expect(r?.score).toEqual({ mate: 3 });
  });
  it('ignores non-pv info', () => {
    expect(parseInfo('info string NNUE evaluation using nn.nnue')).toBeNull();
    expect(parseInfo('info depth 3 currmove e2e4 currmovenumber 1')).toBeNull();
  });
  it('parses bestmove', () => {
    expect(parseBestMove('bestmove e2e4 ponder e7e5')).toBe('e2e4');
    expect(parseBestMove('bestmove e7e8q')).toBe('e7e8q');
    expect(parseBestMove('bestmove (none)')).toBeNull();
    expect(parseBestMove('info depth 1')).toBeNull();
  });
});
