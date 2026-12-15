import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import Home from '../src/pages/Home';
import { setPuzzleRating, addGame } from '../src/lib/storage';

describe('Home', () => {
  it('home shows rating and shortcuts', () => {
    setPuzzleRating(1350);
    addGame({ pgn: '1. e4 *', level: 1, userColor: 'white', result: '1-0', reason: 'xeque-mate' });
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );
    expect(screen.getByText('1350')).toBeInTheDocument();
    expect(screen.getByText(/1 partida/)).toBeInTheDocument();
    for (const to of ['/problemas', '/jogar', '/analisar', '/aberturas']) {
      expect(document.querySelector(`a[href="${to}"]`)).not.toBeNull();
    }
    expect(screen.getByText(/Lichess/)).toBeInTheDocument();
    expect(screen.getByText(/GPL/)).toBeInTheDocument();
  });
});
