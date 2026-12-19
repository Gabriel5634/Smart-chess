import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Chess } from 'chess.js';
import History from '../src/pages/History';
import HistoryGame from '../src/pages/HistoryGame';
import App from '../src/App';
import type { HistoryEntry, HistoryGame as Game, PositionEval } from '../src/lib/history';

afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = '';
});

function entry(over: Partial<HistoryEntry>): HistoryEntry {
  return {
    id: 'x', white: 'A, B', black: 'C, D', event: 'Evento', site: 'Lugar', year: 1960, result: '1-0', eco: '',
    plies: 30, collection: 'tal', absurd: false, ...over,
  };
}

const INDEX: HistoryEntry[] = [
  entry({ id: 'tal-1960-botvinnik-tal', white: 'Botvinnik, Mikhail', black: 'Tal, Mihail', year: 1960, collection: 'tal', absurd: true, title: 'O mágico desafia o campeão' }),
  entry({ id: 'fischer-1972-fischer-spassky', white: 'Fischer, Robert James', black: 'Spassky, Boris', year: 1972, collection: 'fischer' }),
  entry({ id: 'capablanca-1918-capablanca-marshall', white: 'Capablanca, José Raúl', black: 'Marshall, Frank', year: 1918, collection: 'capablanca' }),
];

const MOVES = ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'];
function game(): Game {
  const c = new Chess();
  const evals: PositionEval[] = [];
  for (let i = 0; i <= MOVES.length; i++) {
    let b = '';
    if (i < MOVES.length) {
      const m = c.move(MOVES[i]);
      b = m.from + m.to;
    }
    evals.push({ s: { cp: 0 }, b, pv: b ? [b] : [] });
  }
  return { ...entry({ id: 'tal-1960-tal-rival', white: 'Tal, Mihail', black: 'Rival, Fulano', event: 'Riga', plies: 7 }), moves: MOVES, evals };
}

