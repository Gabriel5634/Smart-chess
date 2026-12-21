import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { reviewHistoryGame, luaSays, HISTORIC_INFO, bestArrow } from '../src/lib/lua';
import { gameAccuracies, winPct } from '../src/lib/review';
import type { HistoryGame, PositionEval } from '../src/lib/history';

/** Monta uma partida com avaliações falsas: todo lance jogado é o "melhor" com 0,00, salvo `over`. */
function game(moves: string[], over: Record<number, Partial<PositionEval>> = {}, extra: Partial<HistoryGame> = {}): HistoryGame {
  const c = new Chess();
  const evals: PositionEval[] = [];
  for (let i = 0; i <= moves.length; i++) {
    let b = '';
    if (i < moves.length) {
      const m = c.move(moves[i]);
      b = m.from + m.to + (m.promotion ?? '');
    }
    evals.push({ s: { cp: 0 }, b, pv: b ? [b] : [], ...over[i] });
  }
  return {
    id: 'tal-1960-tal-rival', white: 'Tal, Mihail', black: 'Rival, Fulano', event: 'Riga', site: 'Riga', year: 1960,
    result: '1-0', eco: '', plies: moves.length, collection: 'tal', absurd: false, moves, evals, ...extra,
  };
}

// 5.Nxe5 entrega o cavalo por um peão (sacrifício). Antes dele, o Stockfish preferia d4.
const SAC = ['a4', 'e5', 'Nf3', 'Nc6', 'Nxe5', 'Nxe5'];
const sacError = { 4: { b: 'd2d4', pv: ['d2d4'] }, 5: { s: { cp: -150 } }, 6: { s: { cp: -150 } } };

describe('reviewHistoryGame', () => {
  it('sacrifício que o Stockfish chama de erro vira Histórico só em partida absurda', () => {
    const absurd = game(SAC, sacError, { absurd: true });
    const normal = game(SAC, sacError);
    const a = reviewHistoryGame(absurd).moves[4];
    const n = reviewHistoryGame(normal).moves[4];
    expect(a.sacrifice).toBe(true);
    expect(a.classification).toBe('erro');
    expect(a.historic).toBe(true);
    expect(n.historic).toBe(false);

    const sa = luaSays(absurd, reviewHistoryGame(absurd).moves, 5);
    expect(sa.mood).toBe('empolgada');
    expect(sa.text).toContain('Stockfish');
    expect(sa.text).toContain('d4');
    expect(luaSays(normal, reviewHistoryGame(normal).moves, 5).mood).toBe('preocupada');
    expect(HISTORIC_INFO).toEqual({ label: 'Histórico', symbol: '♛', color: '#b07cd8' });
  });

  it('precisão ignora os lances históricos', () => {
    const ra = reviewHistoryGame(game(SAC, sacError, { absurd: true }));
    const rn = reviewHistoryGame(game(SAC, sacError));
    const g = game(SAC, sacError, { absurd: true });
    const skip = new Set(ra.moves.filter((m) => m.historic).map((m) => m.ply - 1));
    expect(skip.size).toBe(1);
    expect(ra.accuracy).toEqual(gameAccuracies(g.evals.map((e) => winPct(e.s)), true, skip));
    expect(rn.accuracy.white).not.toBe(ra.accuracy.white);
  });
});

describe('luaSays', () => {
  it('capivarada → assustada; brilhante → empolgada', () => {
    const capi = game(SAC, { 4: { b: 'd2d4', pv: ['d2d4'] }, 5: { s: { cp: -600 } }, 6: { s: { cp: -600 } } });
    expect(reviewHistoryGame(capi).moves[4].classification).toBe('capivarada');
    expect(luaSays(capi, reviewHistoryGame(capi).moves, 5).mood).toBe('assustada');
    const bril = game(SAC);
    expect(reviewHistoryGame(bril).moves[4].classification).toBe('brilhante');
    expect(luaSays(bril, reviewHistoryGame(bril).moves, 5).mood).toBe('empolgada');
  });

  it('fala final: mate, abandono e empate', () => {
    const mate = game(['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#']);
    const m = luaSays(mate, reviewHistoryGame(mate).moves, 7);
    expect(m.mood).toBe('comemorando');
    expect(m.text).toMatch(/mate/i);
    expect(m.text).toContain('Tal');

    const resign = game(['a4', 'e5', 'Nf3', 'Nc6']);
    expect(luaSays(resign, reviewHistoryGame(resign).moves, 4).text).toMatch(/fim de jogo/i);
    expect(luaSays(resign, reviewHistoryGame(resign).moves, 4).text).toContain('Rival');

    const draw = game(['a4', 'e5', 'Nf3', 'Nc6'], {}, { result: '1/2-1/2' });
    expect(luaSays(draw, reviewHistoryGame(draw).moves, 4).text).toMatch(/empate/i);
  });

  it('introdução: a curada, ou uma automática com jogadores, evento e ano', () => {
    const g = game(['a4', 'e5']);
    const auto = luaSays(g, reviewHistoryGame(g).moves, 0);
    expect(auto.text).toContain('Tal');
    expect(auto.text).toContain('Rival');
    expect(auto.text).toContain('Riga');
    expect(auto.text).toContain('1960');
    const cur = game(['a4', 'e5'], {}, { intro: 'Uma partida incrível. Vamos ver!' });
    expect(luaSays(cur, reviewHistoryGame(cur).moves, 0).text).toContain('Uma partida incrível. Vamos ver!');
  });

  it('cita o sobrenome, não repete fala em lances seguidos e é estável', () => {
    // 1.a4 a5 está no catálogo de aberturas (livro); a comparação começa depois dele.
    const moves = ['a4', 'a5', 'h4', 'h5', 'b3', 'b6', 'g3', 'g6', 'c3', 'c6', 'd3'];
    const g = game(moves);
    const r = reviewHistoryGame(g).moves;
    expect(r.slice(2, 10).every((m) => m.classification === r[2].classification)).toBe(true);
    const texts = [3, 4, 5, 6, 7, 8, 9, 10].map((p) => luaSays(g, r, p).text);
    expect(texts[0]).toContain('Tal');
    expect(texts[1]).toContain('Rival');
    for (let i = 1; i < texts.length; i++) expect(texts[i]).not.toBe(texts[i - 1]);
    for (let i = 2; i < texts.length; i++) expect(texts[i]).not.toBe(texts[i - 2]);
    expect(luaSays(g, r, 5)).toEqual(luaSays(g, r, 5));
  });

  it('roque, promoção e en passant têm frase própria e não quebram', () => {
    const moves = ['e4', 'f5', 'exf5', 'g6', 'fxg6', 'Nf6', 'gxh7', 'Rg8', 'hxg8=Q', 'Nxg8', 'd4', 'a6', 'd5', 'e5', 'dxe6', 'Nf6', 'Nf3', 'a5', 'Be2', 'a4', 'O-O'];
    const g = game(moves, {}, { result: '1/2-1/2' });
    const r = reviewHistoryGame(g).moves;
    const all = moves.map((_, i) => luaSays(g, r, i + 1).text);
    expect(all[8]).toMatch(/promo|dama/i);
    expect(all[14]).toMatch(/en passant/i);
    expect(all[20]).toMatch(/roque/i);
    expect(all[2]).toMatch(/captur|come|pega/i);
  });
});

