import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getGames } from '../src/lib/storage';

type BoardProps = { fen: string; onMove?: (from: string, to: string, p?: string) => boolean };
const board: { props?: BoardProps } = {};
vi.mock('../src/components/Board', () => ({
  default: (props: BoardProps) => {
    board.props = props;
    return <div data-testid="board" />;
  },
}));

/** Respostas do motor, em ordem: um lance UCI ou um erro. */
const replies: (string | Error)[] = [];
let calls = 0;
vi.mock('../src/lib/engine', () => ({
  Engine: {
    create: () => ({
      candidates: async () => {
        calls++;
        const r = replies.shift();
        if (r instanceof Error) throw r;
        const m = r ?? '';
        return { bestMove: m, lines: m ? [{ score: { cp: 0 }, pv: [m] }] : [] };
      },
      newGame: async () => {},
      analyze: () => new Promise(() => {}),
      stop: () => {},
      terminate: () => {},
    }),
  },
}));

beforeEach(() => {
  replies.length = 0;
  calls = 0;
});

async function startGame() {
  const { default: Play } = await import('../src/pages/Play');
  render(
    <MemoryRouter>
      <Play />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Nível 8' }));
  fireEvent.click(screen.getByText('Começar partida'));
}

async function userMove(from: string, to: string) {
  let ok = false;
  await act(async () => {
    ok = board.props!.onMove!(from, to);
  });
  return ok;
}

describe('Play: fluxo completo', () => {
  it('plays a whole game to checkmate and saves it', async () => {
    replies.push('e7e5', 'b8c6', 'g8f6');
    await startGame();
    for (const [f, t] of [['e2', 'e4'], ['d1', 'h5'], ['f1', 'c4'], ['h5', 'f7']]) {
      expect(await userMove(f, t)).toBe(true);
    }
    expect(screen.getByRole('dialog', { name: 'Fim de partida' })).toHaveTextContent('A partida foi salva.');
    const games = getGames();
    expect(games).toHaveLength(1);
    expect(games[0].result).toBe('1-0');
    expect(games[0].pgn).toContain('Qxf7#');
  });

  it('shows an error and retries when the engine fails', async () => {
    replies.push(new Error('O Stockfish parou de funcionar.'), 'e7e5');
    await startGame();
    await userMove('e2', 'e4');
    expect(screen.getByRole('alert')).toHaveTextContent(/Stockfish/);
    expect(screen.queryByText('Stockfish pensando…')).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    });
    expect(calls).toBe(2);
    expect(board.props!.fen).toContain('4p3/4P3');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('warns when the game could not be saved', async () => {
    replies.push('e7e5', 'b8c6', 'g8f6');
    await startGame();
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('cheio', 'QuotaExceededError');
    });
    for (const [f, t] of [['e2', 'e4'], ['d1', 'h5'], ['f1', 'c4'], ['h5', 'f7']]) await userMove(f, t);
    spy.mockRestore();
    const dialog = screen.getByRole('dialog', { name: 'Fim de partida' });
    expect(dialog).not.toHaveTextContent('A partida foi salva.');
    expect(dialog).toHaveTextContent(/não foi possível salvar/i);
  });
});
