import { render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { getBoardStyle, setBoardStyle } from '../src/lib/board-style';

vi.mock('../src/components/Board3D', () => ({
  // Sem WebGL no jsdom: o 3D avisa que não dá e o invólucro volta ao 2D.
  default: ({ onUnavailable }: { onUnavailable?: () => void }) => {
    onUnavailable?.();
    return null;
  },
}));

const FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('Board: escolha 2D/3D', () => {
  it('uses the 2D board by default', async () => {
    const { default: Board } = await import('../src/components/Board');
    render(<Board fen={FEN} orientation="white" />);
    expect(getBoardStyle()).toBe('2d');
    expect(document.querySelector('[data-square="e2"]')).not.toBeNull();
  });

  it('falls back to 2D and resets the choice when 3D is unavailable', async () => {
    const { default: Board } = await import('../src/components/Board');
    setBoardStyle('3d');
    render(<Board fen={FEN} orientation="white" />);
    await vi.waitFor(() => expect(document.querySelector('[data-square="e2"]')).not.toBeNull());
    expect(getBoardStyle()).toBe('2d');
  });
});