describe('sacrifício que deixa outra peça para trás (como 18.Bd6 na Imortal)', () => {
  // 2...d5 ataca a dama em g4; 3.a3 ignora a ameaça e deixa a dama ser capturada.
  const LEAVE = ['e3', 'e5', 'Qg4', 'd5', 'a3', 'Bxg4'];
  const over = { 4: { b: 'g4g3', pv: ['g4g3'] }, 5: { s: { cp: -150 } }, 6: { s: { cp: -150 } } };

  it('de quem venceu a partida absurda vira Histórico', () => {
    const r = reviewHistoryGame(game(LEAVE, over, { absurd: true, result: '1-0' })).moves[4];
    expect(r.classification).toBe('erro');
    expect(r.historic).toBe(true);
  });

  it('de quem perdeu, ou fora das absurdas, continua erro', () => {
    expect(reviewHistoryGame(game(LEAVE, over, { absurd: true, result: '0-1' })).moves[4].historic).toBe(false);
    expect(reviewHistoryGame(game(LEAVE, over, { result: '1-0' })).moves[4].historic).toBe(false);
  });

  it('lance ruim sem entregar material não vira Histórico', () => {
    const quiet = game(['a4', 'e5', 'Nf3', 'Nc6', 'h3', 'd6'], { 4: { b: 'd2d4', pv: ['d2d4'] }, 5: { s: { cp: -150 } }, 6: { s: { cp: -150 } } }, { absurd: true });
    const m = reviewHistoryGame(quiet).moves[4];
    expect(m.classification).toBe('erro');
    expect(m.historic).toBe(false);
  });
});

describe('achados da revisão final: a Lua não afirma o que não sabe', () => {
  it('fala do lance Histórico não diz que o lance é famoso', () => {
    const g = game(SAC, sacError, { absurd: true });
    const r = reviewHistoryGame(g).moves;
    for (let k = 0; k < 6; k++) {
      const t = luaSays({ ...g, id: `x${k}` }, r, 5).text;
      expect(t).not.toMatch(/famos|lembra|para a história|entrou para a história/i);
      expect(t).toContain('Stockfish');
      expect(t).toContain('d4');
    }
  });

  it('vitória sem mate não diz "abandonou"; empate não julga', () => {
    const resign = game(['a4', 'e5', 'Nf3', 'Nc6'], {}, { result: '0-1' });
    const t = luaSays(resign, reviewHistoryGame(resign).moves, 4).text;
    expect(t).not.toMatch(/abandon/i);
    expect(t).toMatch(/vitória de Rival/i);
    const draw = game(['a4', 'e5', 'Nf3', 'Nc6'], {}, { result: '1/2-1/2' });
    expect(luaSays(draw, reviewHistoryGame(draw).moves, 4).text).not.toMatch(/jogaram bem/i);
  });

  it('introdução automática diz "evento", não "torneio"', () => {
    const g = game(['a4', 'e5'], {}, { event: 'World Championship 28th' });
    const t = luaSays(g, reviewHistoryGame(g).moves, 0).text;
    expect(t).not.toMatch(/torneio/);
    expect(t).toContain('World Championship 28th');
  });

  it('seta do melhor lance também no lance Histórico', () => {
    const r = reviewHistoryGame(game(SAC, sacError, { absurd: true })).moves;
    expect(r[4].historic).toBe(true);
    expect(bestArrow(r[4])).toEqual([['d2', 'd4']]);
    expect(bestArrow(r[0])).toEqual([]);
  });
});
