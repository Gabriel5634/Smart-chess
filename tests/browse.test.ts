import { describe, it, expect } from 'vitest';
import { browse } from '../src/lib/browse';

describe('browse', () => {
  it('left from live goes one back', () => expect(browse(null, 5, 'ArrowLeft')).toBe(4));
  it('left stops at start', () => expect(browse(0, 5, 'ArrowLeft')).toBe(0));
  it('right from past advances', () => expect(browse(2, 5, 'ArrowRight')).toBe(3));
  it('right reaching last ply returns to live', () => expect(browse(4, 5, 'ArrowRight')).toBeNull());
  it('right on live stays live', () => expect(browse(null, 5, 'ArrowRight')).toBeNull());
  it('Home goes to start, End to live', () => {
    expect(browse(null, 5, 'Home')).toBe(0);
    expect(browse(2, 5, 'End')).toBeNull();
  });
  it('no moves: nothing to browse', () => expect(browse(null, 0, 'ArrowLeft')).toBeNull());
});

describe('useBrowse sem lances', () => {
  it('does not capture arrow keys when there is nothing to browse', async () => {
    const { renderHook } = await import('@testing-library/react');
    const { useBrowse } = await import('../src/lib/browse');
    renderHook(() => useBrowse(0));
    const e = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true });
    const l = new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true });
    window.dispatchEvent(e);
    window.dispatchEvent(l);
    expect(l.defaultPrevented).toBe(false);
  });
});
