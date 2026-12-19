import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import Board from '../components/Board';
import EvalBar from '../components/EvalBar';
import Lua from '../components/Lua';
import MoveList from '../components/MoveList';
import PlayerBar from '../components/PlayerBar';
import { displayName, findPlayer, material } from '../lib/players';
import type { PlayerPhoto } from '../lib/players';
import type { MoveMark } from '../components/MoveList';
import { browse } from '../lib/browse';
import type { BrowseKey } from '../lib/browse';
import { loadHistoryGame } from '../lib/history';
import type { HistoryGame as Game } from '../lib/history';
import { HISTORIC_INFO, bestArrow, luaSays, reviewHistoryGame, surname } from '../lib/lua';
import { CLASS_INFO } from '../lib/review';
import { playSound, soundForMove } from '../lib/sound';

const KEYS: BrowseKey[] = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];

type Load = { state: 'loading' } | { state: 'error' } | { state: 'missing' } | { state: 'ok'; game: Game };

function toPgn(g: Game): string {
  const c = new Chess();
  c.setHeader('Event', g.event || '?');
  c.setHeader('Site', g.site || '?');
  c.setHeader('Date', g.year ? `${g.year}.??.??` : '????.??.??');
  c.setHeader('White', g.white);
  c.setHeader('Black', g.black);
  c.setHeader('Result', g.result);
  for (const m of g.moves) c.move(m);
  return c.pgn();
}

export default function HistoryGame() {
  const { id = '' } = useParams();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoad({ state: 'loading' });
    loadHistoryGame(id)
      .then((g) => alive && setLoad(g ? { state: 'ok', game: g } : { state: 'missing' }))
      .catch(() => alive && setLoad({ state: 'error' }));
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  if (load.state === 'loading') {
    return (
      <section className="page">
        <p className="muted">Carregando partida…</p>
      </section>
    );
  }
  if (load.state === 'error') {
    return (
      <section className="page">
        <div className="card" role="alert">
          <div className="feedback bad">Não foi possível carregar a partida. Confira sua internet.</div>
          <button className="primary" style={{ marginTop: '0.4rem' }} onClick={() => setAttempt((a) => a + 1)}>
            Tentar de novo
          </button>
        </div>
        <p>
          <Link to="/historia">Voltar para a História</Link>
        </p>
      </section>
    );
  }
  if (load.state === 'missing') {
    return (
      <section className="page">
        <h1>Partida não encontrada</h1>
        <Link to="/historia">Voltar para a História</Link>
      </section>
    );
  }
  return <Viewer key={load.game.id} g={load.game} />;
}

