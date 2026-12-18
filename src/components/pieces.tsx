import type { CSSProperties } from 'react';
import type { PieceRenderObject } from 'react-chessboard';

/**
 * Peças "mpchess" de Maxime Chupin (GPLv3+), tiradas do Lichess (lichess-org/lila, public/piece/mpchess).
 * Ficam em public/pieces/mpchess, uma SVG por peça: wK, bQ, ...
 */
const CODES = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'] as const;
const NAMES: Record<string, string> = { K: 'Rei', Q: 'Dama', R: 'Torre', B: 'Bispo', N: 'Cavalo', P: 'Peão' };

export function pieceUrl(code: string): string {
  return `${import.meta.env.BASE_URL}pieces/mpchess/${code}.svg`;
}

export function PieceImg({ code, style }: { code: string; style?: CSSProperties }) {
  const alt = `${NAMES[code[1]] ?? ''} ${code[0] === 'w' ? 'branco' : 'preto'}`.trim();
  return (
    <img
      src={pieceUrl(code)}
      alt={alt}
      draggable={false}
      style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none', ...style }}
    />
  );
}

export const PIECES: PieceRenderObject = Object.fromEntries(
  CODES.map((code) => [code, (props?: { svgStyle?: CSSProperties }) => <PieceImg code={code} style={props?.svgStyle} />]),
);
