import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chess } from 'chess.js';
import type { Move } from 'chess.js';
import Board from '../components/Board';
import { Engine } from '../lib/engine';
import { LEVELS, levelConfig } from '../lib/levels';
import { chooseMove, waitMinResponse } from '../lib/opponent';
import { gameOverReason, resultFor } from '../lib/game';
import type { GameResult } from '../lib/game';
import { addGame } from '../lib/storage';
import { playSound, soundForMove } from '../lib/sound';
import { useBrowse } from '../lib/browse';

type Color = 'white' | 'black';
type Over = { result: GameResult; reason: string; gameId: string; saved: boolean };

function kingSquare(chess: Chess): string | null {
  if (!chess.inCheck()) return null;
  for (const row of chess.board()) {
    for (const p of row) if (p && p.type === 'k' && p.color === chess.turn()) return p.square;
  }
  return null;
}

function resultText(over: Over, user: Color): string {
  if (over.result === '1/2-1/2') return `Empate (${over.reason})`;
  const userWon = (over.result === '1-0') === (user === 'white');
  return `${userWon ? 'Você venceu' : 'Stockfish venceu'} (${over.reason})`;
}

export default function Play() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<'setup' | 'playing'>('setup');
  const [colorChoice, setColorChoice] = useState<Color | 'random'>('white');
  const [level, setLevel] = useState(1);
  const [userColor, setUserColor] = useState<Color>('white');
  const [orientation, setOrientation] = useState<Color>('white');
  const [fen, setFen] = useState(new Chess().fen());
  const [lastMove, setLastMove] = useState<[string, string] | undefined>();
  const [thinking, setThinking] = useState(false);
  const [over, setOver] = useState<Over | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [history, setHistory] = useState<Move[]>([]);
  const [view, setView] = useBrowse(phase === 'playing' ? history.length : 0);
  const prevView = useRef<number | null>(null);
  const chess = useRef(new Chess());
  const engine = useRef<Engine | null>(null);
  const token = useRef(0);

  useEffect(() => {
    if (view !== prevView.current && view !== null && view > 0) {
      const m = history[view - 1];
      playSound(soundForMove(m, new Chess(m.after)));
    }
    prevView.current = view;
  }, [view, history]);

  useEffect(() => {
    engine.current = Engine.create();
    return () => engine.current?.terminate();
  }, []);

  function sync(move?: Move) {
    setFen(chess.current.fen());
    const h = chess.current.history({ verbose: true });
    const last = h[h.length - 1];
    setLastMove(last ? [last.from, last.to] : undefined);
    setHistory(h);
    if (move) playSound(soundForMove(move, chess.current));
  }

  function finish(user: Color, resigned?: Color) {
    const c = chess.current;
    const result = resultFor(c, resigned);
    if (!result) return false;
    const reason = resigned ? 'desistência' : gameOverReason(c)!;
    const lvl = LEVELS[level - 1];
    c.setHeader('Event', 'Partida contra o Stockfish');
    c.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'));
    c.setHeader('White', user === 'white' ? 'Você' : `Stockfish nível ${lvl.level}`);
    c.setHeader('Black', user === 'black' ? 'Você' : `Stockfish nível ${lvl.level}`);
    c.setHeader('Result', result);
    const { game: g, saved } = addGame({ pgn: c.pgn(), level, userColor: user, result, reason });
    if (resigned) playSound('end');
    token.current++;
    engine.current?.stop();
    setThinking(false);
    setOver({ result, reason, gameId: g.id, saved });
    return true;
  }

  async function engineMove(user: Color) {
    const my = ++token.current;
    const c = chess.current;
    setThinking(true);
    setEngineError(null);
    const startedAt = performance.now();
    let uci: string;
    try {
      // Força: candidatos do motor + erros controlados do nível. Tempo: espera mínima à parte.
      const choice = await chooseMove(engine.current!, c.fen(), level);
      uci = choice?.move ?? '';
      await waitMinResponse(startedAt, levelConfig(level).minResponseMs);
    } catch (err) {
      if (my !== token.current) return;
      setThinking(false);
      setEngineError(err instanceof Error ? err.message : 'O Stockfish falhou.');
      return;
    }
    if (my !== token.current) return;
    setThinking(false);
    if (!uci) return;
    const move = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    sync(move);
    finish(user);
  }

  /** Invalida qualquer lance do motor em andamento. */
  function cancelEngine() {
    token.current++;
    engine.current?.stop();
    setThinking(false);
    setEngineError(null);
  }

  function start() {
    const user: Color = colorChoice === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : colorChoice;
    cancelEngine();
    // Partida nova: o motor esquece a memória (hash) da anterior. Se falhar, o erro aparece no lance.
    engine.current?.newGame().catch(() => {});
    chess.current = new Chess();
    setUserColor(user);
    setOrientation(user);
    setOver(null);
    setView(null);
    sync();
    setPhase('playing');
    playSound('start');
    if (user === 'black') void engineMove(user);
  }

  function onMove(from: string, to: string, promotion?: string): boolean {
    const c = chess.current;
    if (over || thinking || c.turn() !== userColor[0]) return false;
    let move: Move;
    try {
      move = c.move({ from, to, promotion });
    } catch {
      playSound('illegal');
      return false;
    }
    sync(move);
    if (!finish(userColor)) void engineMove(userColor);
    return true;
  }

  function undo() {
    const c = chess.current;
    cancelEngine();
    setView(null);
    if (c.turn() !== userColor[0]) c.undo();
    else {
      c.undo();
      c.undo();
    }
    sync();
  }

  const userMoves = chess.current.history().length;
  const canUndo = !over && userMoves >= (userColor === 'white' ? 1 : 2);

  if (phase === 'setup') {
    return (
      <section className="page">
        <h1>Jogar contra o Stockfish</h1>
        <div className="card" style={{ maxWidth: 460 }}>
          <p>Escolha sua cor:</p>
          <div className="row">
            {(['white', 'black', 'random'] as const).map((c) => (
              <button
                key={c}
                className={colorChoice === c ? 'primary' : ''}
                onClick={() => setColorChoice(c)}
              >
                {c === 'white' ? 'Brancas' : c === 'black' ? 'Pretas' : 'Aleatório'}
              </button>
            ))}
          </div>
          <p>Nível do Stockfish:</p>
          <div className="row">
            {LEVELS.map((l) => (
              <button
                key={l.level}
                className={level === l.level ? 'primary' : ''}
                onClick={() => setLevel(l.level)}
                aria-label={`Nível ${l.level}`}
              >
                {l.level}
              </button>
            ))}
          </div>
          <p className="muted">Nível 1 é para iniciantes; nível 8 é o mais forte.</p>
          <button className="primary" onClick={start} style={{ marginTop: '0.5rem' }}>
            Começar partida
          </button>
        </div>
      </section>
    );
  }

  const viewing = view !== null;
  // Só dá para mexer no lance atual, na sua vez, com a partida em andamento.
  const yourTurn = !viewing && !over && !thinking && chess.current.turn() === userColor[0];
  const shownFen = viewing ? history[view].before : fen;
  const shownLast: [string, string] | undefined = viewing
    ? view > 0
      ? [history[view - 1].from, history[view - 1].to]
      : undefined
    : lastMove;
  const check = viewing ? null : kingSquare(chess.current);
  return (
    <section className="page">
      <h1>Jogar contra o Stockfish · nível {level}</h1>
      <div className="layout">
        <Board
          fen={shownFen}
          orientation={orientation}
          onMove={yourTurn ? onMove : undefined}
          lastMove={shownLast}
          highlights={check ? [check] : []}
        />
        <div className="side">
          {viewing && (
            <div className="card past-banner" role="status">
              <div>
                Vendo o passado: lance {view} de {history.length}. Use ← → para navegar.
              </div>
              <button className="primary" onClick={() => setView(null)}>
                Voltar ao lance atual
              </button>
            </div>
          )}
          <div className="card">
            <div className="feedback">
              {over
                ? resultText(over, userColor)
                : thinking
                  ? 'Stockfish pensando…'
                  : chess.current.turn() === userColor[0]
                    ? 'Sua vez'
                    : ''}
            </div>
            {check && !over && <div className="feedback bad">Xeque!</div>}
            {engineError && !over && (
              <div role="alert" style={{ marginTop: '0.5rem' }}>
                <div className="feedback bad">{engineError}</div>
                <button className="primary" style={{ marginTop: '0.4rem' }} onClick={() => void engineMove(userColor)}>
                  Tentar de novo
                </button>
              </div>
            )}
          </div>
          <div className="card row">
            <button onClick={undo} disabled={!canUndo}>
              Desfazer
            </button>
            <button onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>
              Virar tabuleiro
            </button>
            <button onClick={() => finish(userColor, userColor)} disabled={Boolean(over)}>
              Desistir
            </button>
            <button
              onClick={() => {
                cancelEngine();
                setPhase('setup');
              }}
            >
              Nova partida
            </button>
          </div>
          {over && (
            <div className="card" role="dialog" aria-label="Fim de partida">
              <div className="feedback">{resultText(over, userColor)}</div>
              {over.saved ? (
                <p className="muted">A partida foi salva.</p>
              ) : (
                <p className="feedback bad">
                  Não foi possível salvar a partida (armazenamento do navegador cheio). Apague partidas antigas em
                  Analisar.
                </p>
              )}
              <div className="row">
                <button className="primary" onClick={() =>
                    over.saved
                      ? navigate(`/analisar/${over.gameId}`)
                      : navigate('/analisar/pgn', { state: { pgn: chess.current.pgn() } })
                  }>
                  Analisar esta partida
                </button>
                <button onClick={start}>Jogar de novo</button>
              </div>
            </div>
          )}
          <div className="card">
            <div className="muted">Lances</div>
            <div className="play-moves">
              {chess.current
                .history()
                .map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m}` : m))
                .join(' ') || '—'}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
