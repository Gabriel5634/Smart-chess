import { useMemo } from 'react';
import type { ReactNode } from 'react';
import type { CSSProperties } from 'react';
import { Chessboard } from 'react-chessboard';
import type { Arrow } from 'react-chessboard';
import { useTheme } from '../lib/theme';
import { PromotionPicker, useBoardInteraction } from './board-shared';
import type { BoardProps, Side } from './board-shared';
import { PIECES } from './pieces';

// Cores das casas vêm do CSS, para mudar junto com o tema.
const LIGHT = 'var(--sq-light)';
const DARK = 'var(--sq-dark)';

export default function Board2D({ fen, orientation, onMove, arrows, highlights, lastMove, badge }: BoardProps) {
  const theme = useTheme();
  const { turn, selected, targets, pending, attempt, clickSquare, choosePromotion, cancelPromotion } =
    useBoardInteraction(fen, onMove);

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
          pieces: PIECES,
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
          onSquareClick: ({ piece, square }) => clickSquare(square, piece ? (piece.pieceType[0] as Side) : null),
        }}
      />
      {pending && <PromotionPicker turn={turn} onChoose={choosePromotion} onCancel={cancelPromotion} />}
    </div>
  );
}
