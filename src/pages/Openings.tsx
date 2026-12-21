import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { OPENINGS, filterOpenings } from '../lib/openings';
import type { Opening } from '../lib/openings';

const FIRST: { key: Opening['firstMove'] | ''; label: string }[] = [
  { key: '', label: 'Todos' },
  { key: 'e4', label: '1.e4' },
  { key: 'd4', label: '1.d4' },
  { key: 'outros', label: 'Outros' },
];

const WHITE_COUNT = OPENINGS.filter((o) => o.side === 'white').length;
const BLACK_COUNT = OPENINGS.length - WHITE_COUNT;

/** Cartões mostrados por vez: a lista passa de mil. */
const PAGE = 60;

function preview(moves: string[]): string {
  const text = moves
    .slice(0, 6)
    .map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}.${m}` : m))
    .join(' ');
  return moves.length > 6 ? `${text}…` : text;
}

export default function Openings() {
  const [q, setQ] = useState('');
  const [side, setSide] = useState<'white' | 'black'>('white');
  const [first, setFirst] = useState<Opening['firstMove'] | ''>('');
  const [limit, setLimit] = useState(PAGE);
  const list = useMemo(() => filterOpenings(q, side, first || undefined), [q, side, first]);

  useEffect(() => {
    setLimit(PAGE);
  }, [list]);

  return (
    <section className="page">
      <h1>Aberturas e defesas</h1>
      <div className="row" style={{ marginBottom: '0.8rem' }}>
        <button className={side === 'white' ? 'primary' : ''} onClick={() => setSide('white')}>
          Aberturas (brancas) · {WHITE_COUNT}
        </button>
        <button className={side === 'black' ? 'primary' : ''} onClick={() => setSide('black')}>
          Defesas (pretas) · {BLACK_COUNT}
        </button>
      </div>
      <div className="row" style={{ marginBottom: '1rem' }}>
        <input
          type="search"
          placeholder="Buscar por nome ou ECO…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Buscar abertura"
          style={{ flex: '1 1 220px' }}
        />
        {FIRST.map((f) => (
          <button key={f.key} className={first === f.key ? 'primary' : ''} onClick={() => setFirst(f.key)}>
            {f.label}
          </button>
        ))}
      </div>
      {list.length === 0 && <p className="muted">Nenhuma abertura encontrada.</p>}
      <div className="opening-grid">
        {list.slice(0, limit).map((o) => (
          <Link key={o.id} to={`/aberturas/${o.id}`} className="card opening-card">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <strong>{o.name}</strong>
              <span className="eco">{o.eco}</span>
            </div>
            <div className="muted" style={{ fontSize: '0.85rem' }}>
              {o.intlName}
            </div>
            <div className="mono">{preview(o.moves)}</div>
          </Link>
        ))}
      </div>
      {list.length > limit && (
        <button style={{ marginTop: '1rem' }} onClick={() => setLimit(limit + PAGE)}>
          Mostrar mais ({list.length - limit})
        </button>
      )}
    </section>
  );
}
