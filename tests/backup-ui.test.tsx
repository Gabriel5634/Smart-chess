import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { addGame, exportData, getGames } from '../src/lib/storage';

vi.mock('../src/lib/engine', () => ({ Engine: { create: () => ({}) } }));

const G = { pgn: '1. e4 e5', level: 3, userColor: 'white' as const, result: '1-0' as const, reason: 'xeque-mate' };

async function renderPicker() {
  const { default: Analysis } = await import('../src/pages/Analysis');
  render(
    <MemoryRouter initialEntries={['/analisar']}>
      <Routes>
        <Route path="/analisar" element={<Analysis />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Analisar: apagar e backup', () => {
  it('deletes a game after confirmation', async () => {
    addGame(G);
    addGame({ ...G, level: 5 });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderPicker();
    fireEvent.click(screen.getAllByRole('button', { name: /Apagar partida/ })[0]);
    expect(getGames()).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Apagar partida/ })).toHaveLength(1);
  });

  it('exports a backup file', async () => {
    addGame(G);
    const create = vi.fn(() => 'blob:x');
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await renderPicker();
    fireEvent.click(screen.getByRole('button', { name: 'Exportar backup' }));
    expect(create).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('imports a backup file and shows the result', async () => {
    addGame(G);
    addGame(G);
    const backup = exportData();
    localStorage.clear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderPicker();
    const input = screen.getByLabelText('Importar backup');
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File([backup], 'backup.json')] } });
    });
    expect(await screen.findByText(/2 partidas importadas/)).toBeInTheDocument();
    expect(getGames()).toHaveLength(2);
  });

  it('shows an error for an invalid backup', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await renderPicker();
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Importar backup'), {
        target: { files: [new File(['lixo'], 'x.json')] },
      });
    });
    expect(await screen.findByText(/não é um JSON válido/)).toBeInTheDocument();
  });
});
