import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/components/Board', () => ({ default: () => <div data-testid="board" /> }));

let failing = true;
vi.mock('../src/lib/engine', () => ({
  Engine: {
    create: () => ({
      analyze: async () => {
        if (failing) throw new Error('O Stockfish parou de funcionar.');
        const score = { cp: 20 };
        return { score, pv: ['e2e4'], bestMove: 'e2e4', lines: [{ score, pv: ['e2e4'] }] };
      },
      stop: () => {},
      terminate: () => {},
    }),
  },
}));

describe('Analysis: falha do motor', () => {
  it('shows the error and retries the review', async () => {
    const { default: Analysis } = await import('../src/pages/Analysis');
    render(
      <MemoryRouter initialEntries={[{ pathname: '/analisar/pgn', state: { pgn: '1. e4 e5 *' } }]}>
        <Routes>
          <Route path="/analisar/:gameId" element={<Analysis />} />
        </Routes>
      </MemoryRouter>,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('O Stockfish parou de funcionar.');
    expect(screen.queryByText(/Analisando…/)).not.toBeInTheDocument();
    failing = false;
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Precisão')).toBeInTheDocument();
    expect(screen.queryByText(/Analisando…/)).not.toBeInTheDocument();
  });
});
