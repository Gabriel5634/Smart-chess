import { render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

const renderers: unknown[] = [];
vi.mock('react-chessboard', () => ({
  Chessboard: ({ options }: { options: { squareRenderer?: unknown } }) => {
    renderers.push(options.squareRenderer);
    return null;
  },
}));

describe('Board: renderizador de casas estável', () => {
  it('keeps the same squareRenderer while badge and styles are unchanged', async () => {
    const { default: Board } = await import('../src/components/Board');
    const FEN = '8/8/8/8/8/8/k7/4K3 w - - 0 1';
    const badge = { square: 'e1', symbol: '!!', color: '#123456' };
    const { rerender } = render(<Board fen={FEN} orientation="white" badge={badge} lastMove={['e2', 'e1']} />);
    rerender(<Board fen={FEN} orientation="white" badge={{ ...badge }} lastMove={['e2', 'e1']} />);
    expect(renderers).toHaveLength(2);
    expect(renderers[1]).toBe(renderers[0]);
    rerender(<Board fen={FEN} orientation="white" badge={{ ...badge, symbol: '??' }} lastMove={['e2', 'e1']} />);
    expect(renderers[2]).not.toBe(renderers[1]);
  });
});
