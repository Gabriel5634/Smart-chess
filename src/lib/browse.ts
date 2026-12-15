import { useEffect, useState } from 'react';

export type BrowseKey = 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End';
const KEYS: BrowseKey[] = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];

/**
 * Navegação pelos lances já jogados. `view` null = lance atual (ao vivo);
 * um número = índice da posição vista no passado (0 = posição inicial).
 * `total` = número de lances jogados (a posição atual é a de índice `total`).
 */
export function browse(view: number | null, total: number, key: BrowseKey): number | null {
  if (total <= 0) return null;
  const at = view ?? total;
  let next = at;
  if (key === 'ArrowLeft') next = Math.max(0, at - 1);
  else if (key === 'ArrowRight') next = Math.min(total, at + 1);
  else if (key === 'Home') next = 0;
  else next = total;
  return next >= total ? null : next;
}

/** Liga as setas do teclado à navegação. Ignora teclas digitadas em campos de texto. */
export function useBrowse(total: number) {
  const [view, setView] = useState<number | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!KEYS.includes(e.key as BrowseKey)) return;
      if (total <= 0) return; // nada para navegar: deixa a tecla rolar a página
      e.preventDefault();
      setView((v) => browse(v, total, e.key as BrowseKey));
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [total]);

  // Se a partida encolheu (desfazer, nova partida), volta ao lance atual.
  const safe = view !== null && view >= total ? null : view;
  return [safe, setView] as const;
}
