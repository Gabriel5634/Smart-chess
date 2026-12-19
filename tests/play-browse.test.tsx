import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

type BoardProps = { fen: string; onMove?: (from: string, to: string, p?: string) => boolean };
const board: { props?: BoardProps } = {};

vi.mock('../src/components/Board', () => ({
  default: (props: BoardProps) => {
    board.props = props;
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

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const key = (k: string) => fireEvent.keyDown(window, { key: k });

beforeEach(() => {
  plays.length = 0;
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
  act(() => {
    board.props!.onMove!('e2', 'e4');
  });
  await act(async () => plays[0].resolve('e7e5'));
}

describe('Play: visão do passado', () => {
  it('arrow left shows past position read-only; right returns to live', async () => {
    await startGame();
    expect(board.props!.onMove).toBeDefined();
    act(() => key('ArrowLeft'));
    act(() => key('ArrowLeft'));
    expect(board.props!.fen).toBe(START);
    expect(board.props!.onMove).toBeUndefined();
    expect(screen.getByText(/Vendo o passado/)).toBeInTheDocument();
    act(() => key('End'));
    expect(board.props!.onMove).toBeDefined();
    expect(screen.queryByText(/Vendo o passado/)).toBeNull();
  });

  it('engine move while viewing the past keeps the view', async () => {
    await startGame();
    act(() => {
      board.props!.onMove!('d2', 'd4');
    });
    act(() => key('Home'));
    await act(async () => plays[1].resolve('d7d5'));
    expect(board.props!.fen).toBe(START);
    expect(board.props!.onMove).toBeUndefined();
    act(() => key('End'));
    expect(board.props!.fen).toContain('3pp3/3PP3');
  });

  it('button returns to the current move', async () => {
    await startGame();
    act(() => key('ArrowLeft'));
    fireEvent.click(screen.getByText('Voltar ao lance atual'));
    expect(board.props!.onMove).toBeDefined();
  });
});

describe('Play: tabuleiro travado fora da sua vez', () => {
  it('board is read-only while the engine thinks', async () => {
    const { default: Play } = await import('../src/pages/Play');
    render(
      <MemoryRouter>
        <Play />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Nível 8' }));
    fireEvent.click(screen.getByText('Começar partida'));
    expect(board.props!.onMove).toBeDefined();
    act(() => {
      board.props!.onMove!('e2', 'e4');
    });
    expect(board.props!.onMove).toBeUndefined();
    await act(async () => plays[0].resolve('e7e5'));
    expect(board.props!.onMove).toBeDefined();
  });
});

describe('Play: barras dos jogadores', () => {
  it('mostra você embaixo e o Stockfish em cima; virar o tabuleiro troca', async () => {
    await startGame();
    const order = () => screen.getAllByRole('group').map((g) => g.getAttribute('aria-label'));
    expect(order()).toEqual(['Pretas: Stockfish', 'Brancas: Você']);
    expect(screen.getByRole('group', { name: 'Brancas: Você' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('group', { name: 'Pretas: Stockfish' })).toHaveTextContent('nível 8');
    fireEvent.click(screen.getByText('Virar tabuleiro'));
    expect(order()).toEqual(['Brancas: Você', 'Pretas: Stockfish']);
  });
});
