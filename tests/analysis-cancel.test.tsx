import { act, fireEvent, render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/components/Board', () => ({ default: () => <div data-testid="board" /> }));

const signals: (AbortSignal | undefined)[] = [];
let created = 0;
vi.mock('../src/lib/engine', () => ({
  Engine: {
    create: () => {
      const isLive = created++ % 2 === 1;
      return {
        analyze: (_fen: string, _d: number, _n?: number, signal?: AbortSignal) => {
          if (isLive) signals.push(signal);
          return new Promise(() => {});
        },
        stop: () => {},
        terminate: () => {},
      };
    },
  },
}));

describe('Analysis: análise ao vivo cancela pedidos antigos', () => {
  it('aborts the live request of a position you already left', async () => {
    const { default: Analysis } = await import('../src/pages/Analysis');
    render(
      <MemoryRouter initialEntries={[{ pathname: '/analisar/pgn', state: { pgn: '1. e4 e5 2. Nf3 Nc6 *' } }]}>
        <Routes>
          <Route path="/analisar/:gameId" element={<Analysis />} />
        </Routes>
      </MemoryRouter>,
    );
    for (let i = 0; i < 3; i++) {
      act(() => {
        fireEvent.keyDown(window, { key: 'ArrowRight' });
      });
    }
    await act(async () => {});
    expect(signals.length).toBeGreaterThanOrEqual(4);
    expect(signals.every((s) => s instanceof AbortSignal)).toBe(true);
    expect(signals.slice(0, -1).every((s) => s!.aborted)).toBe(true);
    expect(signals[signals.length - 1]!.aborted).toBe(false);
  });
});
