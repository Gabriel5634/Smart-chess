import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Puzzle } from '../src/lib/puzzles';

type BoardProps = { fen: string; onMove?: (from: string, to: string, p?: string) => boolean };
const board: { props?: BoardProps } = {};
vi.mock('../src/components/Board', () => ({
  default: (props: BoardProps) => {
    board.props = props;
    return <div data-testid="board" />;
  },
}));

const SKEWER: Puzzle = {
  id: 'sk', rating: 1200, themes: [],
  fen: '4q3/7p/8/4k3/8/8/8/R5K1 b - - 0 1',
  moves: ['h7h6', 'a1e1', 'e5d6', 'e1e8'],
};
vi.mock('../src/lib/puzzles', async (orig) => {
  const real = await orig<typeof import('../src/lib/puzzles')>();
  return { ...real, pickPuzzle: async () => SKEWER };
});

afterEach(() => vi.useRealTimers());

describe('Puzzles: visão do passado', () => {
  it('arrow left shows earlier position read-only', async () => {
    vi.useFakeTimers();
    const { default: Puzzles } = await import('../src/pages/Puzzles');
    render(
      <MemoryRouter>
        <Puzzles />
      </MemoryRouter>,
    );
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    expect(board.props!.onMove).toBeDefined();
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowLeft' });
    });
    expect(board.props!.fen).toBe(SKEWER.fen);
    expect(board.props!.onMove).toBeUndefined();
    expect(screen.getByText(/Vendo o passado/)).toBeInTheDocument();
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowRight' });
    });
    expect(board.props!.onMove).toBeDefined();
  });
});

describe('Puzzles: pular', () => {
  it('skipping an unsolved puzzle counts as a failure', async () => {
    vi.useFakeTimers();
    const { getPuzzleRating, getPuzzleHistory } = await import('../src/lib/storage');
    const { default: Puzzles } = await import('../src/pages/Puzzles');
    render(
      <MemoryRouter>
        <Puzzles />
      </MemoryRouter>,
    );
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Pular|Próximo/ }));
      await vi.runAllTimersAsync();
    });
    expect(getPuzzleRating()).toBeLessThan(1200);
    expect(getPuzzleHistory()).toEqual([expect.objectContaining({ id: 'sk', solved: false })]);
  });

  it('next after solving does not change the rating again', async () => {
    vi.useFakeTimers();
    const { getPuzzleRating } = await import('../src/lib/storage');
    const { default: Puzzles } = await import('../src/pages/Puzzles');
    render(
      <MemoryRouter>
        <Puzzles />
      </MemoryRouter>,
    );
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    act(() => {
      board.props!.onMove!('a1', 'e1');
    });
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    act(() => {
      board.props!.onMove!('e1', 'e8');
    });
    const after = getPuzzleRating();
    expect(after).toBeGreaterThan(1200);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
      await vi.runAllTimersAsync();
    });
    expect(getPuzzleRating()).toBe(after);
  });
});
