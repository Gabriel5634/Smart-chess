import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Lua from '../components/Lua';
import { COLLECTIONS, filterHistory, loadHistoryIndex } from '../lib/history';
import type { Collection, HistoryEntry } from '../lib/history';

const PAGE = 50;
const RESULT: Record<HistoryEntry['result'], string> = { '1-0': '1–0', '0-1': '0–1', '1/2-1/2': '½–½' };

export default function History() {
  const [list, setList] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [collection, setCollection] = useState<Collection | undefined>();
  const [absurd, setAbsurd] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    let alive = true;
    setError(null);
    loadHistoryIndex()
      .then((l) => alive && setList(l))
      .catch(() => alive && setError('Não foi possível carregar as partidas. Confira sua internet.'));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const shown = useMemo(
    // As absurdas vêm primeiro; o resto segue a ordem do arquivo (por ano).
    () =>
      list
        ? filterHistory(list, { collection, absurd, query }).sort((a, b) => Number(b.absurd) - Number(a.absurd))
        : [],
    [list, collection, absurd, query],
  );
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = Math.min(page, pages - 1);
  const slice = shown.slice(at * PAGE, at * PAGE + PAGE);

  // Qualquer mudança de filtro volta para a primeira página.
  useEffect(() => setPage(0), [collection, absurd, query]);

  return (
    <section className="page">
      <h1>História</h1>
      <div className="lua-hello">
        <Lua mood="feliz" size={90} />
        <p className="bubble">
          Au au! Eu sou a Lua. Aqui estão 1000 partidas de grandes campeões, e as mais incríveis estão no topo. Escolha uma e eu explico cada
          lance para você!
        </p>
      </div>

      <div className="row history-filters" style={{ flexWrap: 'wrap' }}>
        <button className={!collection ? 'primary' : ''} onClick={() => setCollection(undefined)}>
          Todas
        </button>
        {COLLECTIONS.map((c) => (
          <button key={c.id} className={collection === c.id ? 'primary' : ''} onClick={() => setCollection(c.id)}>
            {c.name}
          </button>
        ))}
        <button className={absurd ? 'primary' : ''} aria-pressed={absurd} onClick={() => setAbsurd((a) => !a)}>
          Partidas absurdas
        </button>
      </div>
      <input
        type="search"
        className="history-search"
        placeholder="Buscar jogador, torneio ou ano"
        aria-label="Buscar partidas"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {error && (
        <div className="card" role="alert">
          <div className="feedback bad">{error}</div>
          <button className="primary" style={{ marginTop: '0.4rem' }} onClick={() => setAttempt((a) => a + 1)}>
            Tentar de novo
          </button>
        </div>
      )}
      {!list && !error && <p className="muted">Carregando partidas…</p>}

      {list && (
        <>
          <p className="muted">
            {shown.length} {shown.length === 1 ? 'partida' : 'partidas'}
          </p>
          <ul className="history-list" aria-label="Partidas">
            {slice.map((g) => (
              <li key={g.id}>
                <Link to={`/historia/${g.id}`}>
                  {g.title && <span className="history-title">★ {g.title}</span>}
                  <span className="history-players">
                    {g.white} × {g.black}
                  </span>
                  <span className="muted">
                    {g.event}
                    {g.year ? ` · ${g.year}` : ''} · {RESULT[g.result]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <div className="row" style={{ justifyContent: 'center' }}>
              <button disabled={at === 0} onClick={() => setPage(at - 1)}>
                Anterior
              </button>
              <span className="muted">
                Página {at + 1} de {pages}
              </span>
              <button disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
                Próxima
              </button>
            </div>
          )}
        </>
      )}

      <p className="muted credits">Partidas: PGN Mentor (pgnmentor.com) · Análise: Stockfish</p>
    </section>
  );
}
