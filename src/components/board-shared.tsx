import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import type { Square } from 'chess.js';
import { PieceImg } from './pieces';

/** O que as páginas passam ao tabuleiro, seja ele 2D ou 3D. */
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

export type Side = 'w' | 'b';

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

/**
 * Seleção, lances por clique e promoção pendente: a parte do tabuleiro que não depende
 * de como ele é desenhado. O 2D e o 3D usam a mesma, para se comportarem igual.
 */
export function useBoardInteraction(fen: string, onMove: BoardProps['onMove']) {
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
  const turn: Side = fen.split(' ')[1] === 'b' ? 'b' : 'w';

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

  /** Clique numa casa; `pieceColor` é a cor da peça que está nela, se houver. */
  function clickSquare(square: string, pieceColor: Side | null): void {
    if (!onMove) return;
    if (selected && targets.includes(square)) {
      attempt(selected, square);
    } else if (pieceColor === turn) {
      setSelected(square === selected ? null : square);
    } else {
      setSelected(null);
    }
  }

  function choosePromotion(piece: string): void {
    if (!pending) return;
    const { from, to } = pending;
    setPending(null);
    onMove?.(from, to, piece);
  }

  return {
    interactive,
    turn,
    selected,
    targets,
    pending,
    attempt,
    clickSquare,
    choosePromotion,
    cancelPromotion: () => setPending(null),
  };
}

export function PromotionPicker({
  turn,
  onChoose,
  onCancel,
}: {
  turn: Side;
  onChoose: (piece: string) => void;
  onCancel: () => void;
}) {
  return (
    <div className="promo" role="dialog" aria-label="Escolha a peça da promoção">
      {PROMO.map((p) => (
        <button key={p} aria-label={`Promover para ${p}`} onClick={() => onChoose(p)}>
          <PieceImg code={`${turn}${p.toUpperCase()}`} style={{ width: '85%', height: '85%', margin: 'auto' }} />
          <span className="sr-only">{PROMO_SYMBOL[p][turn === 'w' ? 0 : 1]}</span>
        </button>
      ))}
      <button className="promo-cancel" onClick={onCancel} aria-label="Cancelar">
        ✕
      </button>
    </div>
  );
}
