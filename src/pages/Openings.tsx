import { useState } from 'react';
import { Link } from 'react-router-dom';
import { filterOpenings } from '../lib/openings';
import type { Opening } from '../lib/openings';

const FIRST: { key: Opening['firstMove'] | ''; label: string }[] = [
  { key: '', label: 'Todos' },
  { key: 'e4', label: '1.e4' },
  { key: 'd4', label: '1.d4' },
  { key: 'outros', label: 'Outros' },
];

function preview(moves: string[]): string {
  return moves
    .slice(0, 6)
    .map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}.${m}` : m))
    .join(' ');
}

export default function Openings() {
  const [q, setQ] = useState('');
  const [side, setSide] = useState<'white' | 'black'>('white');
  const [first, setFirst] = useState<Opening['firstMove'] | ''>('');
  const list = filterOpenings(q, side, first || undefined);

  return (
    <section className="page">
      <h1>Aberturas e defesas</h1>
      <div className="row" style={{ marginBottom: '0.8rem' }}>
        <button className={side === 'white' ? 'primary' : ''} onClick={() => setSide('white')}>
          Aberturas (brancas) · 50
        </button>
        <button className={side === 'black' ? 'primary' : ''} onClick={() => setSide('black')}>
          Defesas (pretas) · 50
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
        {list.map((o) => (
          <Link key={o.id} to={`/aberturas/${o.id}`} className="card opening-card">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <strong>{o.name}</strong>
              <span className="eco">{o.eco}</span>
            </div>
            <div className="muted" style={{ fontSize: '0.85rem' }}>
              {o.intlName}
            </div>
            <div className="mono">{preview(o.moves)}…</div>
          </Link>
        ))}
      </div>
    </section>
  );
}
