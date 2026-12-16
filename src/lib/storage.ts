import { LEVELS } from './levels';

const PREFIX = 'xadrez:v1:';
const HISTORY_LIMIT = 2000;
/** Máximo de partidas guardadas; as mais antigas saem primeiro. */
export const GAMES_LIMIT = 500;

export type SavedGame = {
  id: string;
  date: string;
  pgn: string;
  level: number;
  userColor: 'white' | 'black';
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
  /** Contra quem foi; ausente em partidas antigas (= Stockfish). */
  opponent?: 'stockfish' | 'lua';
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

function isGame(g: unknown): g is SavedGame {
  if (!g || typeof g !== 'object') return false;
  const x = g as Record<string, unknown>;
  return (
    typeof x.id === 'string' &&
    typeof x.date === 'string' &&
    typeof x.pgn === 'string' &&
    Number.isInteger(x.level) &&
    (x.level as number) >= 1 &&
    (x.level as number) <= LEVELS.length &&
    (x.userColor === 'white' || x.userColor === 'black') &&
    (x.result === '1-0' || x.result === '0-1' || x.result === '1/2-1/2') &&
    typeof x.reason === 'string' &&
    (x.opponent === undefined || x.opponent === 'stockfish' || x.opponent === 'lua')
  );
}

function isPuzzleRecord(h: unknown): h is PuzzleRecord {
  if (!h || typeof h !== 'object') return false;
  const x = h as Record<string, unknown>;
  return typeof x.id === 'string' && typeof x.solved === 'boolean' && typeof x.date === 'string';
}

export function getGames(): SavedGame[] {
  const games = loadJSON<unknown>('games', []);
  return Array.isArray(games) ? games.filter(isGame) : [];
}

/** Salva a partida. `saved` é false se o navegador recusou (ex.: armazenamento cheio). */
export function addGame(g: Omit<SavedGame, 'id' | 'date'>): { game: SavedGame; saved: boolean } {
  const game: SavedGame = {
    ...g,
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    date: new Date().toISOString(),
  };
  const saved = saveJSON('games', [game, ...getGames()].slice(0, GAMES_LIMIT));
  return { game, saved };
}

export function deleteGame(id: string): boolean {
  return saveJSON(
    'games',
    getGames().filter((g) => g.id !== id),
  );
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
  const h = loadJSON<unknown>('puzzleHistory', []);
  return Array.isArray(h) ? h.filter(isPuzzleRecord) : [];
}

export function recordPuzzle(id: string, solved: boolean): void {
  const h = [...getPuzzleHistory(), { id, solved, date: new Date().toISOString() }];
  saveJSON('puzzleHistory', h.slice(-HISTORY_LIMIT));
}

type Backup = {
  app: 'smart-chess';
  version: 1;
  exportedAt: string;
  data: { games: SavedGame[]; puzzleRating: number; puzzleHistory: PuzzleRecord[]; soundOn: boolean };
};

/** Cópia de segurança de todo o progresso, em JSON. */
export function exportData(): string {
  const backup: Backup = {
    app: 'smart-chess',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      games: getGames(),
      puzzleRating: getPuzzleRating(),
      puzzleHistory: getPuzzleHistory(),
      soundOn: loadJSON<boolean>('soundOn', true) !== false,
    },
  };
  return JSON.stringify(backup, null, 2);
}

export type ImportResult = { ok: true; games: number } | { ok: false; error: string };

/** Substitui o progresso atual pelo do arquivo. Nada muda se o arquivo for inválido. */
export function importData(text: string): ImportResult {
  let b: Partial<Backup>;
  try {
    b = JSON.parse(text) as Partial<Backup>;
  } catch {
    return { ok: false, error: 'O arquivo não é um JSON válido.' };
  }
  if (!b || b.app !== 'smart-chess' || b.version !== 1 || !b.data) {
    return { ok: false, error: 'Este arquivo não é um backup do Smart Chess.' };
  }
  const d = b.data;
  if (!Array.isArray(d.games) || !Array.isArray(d.puzzleHistory) || typeof d.puzzleRating !== 'number') {
    return { ok: false, error: 'O backup está incompleto ou corrompido.' };
  }
  const games = d.games.filter(isGame).slice(0, GAMES_LIMIT);
  const history = d.puzzleHistory.filter(isPuzzleRecord).slice(-HISTORY_LIMIT);
  const previous = Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .map((k) => [k, localStorage.getItem(k)] as const);
  const ok =
    saveJSON('games', games) &&
    saveJSON('puzzleHistory', history) &&
    saveJSON('puzzleRating', Number.isFinite(d.puzzleRating) ? d.puzzleRating : 1200) &&
    saveJSON('soundOn', d.soundOn !== false);
  if (!ok) {
    // Volta ao estado anterior: apaga o que a importação criou e devolve o que existia.
    const old = new Map(previous);
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIX) && !old.has(k)) localStorage.removeItem(k);
    }
    for (const [k, v] of previous) {
      try {
        if (v !== null && localStorage.getItem(k) !== v) localStorage.setItem(k, v);
      } catch {
        /* sem espaço nem para restaurar */
      }
    }
    return { ok: false, error: 'O navegador não deixou salvar (armazenamento cheio?).' };
  }
  return { ok: true, games: games.length };
}
