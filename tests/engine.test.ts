import { describe, it, expect, vi, afterEach } from 'vitest';
import { Engine, EngineError } from '../src/lib/engine';

const FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** Worker falso: responde ao protocolo UCI, a menos que mandem ficar calado. */
class FakeWorker {
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  onmessageerror: ((e: MessageEvent) => void) | null = null;
  sent: string[] = [];
  silent = false;
  terminated = false;
  constructor(private mode: 'ok' | 'silent-search' | 'crash-on-go' | 'dead' | 'answer-on-stop' = 'ok') {}
  private say(line: string) {
    queueMicrotask(() => this.onmessage?.({ data: line } as MessageEvent));
  }
  postMessage(cmd: string) {
    this.sent.push(cmd);
    if (this.mode === 'dead') return;
    // Como o Stockfish real: ao receber stop, termina a busca com o que tem.
    if (cmd === 'stop' && this.mode === 'answer-on-stop') {
      this.say('info depth 3 multipv 1 score cp 5 pv d2d4');
      this.say('bestmove d2d4');
    }
    if (cmd === 'uci') this.say('uciok');
    if (cmd === 'isready') this.say('readyok');
    if (cmd.startsWith('go')) {
      if (this.mode === 'silent-search' || this.mode === 'answer-on-stop') return;
      if (this.mode === 'crash-on-go') {
        queueMicrotask(() => this.onerror?.(new Event('error')));
        return;
      }
      this.say('info depth 5 multipv 1 score cp 20 pv e2e4');
      this.say('bestmove e2e4');
    }
  }
  terminate() {
    this.terminated = true;
  }
}

afterEach(() => vi.useRealTimers());

describe('Engine robustness', () => {
  it('analyzes with a healthy worker', async () => {
    const e = Engine.create(() => new FakeWorker() as unknown as Worker);
    const r = await e.analyze(FEN, 5);
    expect(r.bestMove).toBe('e2e4');
  });

  it('rejects when the worker crashes and restarts on next request', async () => {
    const made: FakeWorker[] = [];
    const modes = ['crash-on-go', 'ok'] as const;
    const e = Engine.create(() => {
      const w = new FakeWorker(modes[made.length] ?? 'ok');
      made.push(w);
      return w as unknown as Worker;
    });
    await expect(e.analyze(FEN, 5)).rejects.toBeInstanceOf(EngineError);
    expect(made[0].terminated).toBe(true);
    const r = await e.analyze(FEN, 5);
    expect(r.bestMove).toBe('e2e4');
    expect(made).toHaveLength(2);
  });

  it('rejects on timeout when the engine goes silent', async () => {
    vi.useFakeTimers();
    const e = Engine.create(() => new FakeWorker('silent-search') as unknown as Worker, {
      initMs: 1000,
      searchMs: 5000,
    });
    const p = e.analyze(FEN, 5);
    const check = expect(p).rejects.toBeInstanceOf(EngineError);
    await vi.advanceTimersByTimeAsync(6000);
    await check;
  });

  it('rejects when the engine never finishes starting (wasm not loaded)', async () => {
    vi.useFakeTimers();
    const e = Engine.create(() => new FakeWorker('dead') as unknown as Worker, { initMs: 1000, searchMs: 5000 });
    const p = e.play(FEN, 0, 100);
    const check = expect(p).rejects.toBeInstanceOf(EngineError);
    await vi.advanceTimersByTimeAsync(1500);
    await check;
  });

  it('rejects when the worker cannot even be created', async () => {
    const e = Engine.create(() => {
      throw new Error('sem suporte');
    });
    await expect(e.analyze(FEN, 5)).rejects.toBeInstanceOf(EngineError);
  });
});

describe('Engine: pedidos cancelados', () => {
  it('a request cancelled while queued never reaches the engine', async () => {
    const w = new FakeWorker();
    const e = Engine.create(() => w as unknown as Worker);
    const first = e.analyze(FEN, 5);
    const ctrl = new AbortController();
    const stale = e.analyze('8/8/8/8/8/8/k7/4K2R w K - 0 1', 5, 1, ctrl.signal);
    ctrl.abort();
    await first;
    await expect(stale).rejects.toMatchObject({ name: 'AbortError' });
    expect(w.sent.some((c) => c.includes('k7/4K2R'))).toBe(false);
  });

  it('cancelling a running request stops the search', async () => {
    const w = new FakeWorker('silent-search');
    const e = Engine.create(() => w as unknown as Worker);
    const ctrl = new AbortController();
    const p = e.analyze(FEN, 30, 1, ctrl.signal);
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    ctrl.abort();
    expect(w.sent).toContain('stop');
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('busca interrompida não vira resultado (avaliação 2)', () => {
  const tick = () => new Promise((r) => setTimeout(r, 0));

  it('stop() faz a busca em andamento rejeitar com AbortError, não devolver lance parcial', async () => {
    const w = new FakeWorker('answer-on-stop');
    const e = Engine.create(() => w as unknown as Worker);
    const p = e.analyze(FEN, 30);
    await tick();
    await tick();
    e.stop();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('pedido novo interrompe o antigo: o antigo rejeita e o novo funciona', async () => {
    const w = new FakeWorker('answer-on-stop');
    const e = Engine.create(() => w as unknown as Worker);
    const old = e.play(FEN, 20, 60_000);
    await tick();
    await tick();
    const next = e.analyze(FEN, 30);
    await expect(old).rejects.toMatchObject({ name: 'AbortError' });
    await tick();
    e.stop();
    await expect(next).rejects.toMatchObject({ name: 'AbortError' });
  });
});
