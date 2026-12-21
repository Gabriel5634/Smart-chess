import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { defenseVerdict, getDefense } from '../src/lib/defenses';
import { CATALOG, LIBRARY, getOpening } from '../src/lib/openings';
import OpeningDetail from '../src/pages/OpeningDetail';

const white = LIBRARY.filter((o) => o.side === 'white');
const position = (moves: string[]) => {
  const c = new Chess();
  for (const m of moves) expect(c.move(m).san).toBe(m);
  return c.fen().split(' ').slice(0, 4).join(' ');
};

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/aberturas/:id" element={<OpeningDetail />} />
        <Route path="/aberturas/:id/defesa" element={<OpeningDetail showDefense />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('defenses', () => {
  it.each(white.map((o) => [o.id, o] as const))('valid defense against %s', (_id, o) => {
    const d = getDefense(o)!;
    expect(d).toBeDefined();
    expect(d.ply % 2).toBe(1);
    const start = o.moves.slice(0, d.ply);
    if (d.opening) {
      expect(d.opening.side).toBe('black');
      const reached = d.opening.moves.map((_, i) => position(d.opening!.moves.slice(0, i + 1)));
      expect(reached).toContain(position(start));
    } else {
      expect(d.line).toHaveLength(8);
      position([...start, ...d.line!]);
    }
  });
  it('valid defense against every catalog opening the black side can still answer', () => {
    for (const o of CATALOG) {
      const d = getDefense(o);
      const c = new Chess();
      for (const m of o.moves) c.move(m);
      if (o.side === 'black' || c.isGameOver()) {
        expect(d, o.id).toBeUndefined();
        continue;
      }
      expect(d, o.id).toBeDefined();
      expect(d!.ply, o.id).toBe(o.moves.length);
      if (d!.opening) {
        expect(d!.opening.side).toBe('black');
        continue;
      }
      for (const m of d!.line!) expect(c.move(m).san, o.id).toBe(m);
      expect(d!.line!.length === 8 || c.isGameOver(), o.id).toBe(true);
    }
  }, 30_000);
  it('catalog opening shows where it comes from and no empty idea', () => {
    open('/aberturas/amar-opening-paris-gambit');
    expect(screen.getByText(/Continuação de/)).toBeInTheDocument();
    expect(screen.queryByText('Ideia principal')).toBeNull();
    expect(screen.getByRole('link', { name: /Melhor defesa/ })).toBeInTheDocument();
  });
  it('black entries have no defense', () => {
    expect(getDefense(getOpening('berlinense')!)).toBeUndefined();
  });
  it('verdict follows the evaluation', () => {
    expect(defenseVerdict(-210)).toBe('As pretas ficam com clara vantagem (avaliação −2,1).');
    expect(defenseVerdict(300)).toMatch(/^As brancas ficam com clara vantagem/);
    expect(defenseVerdict(10000)).toMatch(/^As brancas têm mate forçado/);
    expect(defenseVerdict(0)).toBe('A posição fica equilibrada (avaliação 0,0).');
  });
  it('button opens the named defense from the library', () => {
    open('/aberturas/ruy-lopez');
    fireEvent.click(screen.getByRole('link', { name: /Melhor defesa/ }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Defesa Berlinense');
    expect(screen.queryByRole('link', { name: /Melhor defesa/ })).toBeNull();
  });
  it('stepping through the engine line keeps the chosen move', () => {
    open('/aberturas/gambito-alien/defesa');
    const line = getDefense(getOpening('gambito-alien')!)!.line!;
    const current = () => document.querySelector('.mv.current');
    fireEvent.click(screen.getByRole('button', { name: 'Próximo' }));
    expect(current()).toHaveTextContent(line[1]);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(current()).toHaveTextContent(line[2]);
    fireEvent.click(screen.getByRole('button', { name: 'Início' }));
    expect(current()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Fim' }));
    expect(current()).toHaveTextContent(line[line.length - 1]);
  });
  it('button opens the engine line when the library has no defense', () => {
    open('/aberturas/gambito-alien');
    fireEvent.click(screen.getByRole('link', { name: /Melhor defesa/ }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Melhor defesa contra: Gambito Alien');
    expect(screen.getByText(/Resposta recomendada/)).toBeInTheDocument();
    expect(document.querySelector('.mv.current')).toHaveTextContent(getDefense(getOpening('gambito-alien')!)!.line![0]);
  });
});