function json(body: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

function stubFetch(index: HistoryEntry[] = INDEX, g: Game | null = game()) {
  const f = vi.fn(async (url: string) => {
    if (url.endsWith('index.json')) return json(index);
    return g ? json(g) : json({}, 404);
  });
  vi.stubGlobal('fetch', f);
  return f;
}

function ShowState() {
  const loc = useLocation();
  return <pre data-testid="state">{(loc.state as { pgn?: string } | null)?.pgn}</pre>;
}

function renderGame(id = 'tal-1960-tal-rival') {
  return render(
    <MemoryRouter initialEntries={[`/historia/${id}`]}>
      <Routes>
        <Route path="/historia" element={<p>Lista</p>} />
        <Route path="/historia/:id" element={<HistoryGame />} />
        <Route path="/analisar/:gameId" element={<ShowState />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('aba História', () => {
  it('o menu tem "História" e a rota abre a lista', async () => {
    stubFetch();
    window.location.hash = '#/historia';
    render(<App />);
    expect(screen.getByRole('navigation')).toHaveTextContent('História');
    expect(await screen.findByText(/Botvinnik/)).toBeInTheDocument();
    expect(screen.getByText(/PGN Mentor/)).toBeInTheDocument();
  });

  it('lista filtra por coleção, absurdas e busca', async () => {
    stubFetch();
    render(<MemoryRouter><History /></MemoryRouter>);
    const list = await screen.findByRole('list', { name: 'Partidas' });
    expect(within(list).getAllByRole('link')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Fischer' }));
    expect(within(list).getAllByRole('link')).toHaveLength(1);
    expect(list).toHaveTextContent('Spassky');
    fireEvent.click(screen.getByRole('button', { name: 'Todas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Partidas absurdas' }));
    expect(within(list).getAllByRole('link')).toHaveLength(1);
    expect(list).toHaveTextContent('O mágico desafia o campeão');
    fireEvent.click(screen.getByRole('button', { name: 'Partidas absurdas' }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'capablanca' } });
    expect(within(list).getAllByRole('link')).toHaveLength(1);
    expect(within(list).getByRole('link')).toHaveAttribute('href', '/historia/capablanca-1918-capablanca-marshall');
  });

  it('pagina de 50 em 50', async () => {
    stubFetch(Array.from({ length: 60 }, (_, i) => entry({ id: `tal-${i}`, white: `Jogador${i}, X` })));
    render(<MemoryRouter><History /></MemoryRouter>);
    const list = await screen.findByRole('list', { name: 'Partidas' });
    expect(within(list).getAllByRole('link')).toHaveLength(50);
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(within(list).getAllByRole('link')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(within(list).getAllByRole('link')).toHaveLength(50);
  });

  it('partida: introdução, setas mudam a fala, fim com mate, abrir no Analisar', async () => {
    stubFetch();
    renderGame();
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('Eu sou a Lua');
    expect(screen.getByRole('img', { name: /^Lua / })).toHaveAttribute('data-mood', 'pensativa');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(status).toHaveTextContent('e4');
    expect(status).not.toHaveTextContent('Eu sou a Lua');
    expect(screen.getByRole('button', { name: /e4$/ })).toHaveClass('current');
    fireEvent.keyDown(window, { key: 'End' });
    expect(status).toHaveTextContent(/xeque-mate/i);
    expect(screen.getByRole('img', { name: /^Lua / })).toHaveAttribute('data-mood', 'comemorando');
    fireEvent.keyDown(window, { key: 'Home' });
    expect(status).toHaveTextContent('Eu sou a Lua');
    fireEvent.click(screen.getByRole('button', { name: 'Abrir no Analisar' }));
    expect(screen.getByTestId('state').textContent).toContain('1. e4 e5 2. Qh5');
  });

  it('partida: barras com foto de Tal, iniciais do rival e crédito da foto', async () => {
    stubFetch();
    renderGame();
    await screen.findByRole('status');
    const black = screen.getByRole('group', { name: 'Pretas: Fulano Rival' });
    const white = screen.getByRole('group', { name: 'Brancas: Mikhail Tal' });
    expect(black).toHaveTextContent('FR');
    expect(white.querySelector('img')?.getAttribute('src')).toMatch(/players\/tal\.jpg$/);
    expect(white).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText(/Foto de Mikhail Tal/)).toBeInTheDocument();
  });

  it('falha de rede: alerta e "Tentar de novo" que funciona', async () => {
    const ok = game();
    let fail = true;
    vi.stubGlobal('fetch', vi.fn(async () => {
      if (fail) throw new TypeError('Failed to fetch');
      return json(ok);
    }));
    renderGame();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/carregar/i);
    fail = false;
    fireEvent.click(within(alert).getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Eu sou a Lua');
  });

  it('id inexistente: "Partida não encontrada" com link de volta', async () => {
    stubFetch(INDEX, null);
    renderGame('nao-existe');
    expect(await screen.findByText('Partida não encontrada')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Voltar para a História' }));
    await waitFor(() => expect(screen.getByText('Lista')).toBeInTheDocument());
  });
});

describe('ordem da lista', () => {
  it('partidas absurdas aparecem primeiro', async () => {
    stubFetch([INDEX[1], INDEX[2], INDEX[0]]);
    render(<MemoryRouter><History /></MemoryRouter>);
    const list = await screen.findByRole('list', { name: 'Partidas' });
    expect(within(list).getAllByRole('link')[0]).toHaveTextContent('O mágico desafia o campeão');
  });
});

describe('texto da lista (achado da revisão final)', () => {
  it('não diz que são as mais famosas da história', async () => {
    stubFetch();
    render(<MemoryRouter><History /></MemoryRouter>);
    await screen.findByRole('list', { name: 'Partidas' });
    expect(document.body.textContent).not.toMatch(/mais famosas/);
  });
});
