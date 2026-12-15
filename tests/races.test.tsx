import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Puzzle } from '../src/lib/puzzles';

type BoardProps = { onMove?: (from: string, to: string, p?: string) => boolean };
const board: { onMove?: BoardProps['onMove'] } = {};

vi.mock('../src/components/Board', () => ({
  default: (props: BoardProps) => {
    board.onMove = props.onMove;
    return <div data-testid="board" />;
  },
}));

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

const plays: ReturnType<typeof deferred<string>>[] = [];
vi.mock('../src/lib/engine', () => ({
  Engine: {
    create: () => ({
      candidates: () => {
        const d = deferred<string>();
        plays.push(d);
        // O motor responde com um único candidato: o lance que o teste mandar.
        return d.promise.then((m) => ({ bestMove: m, lines: m ? [{ score: { cp: 0 }, pv: [m] }] : [] }));
      },
      newGame: async () => {},
      analyze: () => new Promise(() => {}),
      stop: () => {},
      terminate: () => {},
    }),
  },
}));

const picks: ReturnType<typeof deferred<Puzzle>>[] = [];
vi.mock('../src/lib/puzzles', async (orig) => {
  const real = await orig<typeof import('../src/lib/puzzles')>();
  return {
    ...real,
    pickPuzzle: () => {
      const d = deferred<Puzzle>();
      picks.push(d);
      return d.promise;
    },
  };
});

beforeEach(() => {
  plays.length = 0;
  picks.length = 0;
});

describe('Play races', () => {
  it('new game while engine is thinking does not freeze the board', async () => {
    const { default: Play } = await import('../src/pages/Play');
    render(
      <MemoryRouter>
        <Play />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Nível 8' }));
    fireEvent.click(screen.getByText('Começar partida'));
    let ok = false;
    act(() => {
      ok = board.onMove!('e2', 'e4');
    });
    expect(ok).toBe(true);
    expect(screen.getByText('Stockfish pensando…')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Nova partida'));
    fireEvent.click(screen.getByText('Começar partida'));
    await act(async () => {
      plays[0].resolve('e7e5');
    });
    act(() => {
      ok = board.onMove!('d2', 'd4');
    });
    expect(ok).toBe(true);
  });
});

const mk = (id: string, fen: string, moves: string[]): Puzzle => ({ id, rating: 1200, themes: [], fen, moves });
const SKEWER = ['4q3/7p/8/4k3/8/8/8/R5K1 b - - 0 1', ['h7h6', 'a1e1', 'e5d6', 'e1e8']] as const;
const BACKRANK = ['7k/6pp/8/8/8/8/r7/3RR1K1 b - - 0 1', ['a2a3', 'd1d8']] as const;

describe('Puzzles races', () => {
  it('a slow older load does not replace the newest puzzle', async () => {
    const { default: Puzzles } = await import('../src/pages/Puzzles');
    render(
      <MemoryRouter>
        <Puzzles />
      </MemoryRouter>,
    );
    expect(picks).toHaveLength(1);
    fireEvent.click(screen.getByText('Próximo'));
    expect(picks).toHaveLength(2);
    await act(async () => {
      picks[1].resolve(mk('NOVO', SKEWER[0], [...SKEWER[1]]));
    });
    await act(async () => {
      picks[0].resolve(mk('VELHO', BACKRANK[0], [...BACKRANK[1]]));
    });
    expect(screen.getByText(/Problema NOVO/)).toBeInTheDocument();
    expect(screen.queryByText(/Problema VELHO/)).toBeNull();
  });
});
