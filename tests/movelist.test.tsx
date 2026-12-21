import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import MoveList from '../src/components/MoveList';
import { openingNames } from '../src/lib/opening-name';

const rowsOf = (c: HTMLElement) =>
  [...c.querySelectorAll('.movelist-row')].map((r) => r.textContent?.replace(/︎/g, ''));

describe('MoveList', () => {
  it('numbers from the FEN and leaves the white slot empty when Black starts', () => {
    const onSelect = vi.fn();
    const { container } = render(
      <MoveList
        moves={['Kg7', 'Rd7', 'Kf6']}
        marks={[]}
        current={0}
        onSelect={onSelect}
        startFen="6k1/8/8/8/8/8/5PPP/3R2K1 b - - 0 23"
      />,
    );
    expect(rowsOf(container)).toEqual(['23.…♚g7', '24.♜d7♚f6']);
    expect(container.querySelector('.movelist-head')?.textContent).toBe('Posição personalizada');
    fireEvent.click(screen.getByRole('button', { name: 'Rd7' }));
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('normal game starts at 1 with White, with figures for pieces', () => {
    const { container } = render(
      <MoveList moves={['e4', 'e5', 'Nf3', 'Nc6', 'e8=Q']} marks={[]} current={0} onSelect={() => {}} />,
    );
    expect(rowsOf(container)).toEqual(['1.e4e5', '2.♞f3♞c6', '3.e8=♛']);
  });

  it('shows "Posição inicial" before any move, and the result at the end', () => {
    const { container, rerender } = render(<MoveList moves={[]} marks={[]} current={0} onSelect={() => {}} />);
    expect(container.querySelector('.movelist-head')?.textContent).toBe('Posição inicial');
    rerender(<MoveList moves={['f3', 'e5', 'g4', 'Qh4#']} marks={[]} current={4} onSelect={() => {}} result="0-1" />);
    expect(container.querySelector('.movelist-result')?.textContent).toBe('0-1');
  });

  it("names White's opening and Black's defense in the header", () => {
    const { container } = render(
      <MoveList moves={['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'Nc3']} marks={[]} current={0} onSelect={() => {}} />,
    );
    const sides = [...container.querySelectorAll('.opening-side')].map((s) => s.textContent);
    expect(sides).toEqual(['Abertura Italiana', 'Giuoco Piano']);
  });
});

describe('openingNames', () => {
  it('names the Alien Gambit once the knight takes on f7', () => {
    const moves = 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Ng5 h6 Nxf7'.split(' ');
    expect(openingNames(moves)).toEqual({ white: 'Gambito Alien', black: 'Defesa Caro-Kann' });
    expect(openingNames(moves.slice(0, 10)).white).not.toBe('Gambito Alien');
  });
  it('uses the longest matching line for each side', () => {
    expect(openingNames(['e4', 'c6', 'Nf3', 'd5', 'd3'])).toEqual({
      white: 'Abertura do Peão do Rei',
      black: 'Defesa Caro-Kann',
    });
    expect(openingNames('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3'.split(' '))).toEqual({
      white: 'Ataque Inglês',
      black: 'Siciliana Najdorf',
    });
    expect(openingNames('d4 Nf6 c4 e6 Nc3 Bb4'.split(' '))).toEqual({
      white: 'Abertura do Peão da Dama',
      black: 'Defesa Nimzo-Índia',
    });
    expect(openingNames(['d4', 'd5', 'Bf4'])).toEqual({ white: 'Sistema Londres', black: 'Jogo Fechado' });
  });

  it('ignores check marks and names only White after the first move', () => {
    expect(openingNames(['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'Bb4+']).black).toBe('Defesa Bogo-Índia');
    expect(openingNames(['e4'])).toEqual({ white: 'Abertura do Peão do Rei', black: null });
    expect(openingNames([])).toEqual({ white: null, black: null });
  });
});
