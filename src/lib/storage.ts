const PREFIX = 'xadrez:v1:';
const HISTORY_LIMIT = 2000;

export type SavedGame = {
  id: string;
  date: string;
  pgn: string;
  level: number;
  userColor: 'white' | 'black';
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
};

export type PuzzleRecord = { id: string; solved: boolean; date: string };

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

/** Retorna false se o navegador recusar (ex.: armazenamento cheio). */
export function saveJSON(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function getGames(): SavedGame[] {
  const games = loadJSON<SavedGame[]>('games', []);
  return Array.isArray(games) ? games : [];
}

export function addGame(g: Omit<SavedGame, 'id' | 'date'>): SavedGame {
  const game: SavedGame = {
    ...g,
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    date: new Date().toISOString(),
  };
  saveJSON('games', [game, ...getGames()]);
  return game;
}

export function getGame(id: string): SavedGame | undefined {
  return getGames().find((g) => g.id === id);
}

export function getPuzzleRating(): number {
  const r = loadJSON<number>('puzzleRating', 1200);
  return typeof r === 'number' && Number.isFinite(r) ? r : 1200;
}

export function setPuzzleRating(r: number): void {
  saveJSON('puzzleRating', r);
}

export function getPuzzleHistory(): PuzzleRecord[] {
  const h = loadJSON<PuzzleRecord[]>('puzzleHistory', []);
  return Array.isArray(h) ? h : [];
}

export function recordPuzzle(id: string, solved: boolean): void {
  const h = [...getPuzzleHistory(), { id, solved, date: new Date().toISOString() }];
  saveJSON('puzzleHistory', h.slice(-HISTORY_LIMIT));
}
