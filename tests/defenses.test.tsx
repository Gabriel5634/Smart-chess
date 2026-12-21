import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { defenseVerdict, getDefense } from '../src/lib/defenses';
import { OPENINGS, getOpening } from '../src/lib/openings';
import OpeningDetail from '../src/pages/OpeningDetail';

const white = OPENINGS.filter((o) => o.side === 'white');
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
  it('black entries have no defense', () => {
    expect(getDefense(getOpening('berlinense')!)).toBeUndefined();
  });
  it('verdict follows the evaluation', () => {
    expect(defenseVerdict(-210)).toBe('As pretas ficam com clara vantagem (avaliação −2,1).');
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
