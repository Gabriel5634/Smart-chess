import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../lib/theme';
import { parseBoard } from '../lib/board3d';
import { ChessScene } from './board3d/ChessScene';
import type { SceneHandlers } from './board3d/ChessScene';
import { PromotionPicker, useBoardInteraction } from './board-shared';
import type { BoardProps, Side } from './board-shared';

function cssVar(name: string, fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export default function Board3D({
  fen,
  orientation,
  onMove,
  arrows,
  highlights,
  lastMove,
  badge,
  onUnavailable,
}: BoardProps & { onUnavailable?: () => void }) {
  const theme = useTheme();
  const { interactive, turn, selected, targets, pending, attempt, clickSquare, choosePromotion, cancelPromotion } =
    useBoardInteraction(fen, onMove);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const [scene, setScene] = useState<ChessScene | null>(null);
  const pieces = useMemo(() => parseBoard(fen), [fen]);

  // A cena é criada uma vez; ela chama sempre a versão mais nova destes tratadores.
  const handlers = useRef<SceneHandlers>({ canDrag: () => false, onSquareClick: () => {}, onDrop: () => false });
  const unavailable = useRef(onUnavailable);
  useLayoutEffect(() => {
    const colorAt = (sq: string): Side | null => (pieces.get(sq)?.[0] as Side | undefined) ?? null;
    handlers.current = {
      canDrag: (sq) => interactive && colorAt(sq) === turn,
      onSquareClick: (sq) => clickSquare(sq, colorAt(sq)),
      onDrop: (from, to) => attempt(from, to),
    };
    unavailable.current = onUnavailable;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let s: ChessScene;
    try {
      s = new ChessScene(canvas, {
        canDrag: (sq) => handlers.current.canDrag(sq),
        onSquareClick: (sq) => handlers.current.onSquareClick(sq),
        onDrop: (from, to) => handlers.current.onDrop(from, to),
      });
    } catch (error) {
      console.warn('Sem WebGL para o tabuleiro 3D; usando o 2D.', error);
      unavailable.current?.();
      return;
    }
    s.onBadge = (x, y, visible) => {
      const el = badgeRef.current;
      if (!el) return;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      el.style.visibility = visible ? 'visible' : 'hidden';
    };
    setScene(s);
    return () => {
      s.dispose();
      setScene(null);
    };
  }, []);

  useEffect(() => {
    scene?.setOrientation(orientation);
  }, [scene, orientation]);

  useEffect(() => {
    scene?.setPosition(fen);
  }, [scene, fen]);

  // Chaves de texto, como no 2D: arrays novos com o mesmo conteúdo não redesenham o tampo.
  const lastKey = lastMove?.join(',') ?? '';
  const highKey = (highlights ?? []).join(',');
  const targetKey = targets.join(',');
  useEffect(() => {
    if (!scene) return;
    scene.setLook({
      light: cssVar('--sq-light', '#f4f6f0'),
      dark: cssVar('--sq-dark', '#8b9cc4'),
      frame: cssVar('--frame', '#24282d'),
      label: cssVar('--sq-light', '#f4f6f0'),
      lastMove: lastKey ? lastKey.split(',') : [],
      highlights: highKey ? highKey.split(',') : [],
      selected,
      targets: targetKey ? targetKey.split(',') : [],
    });
  }, [scene, theme, lastKey, highKey, selected, targetKey]);

  const arrowKey = (arrows ?? []).map((a) => a.join('-')).join(',');
  useEffect(() => {
    if (!scene) return;
    const list = arrowKey ? arrowKey.split(',').map((a) => a.split('-') as [string, string]) : [];
    scene.setArrows(list, theme === 'dark' ? 'rgba(16, 23, 46, 0.85)' : 'rgba(31, 58, 138, 0.8)');
  }, [scene, arrowKey, theme]);

  const badgeSquare = badge?.square ?? null;
  useEffect(() => {
    scene?.setBadge(badgeSquare);
  }, [scene, badgeSquare]);

  return (
    <div className="board-wrap board-3d">
      <canvas
        ref={canvasRef}
        className="board3d-canvas"
        role="img"
        aria-label={`Tabuleiro 3D, ${orientation === 'white' ? 'brancas' : 'pretas'} embaixo`}
        title="Arraste o fundo para girar · Ctrl + roda (ou pinça) para aproximar"
      />
      {badge && (
        <span
          ref={badgeRef}
          className="sq-badge sq-badge-3d"
          style={{ background: badge.color }}
          aria-label={`Classificação ${badge.symbol}`}
        >
          {badge.symbol}
        </span>
      )}
      <button
        type="button"
        className="board3d-reset"
        onClick={() => scene?.resetView()}
        aria-label="Voltar a câmera para a vista inicial"
        title="Voltar a câmera para a vista inicial"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 12a8 8 0 1 0 2.3-5.6" />
          <path d="M4 4v4h4" />
        </svg>
      </button>
      {pending && <PromotionPicker turn={turn} onChoose={choosePromotion} onCancel={cancelPromotion} />}
    </div>
  );
}
