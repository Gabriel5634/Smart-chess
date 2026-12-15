import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Board from '../src/components/Board';

const PROMO_FEN = '8/4P3/8/8/8/8/k7/4K3 w - - 0 1';
const OTHER_FEN = '8/8/8/8/8/8/k3P3/4K3 w - - 0 1';

function sq(name: string) {
  const el = document.querySelector(`[data-square="${name}"]`);
  if (!el) throw new Error(`casa ${name} não encontrada`);
  return el;
}

describe('Board: estado interno acompanha a posição', () => {
  it('closes the promotion picker when the position changes', () => {
    const onMove = vi.fn(() => true);
    const { rerender } = render(<Board fen={PROMO_FEN} orientation="white" onMove={onMove} />);
    fireEvent.click(sq('e7'));
    fireEvent.click(sq('e8'));
    expect(screen.getByRole('dialog', { name: /promoção/ })).toBeInTheDocument();
    rerender(<Board fen={OTHER_FEN} orientation="white" onMove={onMove} />);
    expect(screen.queryByRole('dialog', { name: /promoção/ })).not.toBeInTheDocument();
  });

  it('clears the selected piece when the position changes', () => {
    const onMove = vi.fn(() => true);
    const { rerender } = render(<Board fen={PROMO_FEN} orientation="white" onMove={onMove} />);
    fireEvent.click(sq('e1'));
    rerender(<Board fen={OTHER_FEN} orientation="white" onMove={onMove} />);
    // Com a seleção antiga, clicar em d1 moveria o rei de e1.
    fireEvent.click(sq('d1'));
    expect(onMove).not.toHaveBeenCalled();
  });

  it('closes the promotion picker when the board becomes read-only', () => {
    const onMove = vi.fn(() => true);
    const { rerender } = render(<Board fen={PROMO_FEN} orientation="white" onMove={onMove} />);
    fireEvent.click(sq('e7'));
    fireEvent.click(sq('e8'));
    rerender(<Board fen={PROMO_FEN} orientation="white" />);
    expect(screen.queryByRole('dialog', { name: /promoção/ })).not.toBeInTheDocument();
  });
});
