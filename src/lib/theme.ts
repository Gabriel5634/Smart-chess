import { useSyncExternalStore } from 'react';
import { loadJSON, saveJSON } from './storage';

export type Theme = 'light' | 'dark';

const listeners = new Set<() => void>();

/** Tema salvo; sem escolha salva, segue o sistema operacional. */
export function getTheme(): Theme {
  const saved = loadJSON<Theme | null>('theme', null);
  if (saved === 'light' || saved === 'dark') return saved;
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** Marca o tema no <html>; o CSS troca as cores por [data-theme='dark']. */
export function applyTheme(theme: Theme = getTheme()): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#171c1a' : '#eef1ea');
}

export function setTheme(theme: Theme): void {
  saveJSON('theme', theme);
  applyTheme(theme);
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, () => 'light');
}
