import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import Board from '../components/Board';
import { defenseVerdict, getDefense } from '../lib/defenses';
import { getOpening, parentOpening } from '../lib/openings';
import { playSound, soundForMove } from '../lib/sound';

/** Com `showDefense`, mostra a melhor defesa das pretas contra a abertura, em vez da linha dela. */
export default function OpeningDetail({ showDefense = false }: { showDefense?: boolean }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const o = id ? getOpening(id) : undefined;
  // Memorizado: um objeto novo a cada render refaria os lances e voltaria o tabuleiro ao início.
  const defense = useMemo(() => o && getDefense(o), [o]);
  const parent = useMemo(() => (o && !o.idea ? parentOpening(o) : undefined), [o]);
  const line = showDefense ? defense?.line : undefined;
  const moves = useMemo(
    () => (o && line ? [...o.moves.slice(0, defense!.ply), ...line] : (o?.moves ?? [])),
    [o, line, defense],
  );
  const [ply, setPly] = useState(0);

  const steps = useMemo(() => {
    const c = new Chess();
    const out = [{ fen: c.fen(), last: undefined as [string, string] | undefined, sound: 'move' as ReturnType<typeof soundForMove> }];
    for (const m of moves) {
      const mv = c.move(m);
      out.push({ fen: c.fen(), last: [mv.from, mv.to], sound: soundForMove(mv, c) });
    }
    return out;
  }, [moves]);
  const max = steps.length - 1;
  /** Na defesa, abre já no lance que responde à abertura. */
  const start = line ? defense!.ply + 1 : max;
  const prev = useRef<number | null>(null);

  useEffect(() => {
    if (prev.current !== null && ply === prev.current + 1) playSound(steps[ply].sound);
    prev.current = ply;
  }, [ply, steps]);

  useEffect(() => {
    setPly(start);
  }, [start, steps]);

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

  if (showDefense && !line) {
    return <Navigate to={`/aberturas/${defense?.opening?.id ?? o.id}`} replace />;
  }

  return (
    <section className="page">
      {line ? (
        <Link to={`/aberturas/${o.id}`}>← {o.name}</Link>
      ) : (
        <Link to="/aberturas">← Aberturas e defesas</Link>
      )}
      <h1>
        {line && 'Melhor defesa contra: '}
        {o.name} <span className="eco">{o.eco}</span>
      </h1>
      <p className="muted" style={{ marginTop: '-0.6rem' }}>
        {o.intlName} · {line || o.side === 'black' ? 'escolha das pretas' : 'escolha das brancas'}
      </p>
      {defense && !line && (
        <p>
          <Link className="button-like primary" to={defense.opening ? `/aberturas/${defense.opening.id}` : `/aberturas/${o.id}/defesa`}>
            🛡️ Melhor defesa: {defense.label}
          </Link>
        </p>
      )}
      <div className="layout">
        <Board fen={steps[ply].fen} orientation={line ? 'black' : o.side} lastMove={steps[ply].last} />
        <div className="side">
          <div className="card">
            <div className="row">
              <button onClick={() => setPly(0)} aria-label="Início">⏮</button>
              <button onClick={() => setPly((p) => Math.max(0, p - 1))} aria-label="Anterior">◀</button>
              <button onClick={() => setPly((p) => Math.min(max, p + 1))} aria-label="Próximo">▶</button>
              <button onClick={() => setPly(max)} aria-label="Fim">⏭</button>
            </div>
            <div className="mono" style={{ marginTop: '0.6rem', lineHeight: 1.8 }}>
              {moves.map((m, i) => (
                <span key={i}>
                  {i % 2 === 0 && <span className="muted">{i / 2 + 1}.</span>}
                  <button className={`mv ${ply === i + 1 ? 'current' : ''}`} onClick={() => setPly(i + 1)}>
                    {m}
                  </button>{' '}
                </span>
              ))}
            </div>
          </div>
          {line ? (
            <div className="card">
              <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Resposta recomendada: {defense!.label}</h2>
              <p>{defenseVerdict(defense!.cp!)}</p>
              <p className="muted">Linha calculada pelo Stockfish a partir do lance que define a abertura.</p>
            </div>
          ) : !o.idea ? (
            <div className="card">
              {parent && (
                <p style={{ marginTop: 0 }}>
                  Continuação de: <Link to={`/aberturas/${parent.id}`}>{parent.name}</Link>
                </p>
              )}
              <p className="muted">Nome e lances do catálogo de aberturas do Lichess.</p>
            </div>
          ) : (
            <div className="card">
              <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Ideia principal</h2>
              <p>{o.idea}</p>
              <h2 style={{ fontSize: '1.1rem' }}>Planos típicos</h2>
              <ul>
                {o.plans?.map((p) => (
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
          )}
          <button onClick={() => navigate('/analisar', { state: { fen: steps[ply].fen } })}>
            Analisar esta posição
          </button>
        </div>
      </div>
    </section>
  );
}
