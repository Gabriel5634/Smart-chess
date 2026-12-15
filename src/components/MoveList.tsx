import { useEffect, useRef } from 'react';
import { openingNames } from '../lib/opening-name';

export type MoveMark = { symbol: string; color: string; label: string } | null;

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** Figuras no lugar das letras das peças (o mesmo desenho para os dois lados). */
const FIGURE: Record<string, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' };

/** Lance com figura: "Nxe5" vira [♞]xe5, "e8=Q" vira e8=[♛]. O nome acessível segue em SAN. */
function Figurine({ san }: { san: string }) {
  const parts = san.split(/([KQRBN])/).filter(Boolean);
  return (
    <span className="mv-san" aria-hidden="true">
      {parts.map((p, i) =>
        FIGURE[p] ? (
          <span key={i} className="fig">
            {FIGURE[p]}
            {'︎'}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </span>
  );
}

function Header({ moves, startFen }: { moves: string[]; startFen?: string }) {
  const custom = !!startFen && startFen !== START_FEN;
  if (custom) return <div className="movelist-head">Posição personalizada</div>;
  const { white, black } = openingNames(moves);
  if (!white && !black) return <div className="movelist-head">Posição inicial</div>;
  return (
    <div className="movelist-head">
      {white && (
        <span className="opening-side">
          <span className="side-swatch white" aria-label="Brancas" />
          {white}
        </span>
      )}
      {black && (
        <span className="opening-side">
          <span className="side-swatch black" aria-label="Pretas" />
          {black}
        </span>
      )}
    </div>
  );
}

export default function MoveList({
  moves,
  marks,
  current,
  onSelect,
  startFen,
  result,
}: {
  moves: string[];
  /** Indexado pelo meio-lance (1 = primeiro lance). */
  marks: MoveMark[];
  current: number;
  onSelect: (ply: number) => void;
  /** Posição inicial; define o número do primeiro lance e se as pretas começam. */
  startFen?: string;
  /** Resultado mostrado depois do último lance ("1-0", "0-1", "1/2-1/2"). */
  result?: string;
}) {
  const parts = startFen?.split(' ') ?? [];
  const blackFirst = parts[1] === 'b';
  const firstNumber = Math.max(1, Number(parts[5]) || 1);
  // Com as pretas começando, a primeira casa das brancas fica vazia ("…").
  const offset = blackFirst ? 1 : 0;
  const slots = moves.length + offset;
  const rows: number[] = [];
  for (let i = 0; i < slots; i += 2) rows.push(i);
  const body = useRef<HTMLDivElement>(null);
  // Mantém o lance atual visível dentro da lista (sem rolar a página).
  useEffect(() => {
    const box = body.current;
    const el = box?.querySelector<HTMLElement>('.mv.current');
    if (!box || !el) return;
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.top < b.top) box.scrollTop -= b.top - r.top;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
  }, [current, moves.length]);
  return (
    <div className="movelist">
      <Header moves={moves} startFen={startFen} />
      <div className="movelist-body" ref={body}>
        {rows.map((i) => (
          <div className="movelist-row" key={i}>
            <span className="movelist-n">{firstNumber + i / 2}.</span>
            {[i, i + 1].map((slot) => {
              const j = slot - offset;
              if (j < 0) return <span key={slot} className="muted mv-empty">…</span>;
              if (j >= moves.length) return <span key={slot} />;
              const mark = marks[j + 1];
              return (
                <button
                  key={slot}
                  className={`mv ${current === j + 1 ? 'current' : ''}`}
                  onClick={() => onSelect(j + 1)}
                  title={mark?.label}
                  aria-label={moves[j]}
                >
                  {mark && (
                    <span className="mv-icon" style={{ background: mark.color }}>
                      {mark.symbol}
                    </span>
                  )}
                  <Figurine san={moves[j]} />
                </button>
              );
            })}
          </div>
        ))}
        {result && <div className="movelist-result">{result === '1/2-1/2' ? '½-½' : result}</div>}
      </div>
    </div>
  );
}
