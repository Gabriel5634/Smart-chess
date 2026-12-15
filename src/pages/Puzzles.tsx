import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Board from '../components/Board';
import { PUZZLE_THEMES, PuzzleSession, pickPuzzle } from '../lib/puzzles';
import { getPuzzleHistory, getPuzzleRating, recordPuzzle, setPuzzleRating } from '../lib/storage';
import { updateRating } from '../lib/elo';

type Status = 'loading' | 'opponent' | 'playing' | 'wrong' | 'solved' | 'shown' | 'error';

const STATUS_TEXT: Partial<Record<Status, string>> = {
  loading: 'Carregando problema…',
  opponent: 'Adversário jogando…',
  error: 'Não foi possível carregar os problemas.',
};

export default function Puzzles() {
  const navigate = useNavigate();
  const [rating, setRating] = useState(getPuzzleRating);
  const [theme, setTheme] = useState('');
  const [free, setFree] = useState(false);
  const [freeRating, setFreeRating] = useState(1200);
  const [status, setStatus] = useState<Status>('loading');
  const [fen, setFen] = useState('8/8/8/8/8/8/8/8 w - - 0 1');
  const [hint, setHint] = useState<string | null>(null);
  const [delta, setDelta] = useState<number | null>(null);
  const session = useRef<PuzzleSession | null>(null);
  const rated = useRef(false);
  const timers = useRef<number[]>([]);
  const request = useRef(0);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const settle = useCallback(
    (solved: boolean) => {
      const s = session.current;
      if (!s || rated.current) return;
      rated.current = true;
      recordPuzzle(s.puzzle.id, solved);
      if (free) return;
      const next = updateRating(rating, s.puzzle.rating, solved);
      setDelta(next - rating);
      setRating(next);
      setPuzzleRating(next);
    },
    [free, rating],
  );

  const next = useCallback(async () => {
    const my = ++request.current;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setStatus('loading');
    setHint(null);
    setDelta(null);
    try {
      const seen = new Set(getPuzzleHistory().map((h) => h.id));
      const p = await pickPuzzle(free ? freeRating : getPuzzleRating(), theme || undefined, seen);
      // Um pedido mais novo já começou: descarta este resultado.
      if (my !== request.current) return;
      timers.current.forEach(clearTimeout);
      timers.current = [];
      const s = new PuzzleSession(p);
      session.current = s;
      rated.current = false;
      setFen(s.fen);
      setStatus('opponent');
      later(() => {
        s.playOpponentMove();
        setFen(s.fen);
        setStatus('playing');
      }, 600);
    } catch {
      if (my === request.current) setStatus('error');
    }
  }, [free, freeRating, theme]);

  useEffect(() => {
    void next();
  }, [next]);

  function onMove(from: string, to: string, promotion?: string): boolean {
    const s = session.current;
    if (!s || (status !== 'playing' && status !== 'wrong')) return false;
    let result;
    try {
      result = s.tryMove(from + to + (promotion ?? ''));
    } catch {
      return false;
    }
    setHint(null);
    if (result === 'wrong') {
      setStatus('wrong');
      settle(false);
      return false;
    }
    setFen(s.fen);
    if (result === 'solved') {
      setStatus('solved');
      settle(true);
      return true;
    }
    setStatus('opponent');
    later(() => {
      s.playOpponentMove();
      setFen(s.fen);
      setStatus('playing');
    }, 450);
    return true;
  }

  function showSolution() {
    const s = session.current;
    if (!s) return;
    settle(false);
    setStatus('shown');
    setHint(null);
    s.solution().forEach((uci, i) => {
      later(() => {
        if (i % 2 === 0) s.tryMove(uci);
        else s.playOpponentMove();
        setFen(s.fen);
      }, 600 * (i + 1));
    });
  }

  const s = session.current;
  const playing = status === 'playing' || status === 'wrong';
  const sideText = s?.orientation === 'black' ? 'Pretas jogam' : 'Brancas jogam';

  return (
    <section className="page">
      <h1>Problemas</h1>
      <div className="layout">
        <Board
          fen={fen}
          orientation={s?.orientation ?? 'white'}
          onMove={onMove}
          lastMove={s?.lastMove}
          highlights={hint ? [hint] : []}
        />
        <div className="side">
          <div className="card">
            <div className="muted">Seu rating de problemas</div>
            <div style={{ fontSize: '2rem', fontWeight: 700 }}>
              {rating}{' '}
              {delta !== null && (
                <span className={delta >= 0 ? 'feedback ok' : 'feedback bad'}>
                  {delta >= 0 ? `+${delta}` : delta}
                </span>
              )}
            </div>
            {s && (
              <div className="muted">
                Problema {s.puzzle.id} · dificuldade {s.puzzle.rating}
              </div>
            )}
          </div>

          <div className="card">
            {STATUS_TEXT[status] && <div className="muted">{STATUS_TEXT[status]}</div>}
            {status === 'playing' && <div className="feedback">{sideText}: encontre o melhor lance</div>}
            {status === 'wrong' && <div className="feedback bad">Errado! Tente outro lance.</div>}
            {status === 'solved' && (
              <div className="feedback ok">{s?.failed ? 'Resolvido (com erro).' : 'Correto! Problema resolvido.'}</div>
            )}
            {status === 'shown' && <div className="feedback">Solução mostrada.</div>}
            <div className="row" style={{ marginTop: '0.8rem' }}>
              <button onClick={() => s && setHint(s.hint())} disabled={!playing}>
                Dica
              </button>
              <button onClick={showSolution} disabled={!playing}>
                Ver solução
              </button>
              <button className="primary" onClick={() => void next()}>
                Próximo
              </button>
              <button onClick={() => navigate('/analisar', { state: { fen } })} disabled={!s}>
                Analisar posição
              </button>
            </div>
          </div>

          <div className="card">
            <label className="row">
              Tema:
              <select value={theme} onChange={(e) => setTheme(e.target.value)}>
                <option value="">Todos</option>
                {PUZZLE_THEMES.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="row" style={{ marginTop: '0.6rem' }}>
              <input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} />
              Dificuldade livre (não muda o rating)
            </label>
            {free && (
              <label className="row" style={{ marginTop: '0.6rem' }}>
                <input
                  type="range"
                  min={600}
                  max={2800}
                  step={100}
                  value={freeRating}
                  onChange={(e) => setFreeRating(Number(e.target.value))}
                />
                {freeRating}
              </label>
            )}
          </div>
          <p className="muted" style={{ fontSize: '0.85rem' }}>
            Problemas: base aberta do Lichess (domínio público, CC0).
          </p>
        </div>
      </div>
    </section>
  );
}
