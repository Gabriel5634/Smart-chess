import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';

type BoardProps = { fen: string; badge?: { square: string; symbol: string } };
const board: { props?: BoardProps } = {};
vi.mock('../src/components/Board', () => ({
  default: (props: BoardProps) => {
    board.props = props;
    return <div data-testid="board" />;
  },
}));

// Brancas sempre +0,3, exceto depois de 3...Cf6 (mate em 1 das brancas).
vi.mock('../src/lib/engine', () => ({
  Engine: {
    create: () => ({
      analyze: async (fen: string) => {
        const afterNf6 = fen.startsWith('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3');
        const mated = fen.startsWith('r1bqkb1r/pppp1Qpp');
        const score = mated ? { cp: 100000 } : afterNf6 ? { mate: 1 } : { cp: 30 };
        const best = afterNf6 ? 'h5f7' : fen.includes(' b ') ? 'g7g6' : 'g1f3';
        return { score, pv: [best], bestMove: mated ? '' : best, lines: [{ score, pv: [best] }] };
      },
      play: async () => '',
      stop: () => {},
      terminate: () => {},
    }),
  },
}));

const PGN = '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';

describe('Analysis: revisão da partida', () => {
  it('shows accuracy, summary table and per-move comment with badge', async () => {
    const { default: Analysis } = await import('../src/pages/Analysis');
    render(
      <MemoryRouter initialEntries={[{ pathname: '/analisar/pgn', state: { pgn: PGN } }]}>
        <Routes>
          <Route path="/analisar/:gameId" element={<Analysis />} />
        </Routes>
      </MemoryRouter>,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(screen.getByText('Precisão')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Resumo da partida' })).toBeInTheDocument();
    // Vai até 3...Cf6
    act(() => {
      fireEvent.keyDown(window, { key: 'Home' });
    });
    for (let i = 0; i < 6; i++) {
      act(() => {
        fireEvent.keyDown(window, { key: 'ArrowRight' });
      });
    }
    expect(screen.getByText(/Nf6 é uma capivarada!/)).toBeInTheDocument();
    expect(board.props!.badge).toEqual(expect.objectContaining({ square: 'f6', symbol: '??' }));
  });
});
