import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { CSSProperties } from 'react';
import { Chessboard } from 'react-chessboard';
import type { Arrow } from 'react-chessboard';
import { Chess } from 'chess.js';
import type { Square } from 'chess.js';
import { useTheme } from '../lib/theme';

export type BoardProps = {
  fen: string;
  orientation: 'white' | 'black';
  /** Retorna true se o lance foi aceito. Sem onMove o tabuleiro fica só para visualização. */
  onMove?: (from: string, to: string, promotion?: string) => boolean;
  arrows?: [string, string][];
  highlights?: string[];
  lastMove?: [string, string];
  /** Ícone de classificação do lance, desenhado no canto da casa. */
  badge?: { square: string; symbol: string; color: string };
};

// Cores das casas vêm do CSS, para mudar junto com o tema.
const LIGHT = 'var(--sq-light)';
const DARK = 'var(--sq-dark)';
const PROMO = ['q', 'r', 'b', 'n'] as const;
const PROMO_SYMBOL: Record<string, [string, string]> = {
  q: ['♕', '♛'],
  r: ['♖', '♜'],
  b: ['♗', '♝'],
  n: ['♘', '♞'],
};

function legalTargets(fen: string, from: string): string[] {
  try {
    const c = new Chess(fen);
    return c.moves({ square: from as Square, verbose: true }).map((m) => m.to);
  } catch {
    return [];
  }
}

function isPromotion(fen: string, from: string, to: string): boolean {
  try {
    const c = new Chess(fen);
    return c
      .moves({ square: from as Square, verbose: true })
      .some((m) => m.to === to && m.promotion !== undefined);
  } catch {
    return false;
  }
}

export default function Board({ fen, orientation, onMove, arrows, highlights, lastMove, badge }: BoardProps) {
  const theme = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null);
  // Posição nova (ou tabuleiro travado): descarta seleção e promoção pendentes.
  const interactive = Boolean(onMove);
  const [seen, setSeen] = useState({ fen, interactive });
  if (seen.fen !== fen || seen.interactive !== interactive) {
    setSeen({ fen, interactive });
    setSelected(null);
    setPending(null);
  }
  const turn = fen.split(' ')[1] === 'b' ? 'b' : 'w';

  const targets = useMemo(() => (selected ? legalTargets(fen, selected) : []), [fen, selected]);

  function attempt(from: string, to: string): boolean {
    if (!onMove) return false;
    setSelected(null);
    if (isPromotion(fen, from, to)) {
      setPending({ from, to });
      return false;
    }
    return onMove(from, to);
  }

  // Chaves de texto: arrays novos com o mesmo conteúdo não recriam estilos nem o renderizador,
  // assim o tabuleiro não redesenha as 64 casas à toa (ex.: a cada passo da revisão).
  const lastKey = lastMove?.join(',') ?? '';
  const highKey = (highlights ?? []).join(',');
  const targetKey = targets.join(',');
  const squareStyles = useMemo(() => {
    const st: Record<string, CSSProperties> = {};
    for (const sq of lastKey ? lastKey.split(',') : []) st[sq] = { background: 'rgba(244, 224, 77, 0.6)' };
    for (const sq of highKey ? highKey.split(',') : []) {
      st[sq] = { ...st[sq], boxShadow: 'inset 0 0 0 4px rgba(192, 57, 43, 0.9)' };
    }
    if (selected) st[selected] = { background: 'rgba(31, 58, 138, 0.35)' };
    for (const sq of targetKey ? targetKey.split(',') : []) {
      st[sq] = {
        ...st[sq],
        backgroundImage: 'radial-gradient(circle, rgba(31,58,138,0.45) 22%, transparent 24%)',
      };
    }
    return st;
  }, [lastKey, highKey, selected, targetKey]);

  const badgeSquare = badge?.square;
  const badgeSymbol = badge?.symbol;
  const badgeColor = badge?.color;
  const squareRenderer = useMemo(() => {
    if (!badgeSquare) return undefined;
    return ({ square, children }: { square: string; children?: ReactNode }) => (
      <div style={{ width: '100%', height: '100%', position: 'relative', ...squareStyles[square] }}>
        {children}
        {square === badgeSquare && (
          <span className="sq-badge" style={{ background: badgeColor }} aria-label={`Classificação ${badgeSymbol}`}>
            {badgeSymbol}
          </span>
        )}
      </div>
    );
  }, [badgeSquare, badgeSymbol, badgeColor, squareStyles]);

  const boardArrows: Arrow[] = (arrows ?? []).map(([a, b]) => ({
    startSquare: a,
    endSquare: b,
    // Seta é atributo SVG (não aceita var()), então a cor vem do tema em JS.
    color: theme === 'dark' ? 'rgba(16, 23, 46, 0.85)' : 'rgba(31, 58, 138, 0.8)',
  }));

  return (
    <div className="board-wrap">
      <Chessboard
        options={{
          position: fen,
          boardOrientation: orientation,
          allowDragging: Boolean(onMove),
          arrows: boardArrows,
          squareStyles,
          squareRenderer,
          lightSquareStyle: { backgroundColor: LIGHT },
          darkSquareStyle: { backgroundColor: DARK },
          animationDurationInMs: 200,
          canDragPiece: ({ piece }) => Boolean(onMove) && piece.pieceType[0] === turn,
          onPieceDrop: ({ sourceSquare, targetSquare }) =>
            targetSquare ? attempt(sourceSquare, targetSquare) : false,
          onSquareClick: ({ piece, square }) => {
            if (!onMove) return;
            if (selected && targets.includes(square)) {
              attempt(selected, square);
            } else if (piece && piece.pieceType[0] === turn) {
              setSelected(square === selected ? null : square);
            } else {
              setSelected(null);
            }
          },
        }}
      />
      {pending && (
        <div className="promo" role="dialog" aria-label="Escolha a peça da promoção">
          {PROMO.map((p) => (
            <button
              key={p}
              aria-label={`Promover para ${p}`}
              onClick={() => {
                const { from, to } = pending;
                setPending(null);
                onMove?.(from, to, p);
              }}
            >
              {PROMO_SYMBOL[p][turn === 'w' ? 0 : 1]}
            </button>
          ))}
          <button className="promo-cancel" onClick={() => setPending(null)} aria-label="Cancelar">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
