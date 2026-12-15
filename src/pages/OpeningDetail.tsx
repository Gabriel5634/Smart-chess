import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import Board from '../components/Board';
import { getOpening } from '../lib/openings';
import { playSound, soundForMove } from '../lib/sound';

export default function OpeningDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const o = id ? getOpening(id) : undefined;
  const [ply, setPly] = useState(0);

  const steps = useMemo(() => {
    const c = new Chess();
    const out = [{ fen: c.fen(), last: undefined as [string, string] | undefined, sound: 'move' as ReturnType<typeof soundForMove> }];
    for (const m of o?.moves ?? []) {
      const mv = c.move(m);
      out.push({ fen: c.fen(), last: [mv.from, mv.to], sound: soundForMove(mv, c) });
    }
    return out;
  }, [o]);
  const max = steps.length - 1;
  const prev = useRef<number | null>(null);

  useEffect(() => {
    if (prev.current !== null && ply === prev.current + 1) playSound(steps[ply].sound);
    prev.current = ply;
  }, [ply, steps]);

  useEffect(() => {
    setPly(max);
  }, [max]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1));
      if (e.key === 'ArrowRight') setPly((p) => Math.min(max, p + 1));
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [max]);

  if (!o) {
    return (
      <section className="page">
        <p>Abertura não encontrada.</p>
        <Link to="/aberturas">Voltar</Link>
      </section>
    );
  }

  return (
    <section className="page">
      <Link to="/aberturas">← Aberturas e defesas</Link>
      <h1>
        {o.name} <span className="eco">{o.eco}</span>
      </h1>
      <p className="muted" style={{ marginTop: '-0.6rem' }}>
        {o.intlName} · {o.side === 'white' ? 'escolha das brancas' : 'escolha das pretas'}
      </p>
      <div className="layout">
        <Board fen={steps[ply].fen} orientation={o.side} lastMove={steps[ply].last} />
        <div className="side">
          <div className="card">
            <div className="row">
              <button onClick={() => setPly(0)} aria-label="Início">⏮</button>
              <button onClick={() => setPly((p) => Math.max(0, p - 1))} aria-label="Anterior">◀</button>
              <button onClick={() => setPly((p) => Math.min(max, p + 1))} aria-label="Próximo">▶</button>
              <button onClick={() => setPly(max)} aria-label="Fim">⏭</button>
            </div>
            <div className="mono" style={{ marginTop: '0.6rem', lineHeight: 1.8 }}>
              {o.moves.map((m, i) => (
                <span key={i}>
                  {i % 2 === 0 && <span className="muted">{i / 2 + 1}.</span>}
                  <button className={`mv ${ply === i + 1 ? 'current' : ''}`} onClick={() => setPly(i + 1)}>
                    {m}
                  </button>{' '}
                </span>
              ))}
            </div>
          </div>
          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Ideia principal</h2>
            <p>{o.idea}</p>
            <h2 style={{ fontSize: '1.1rem' }}>Planos típicos</h2>
            <ul>
              {o.plans.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            {o.trap && (
              <>
                <h2 style={{ fontSize: '1.1rem' }}>Atenção</h2>
                <p>{o.trap}</p>
              </>
            )}
          </div>
          <button onClick={() => navigate('/analisar', { state: { fen: steps[ply].fen } })}>
            Analisar esta posição
          </button>
        </div>
      </div>
    </section>
  );
}