function Viewer({ g }: { g: Game }) {
  const navigate = useNavigate();
  const review = useMemo(() => reviewHistoryGame(g), [g]);
  const total = g.moves.length;
  const [ply, setPly] = useState(0);

  const steps = useMemo(() => {
    const c = new Chess();
    const out = [{ fen: c.fen(), last: undefined as [string, string] | undefined, sound: 'move' as ReturnType<typeof soundForMove> }];
    for (const san of g.moves) {
      const m = c.move(san);
      out.push({ fen: c.fen(), last: [m.from, m.to], sound: soundForMove(m, c) });
    }
    return out;
  }, [g]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!KEYS.includes(e.key as BrowseKey)) return;
      e.preventDefault();
      setPly((p) => browse(p >= total ? null : p, total, e.key as BrowseKey) ?? total);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [total]);

  // Som só ao avançar um lance.
  const prev = useRef(0);
  useEffect(() => {
    if (ply === prev.current + 1) playSound(steps[ply].sound);
    prev.current = ply;
  }, [ply, steps]);

  const move = ply > 0 ? review.moves[ply - 1] : undefined;
  const say = luaSays(g, review.moves, ply);
  const info = move ? (move.historic ? HISTORIC_INFO : CLASS_INFO[move.classification]) : undefined;
  const marks: MoveMark[] = [null, ...review.moves.map((m) => (m.historic ? HISTORIC_INFO : CLASS_INFO[m.classification]))];
  const arrows = bestArrow(move);
  const badge = move && info ? { square: move.to, symbol: info.symbol, color: info.color } : undefined;

  const fen = steps[ply].fen;
  const mat = material(fen);
  const turn = fen.split(' ')[1] === 'w' ? 'white' : 'black';
  const photoOf = { white: findPlayer(g.white), black: findPlayer(g.black) };
  const photos = [photoOf.white, photoOf.black].filter((p): p is PlayerPhoto => p !== null);
  const bar = (color: 'white' | 'black') => {
    const photo = photoOf[color];
    return (
      <PlayerBar
        name={displayName(color === 'white' ? g.white : g.black)}
        avatar={photo ? { kind: 'photo', src: `${import.meta.env.BASE_URL}players/${photo.file}` } : { kind: 'initials' }}
        color={color}
        toMove={ply < total && turn === color}
        captured={mat[color].captured}
        advantage={mat[color].advantage}
      />
    );
  };

  return (
    <section className="page">
      <Link to="/historia">← História</Link>
      <h1 style={{ marginBottom: '0.2rem' }}>
        {g.title ?? `${surname(g.white)} × ${surname(g.black)}`}
      </h1>
      <p className="muted" style={{ marginTop: 0 }}>
        {g.white} × {g.black} · {g.event}
        {g.year ? ` · ${g.year}` : ''} · {g.result.replace('1/2', '½')}
      </p>
      <div className="layout">
        <div className="board-col">
          {bar('black')}
          <div className="board-row">
            <EvalBar score={g.evals[ply]?.s} orientation="white" />
            <Board fen={steps[ply].fen} orientation="white" arrows={arrows} lastMove={steps[ply].last} badge={badge} />
          </div>
          {bar('white')}
        </div>
        <div className="side">
          <div className="lua-box">
            <Lua mood={say.mood} size={110} />
            <div className="bubble" role="status" aria-live="polite">
              {info && move && (
                <div className="lua-tag" style={{ color: info.color }}>
                  <span className="mv-icon" style={{ background: info.color }}>
                    {info.symbol}
                  </span>{' '}
                  {info.label}
                </div>
              )}
              {say.text}
            </div>
          </div>
          <div className="card">
            <div className="row">
              <button onClick={() => setPly(0)} aria-label="Início">⏮</button>
              <button onClick={() => setPly((p) => Math.max(0, p - 1))} aria-label="Anterior">◀</button>
              <button onClick={() => setPly((p) => Math.min(total, p + 1))} aria-label="Próximo">▶</button>
              <button onClick={() => setPly(total)} aria-label="Fim">⏭</button>
              <span className="muted">
                Lance {ply}/{total}
              </span>
            </div>
            <MoveList moves={g.moves} marks={marks} current={ply} onSelect={setPly} />
          </div>
          <div className="card">
            <div className="muted" style={{ textAlign: 'center' }}>Precisão (Stockfish)</div>
            <div className="review-head">
              <div>
                <div className="muted">{surname(g.white)}</div>
                <div className="acc white">{review.accuracy.white?.toFixed(1) ?? '—'}</div>
              </div>
              <div>
                <div className="muted">{surname(g.black)}</div>
                <div className="acc black">{review.accuracy.black?.toFixed(1) ?? '—'}</div>
              </div>
            </div>
          </div>
          <button onClick={() => navigate('/analisar/pgn', { state: { pgn: toPgn(g) } })}>Abrir no Analisar</button>
          <p className="muted credits">
            Partida: PGN Mentor (pgnmentor.com) · Análise: Stockfish
            {photos.map((p) => (
              <span key={p.key}>
                {' · '}
                Foto de {p.name}: {p.author},{' '}
                <a href={p.url} target="_blank" rel="noreferrer">
                  {p.license}
                </a>{' '}
                (Wikimedia Commons)
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
