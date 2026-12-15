import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import MoveList from '../src/components/MoveList';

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
    const rows = [...container.querySelectorAll('.movelist-row')].map((r) => r.textContent);
    expect(rows).toEqual(['23.…Kg7', '24.Rd7Kf6']);
    fireEvent.click(screen.getByText('Rd7'));
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('normal game starts at 1 with White', () => {
    const { container } = render(<MoveList moves={['e4', 'e5', 'Nf3']} marks={[]} current={0} onSelect={() => {}} />);
    const rows = [...container.querySelectorAll('.movelist-row')].map((r) => r.textContent);
    expect(rows).toEqual(['1.e4e5', '2.Nf3']);
  });
});
