import { describe, expect, it } from 'vitest';
import { displayName, findPlayer, initials, material } from '../src/lib/players';

describe('findPlayer', () => {
  it('acha a foto em formatos diferentes de nome do PGN', () => {
    expect(findPlayer('Carlsen,M')?.name).toBe('Magnus Carlsen');
    expect(findPlayer('Morphy, Paul ')?.name).toBe('Paul Morphy');
    expect(findPlayer('Spassky, Boris V')?.name).toBe('Boris Spassky');
    expect(findPlayer('Fischer, Robert James')?.name).toBe('Bobby Fischer');
  });

  it('não dá a foto para outra pessoa com o mesmo sobrenome', () => {
    expect(findPlayer('Fischer, Johann')).toBeNull();
    expect(findPlayer('Byrne, Donald')).toBeNull();
    expect(findPlayer('Lua')).toBeNull();
  });
});

describe('displayName', () => {
  it('põe o primeiro nome na frente', () => {
    expect(displayName('Byrne, Donald')).toBe('Donald Byrne');
    expect(displayName('Kortschnoj, Viktor')).toBe('Viktor Korchnoi');
    expect(displayName('Lua')).toBe('Lua');
  });
});

describe('initials', () => {
  it('pega até duas letras', () => {
    expect(initials('Donald Byrne')).toBe('DB');
    expect(initials('Você')).toBe('V');
    expect(initials('Jose Raul Capablanca')).toBe('JC');
  });
});

describe('material', () => {
  it('posição inicial: nada capturado', () => {
    const m = material('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(m.white).toEqual({ captured: [], advantage: 0 });
    expect(m.black).toEqual({ captured: [], advantage: 0 });
  });

  it('brancas capturaram um cavalo: vantagem 3', () => {
    const m = material('r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(m.white).toEqual({ captured: ['n'], advantage: 3 });
    expect(m.black).toEqual({ captured: [], advantage: 0 });
  });

  it('promoção não gera captura negativa', () => {
    // Brancas promoveram (2 damas, 7 peões); pretas sem um peão.
    const m = material('rnbqkbnr/ppppppp1/8/8/8/8/PPPPPPP1/RNBQKBNQ w Qkq - 0 1');
    expect(m.black.captured).toEqual(['p', 'r']);
    expect(m.white.captured).toEqual(['p']);
    expect(m.white.advantage).toBe(4);
  });
});
