import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import Board from '../components/Board';
import EvalBar, { formatScore } from '../components/EvalBar';
import EvalGraph from '../components/EvalGraph';
import MoveList from '../components/MoveList';
import { Engine } from '../lib/engine';
import type { AnalysisResult } from '../lib/engine';
import { analyzeGame, parsePgnSafe } from '../lib/analysis';
import type { AnalyzedPosition, Judgment } from '../lib/analysis';
import { getGame, getGames } from '../lib/storage';

const START = new Chess().fen();
const DEPTHS = [10, 14, 18];

type Source = { title: string; startFen: string; moves: string[]; orientation: 'white' | 'black' };

function pvToSan(fen: string, pv: string[], max = 8): string {
  try {
    const c = new Chess(fen);
    const out: string[] = [];
    for (const u of pv.slice(0, max)) {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      out.push(m.san);
    }
    return out.join(' ');
  } catch {
    return '';
  }
}

function fensFrom(startFen: string, moves: string[]): string[] {
  const c = new Chess(startFen);
  const out = [c.fen()];
  for (const m of moves) {
    c.move(m);
    out.push(c.fen());
  }
  return out;
}

function GamePicker() {
  const navigate = useNavigate();
  const [pgn, setPgn] = useState('');
  const [error, setError] = useState('');
  const games = getGames();
  return (
    <section className="page">
      <h1>Analisar</h1>
      <div className="layout">
        <div className="side card">
          <h2 style={{ marginTop: 0 }}>Suas partidas</h2>
          {games.length === 0 && (
            <p className="muted">
              Nenhuma partida salva ainda. <Link to="/jogar">Jogue contra o Stockfish</Link>.
            </p>
          )}
          <ul className="gamelist">
            {games.map((g) => (
              <li key={g.id}>
                <button onClick={() => navigate(`/analisar/${g.id}`)}>
                  {new Date(g.date).toLocaleString('pt-BR')} · nível {g.level} · você de{' '}
                  {g.userColor === 'white' ? 'brancas' : 'pretas'} · {g.result} ({g.reason})
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="side card">
          <h2 style={{ marginTop: 0 }}>Colar PGN</h2>
          <textarea
            value={pgn}
            onChange={(e) => setPgn(e.target.value)}
            placeholder="1. e4 e5 2. Nf3 Nc6 ..."
            aria-label="PGN"
          />
          {error && <p className="feedback bad">{error}</p>}
          <div className="row" style={{ marginTop: '0.6rem' }}>
            <button
              className="primary"
              onClick={() => {
                const r = parsePgnSafe(pgn);
                if (!r.ok) setError('PGN inválido');
                else navigate('/analisar/pgn', { state: { pgn } });
              }}
            >
              Analisar PGN
            </button>
            <button onClick={() => navigate('/analisar/posicao', { state: { fen: START } })}>
              Tabuleiro livre
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Analyzer({ source }: { source: Source }) {
  const fens = useMemo(() => fensFrom(source.startFen, source.moves), [source]);
  const total = fens.length;
  const [ply, setPly] = useState(0);
  const [depth, setDepth] = useState(14);
  const [positions, setPositions] = useState<AnalyzedPosition[]>([]);
  const [progress, setProgress] = useState(0);
  const [variation, setVariation] = useState<{ base: number; moves: string[] } | null>(null);
  const [live, setLive] = useState<{ fen: string; r: AnalysisResult } | null>(null);
  const [orientation, setOrientation] = useState(source.orientation);
  const batch = useRef<Engine | null>(null);
  const liveEngine = useRef<Engine | null>(null);

  useEffect(() => {
    batch.current = Engine.create();
    liveEngine.current = Engine.create();
    return () => {
      batch.current?.terminate();
      liveEngine.current?.terminate();
    };
  }, []);

  // Análise da partida inteira.
  useEffect(() => {
    if (source.moves.length === 0) return;
    let cancelled = false;
    setPositions([]);
    setProgress(0);
    const wrapped = {
      analyze: async (fen: string, d: number) => {
        if (cancelled) throw new Error('cancelado');
        return batch.current!.analyze(fen, d);
      },
    } as unknown as Engine;
    analyzeGame(
      wrapped,
      source.moves,
      depth,
      (i, _total, partial) => {
        if (cancelled) return;
        setProgress(i);
        setPositions([...partial]);
      },
      source.startFen,
    )
      .then((all) => !cancelled && setPositions(all))
      .catch(() => undefined);
    return () => {
      cancelled = true;
      batch.current?.stop();
    };
  }, [source, depth]);

  const varFen = useMemo(() => {
    if (!variation) return null;
    const c = new Chess(fens[variation.base]);
    for (const m of variation.moves) c.move(m);
    return c.fen();
  }, [variation, fens]);

  const fen = varFen ?? fens[ply];
  const mainEval = !variation ? positions[ply] : undefined;

  // Análise ao vivo da posição mostrada quando a análise da partida ainda não chegou nela.
  useEffect(() => {
    if (mainEval) return;
    let stale = false;
    setLive(null);
    liveEngine.current?.analyze(fen, depth).then((r) => !stale && setLive({ fen, r }));
    return () => {
      stale = true;
    };
  }, [fen, depth, mainEval]);

  const shown: { score?: AnalysisResult['score']; bestMove?: string; pv?: string[] } =
    mainEval ?? (live && live.fen === fen ? live.r : {});

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement).tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') {
        setVariation(null);
        setPly((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        setVariation(null);
        setPly((p) => Math.min(total - 1, p + 1));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [total]);

  function onMove(from: string, to: string, promotion?: string): boolean {
    const c = new Chess(fen);
    let san: string;
    try {
      san = c.move({ from, to, promotion }).san;
    } catch {
      return false;
    }
    // Se o lance é o próximo da partida, só avança.
    if (!variation && source.moves[ply] === san) {
      setPly(ply + 1);
      return true;
    }
    setVariation((v) => (v ? { ...v, moves: [...v.moves, san] } : { base: ply, moves: [san] }));
    return true;
  }

  const judgments: Judgment[] = positions.map((p) => p.judgment);
  const summary = (color: 'white' | 'black') => {
    const counts = { imprecisão: 0, erro: 0, capivarada: 0 };
    positions.forEach((p, i) => {
      if (!p.judgment || i === 0) return;
      const mover = fens[i - 1].split(' ')[1] === 'w' ? 'white' : 'black';
      if (mover === color) counts[p.judgment]++;
    });
    return counts;
  };
  const best = shown.bestMove;
  const lastMove = useMemo((): [string, string] | undefined => {
    const c = new Chess(source.startFen);
    const list = variation ? [...source.moves.slice(0, variation.base), ...variation.moves] : source.moves.slice(0, ply);
    let last: [string, string] | undefined;
    for (const m of list) {
      const mv = c.move(m);
      last = [mv.from, mv.to];
    }
    return last;
  }, [source, ply, variation]);

  return (
    <section className="page">
      <h1>{source.title}</h1>
      <div className="layout">
        <div className="board-row">
          <EvalBar score={shown.score} orientation={orientation} />
          <Board
            fen={fen}
            orientation={orientation}
            onMove={onMove}
            arrows={best ? [[best.slice(0, 2), best.slice(2, 4)]] : []}
            lastMove={lastMove}
          />
        </div>
        <div className="side">
          {source.moves.length > 0 && progress < total && (
            <div className="card">
              <div className="muted">
                Analisando a partida… {progress}/{total}
              </div>
              <div className="progress">
                <div style={{ width: `${(progress / total) * 100}%` }} />
              </div>
            </div>
          )}
          <div className="card">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <strong style={{ fontSize: '1.3rem' }}>{formatScore(shown.score)}</strong>
              <label className="row">
                Profundidade
                <select value={depth} onChange={(e) => setDepth(Number(e.target.value))}>
                  {DEPTHS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="muted" style={{ marginTop: '0.4rem' }}>
              Melhor linha: {shown.pv ? pvToSan(fen, shown.pv) || '—' : 'calculando…'}
            </div>
            {variation && (
              <div style={{ marginTop: '0.6rem' }}>
                <div>Variante: {variation.moves.join(' ')}</div>
                <button onClick={() => setVariation(null)} style={{ marginTop: '0.4rem' }}>
                  Voltar à partida
                </button>
              </div>
            )}
          </div>
          {source.moves.length > 0 && (
            <>
              <EvalGraph
                positions={positions}
                total={total}
                current={ply}
                onSelect={(p) => {
                  setVariation(null);
                  setPly(p);
                }}
              />
              <div className="card">
                <div className="row">
                  <button onClick={() => { setVariation(null); setPly(0); }} aria-label="Início">⏮</button>
                  <button onClick={() => { setVariation(null); setPly((p) => Math.max(0, p - 1)); }} aria-label="Anterior">◀</button>
                  <button onClick={() => { setVariation(null); setPly((p) => Math.min(total - 1, p + 1)); }} aria-label="Próximo">▶</button>
                  <button onClick={() => { setVariation(null); setPly(total - 1); }} aria-label="Fim">⏭</button>
                  <button onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>Virar</button>
                </div>
                <MoveList
                  moves={source.moves}
                  judgments={judgments}
                  current={variation ? -1 : ply}
                  onSelect={(p) => {
                    setVariation(null);
                    setPly(p);
                  }}
                />
              </div>
              {progress === total && (
                <div className="card">
                  <strong>Resumo</strong>
                  {(['white', 'black'] as const).map((c) => {
                    const s = summary(c);
                    return (
                      <div key={c}>
                        {c === 'white' ? 'Brancas' : 'Pretas'}: {s.imprecisão} imprecisões ·{' '}
                        {s.erro} erros · {s.capivarada} capivaradas
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
          <Link to="/analisar">← Outras partidas</Link>
        </div>
      </div>
    </section>
  );
}

export default function Analysis() {
  const { gameId } = useParams();
  const location = useLocation();
  const state = (location.state ?? {}) as { fen?: string; pgn?: string };

  const source = useMemo((): Source | null | 'invalid' => {
    if (!gameId) {
      if (state.fen) {
        return { title: 'Análise de posição', startFen: state.fen, moves: [], orientation: state.fen.split(' ')[1] === 'b' ? 'black' : 'white' };
      }
      return null;
    }
    if (gameId === 'posicao') {
      const fen = state.fen ?? START;
      return { title: 'Análise de posição', startFen: fen, moves: [], orientation: fen.split(' ')[1] === 'b' ? 'black' : 'white' };
    }
    if (gameId === 'pgn') {
      const r = parsePgnSafe(state.pgn ?? '');
      if (!r.ok) return 'invalid';
      return { title: 'Análise de PGN', startFen: r.startFen ?? START, moves: r.moves, orientation: 'white' };
    }
    const g = getGame(gameId);
    if (!g) return 'invalid';
    const r = parsePgnSafe(g.pgn);
    if (!r.ok) return 'invalid';
    return {
      title: `Partida contra o Stockfish nível ${g.level}`,
      startFen: r.startFen ?? START,
      moves: r.moves,
      orientation: g.userColor,
    };
  }, [gameId, state.fen, state.pgn]);

  if (source === null) return <GamePicker />;
  if (source === 'invalid') {
    return (
      <section className="page">
        <h1>Analisar</h1>
        <p className="feedback bad">Partida não encontrada ou PGN inválido.</p>
        <Link to="/analisar">Voltar</Link>
      </section>
    );
  }
  return <Analyzer key={`${gameId}-${source.startFen}`} source={source} />;
}
