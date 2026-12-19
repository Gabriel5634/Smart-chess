import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PlayerBar from '../src/components/PlayerBar';

describe('PlayerBar', () => {
  it('mostra nome, detalhe, capturas e vantagem', () => {
    render(
      <PlayerBar
        name="Bobby Fischer"
        avatar={{ kind: 'photo', src: '/players/fischer.jpg' }}
        detail="2785"
        color="white"
        toMove={false}
        captured={['p', 'n']}
        advantage={3}
      />,
    );
    const bar = screen.getByRole('group', { name: 'Brancas: Bobby Fischer' });
    expect(bar).toHaveTextContent('Bobby Fischer');
    expect(bar).toHaveTextContent('2785');
    expect(bar).toHaveTextContent('+3');
    expect(screen.getByLabelText('Capturou: peão, cavalo')).toBeInTheDocument();
    expect(bar).not.toHaveAttribute('aria-current');
  });

  it('marca quem tem a vez e usa iniciais sem foto', () => {
    render(
      <PlayerBar name="Donald Byrne" avatar={{ kind: 'initials' }} color="black" toMove captured={[]} advantage={0} />,
    );
    const bar = screen.getByRole('group', { name: 'Pretas: Donald Byrne' });
    expect(bar).toHaveAttribute('aria-current', 'true');
    expect(bar).toHaveTextContent('DB');
    expect(bar).not.toHaveTextContent('+');
  });
});
