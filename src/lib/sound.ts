import type { Chess, Move } from 'chess.js';
import { loadJSON, saveJSON } from './storage';

export type SoundKind =
  | 'move'
  | 'capture'
  | 'check'
  | 'castle'
  | 'promote'
  | 'start'
  | 'end'
  | 'illegal'
  | 'correct'
  | 'wrong';

/** Qual som tocar para um lance já feito (`after` é a posição depois do lance). */
export function soundForMove(m: Move, after: Chess): SoundKind {
  if (after.isGameOver()) return 'end';
  if (after.inCheck()) return 'check';
  if (m.promotion) return 'promote';
  if (m.flags.includes('k') || m.flags.includes('q')) return 'castle';
  if (m.captured) return 'capture';
  return 'move';
}

export function isSoundOn(): boolean {
  return loadJSON<boolean>('soundOn', true) !== false;
}

export function setSoundOn(on: boolean): void {
  saveJSON('soundOn', on);
}

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio(): AudioContext {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function noiseBuffer(a: AudioContext): AudioBuffer {
  if (noise) return noise;
  noise = a.createBuffer(1, Math.floor(a.sampleRate * 0.2), a.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

/** "Toc" de madeira: ruído filtrado + batida grave. */
function knock(at: number, freq: number, gain: number, decay: number) {
  const a = audio();
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a);
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 3;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  src.connect(bp).connect(g).connect(a.destination);
  src.start(at);
  src.stop(at + decay + 0.02);

  const osc = a.createOscillator();
  osc.frequency.setValueAtTime(190, at);
  osc.frequency.exponentialRampToValueAtTime(90, at + decay);
  const og = a.createGain();
  og.gain.setValueAtTime(gain * 0.6, at);
  og.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  osc.connect(og).connect(a.destination);
  osc.start(at);
  osc.stop(at + decay + 0.02);
}

function tone(at: number, from: number, to: number, dur: number, gain: number, type: OscillatorType = 'sine') {
  const a = audio();
  const osc = a.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.linearRampToValueAtTime(to, at + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(a.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

export function playSound(kind: SoundKind): void {
  if (!isSoundOn()) return;
  try {
    const t = audio().currentTime + 0.005;
    switch (kind) {
      case 'move':
        knock(t, 1700, 0.5, 0.07);
        break;
      case 'capture':
        knock(t, 1100, 0.7, 0.05);
        knock(t + 0.045, 1500, 0.55, 0.08);
        break;
      case 'check':
        knock(t, 1700, 0.5, 0.07);
        tone(t + 0.03, 880, 880, 0.18, 0.12, 'triangle');
        break;
      case 'castle':
        knock(t, 1700, 0.5, 0.06);
        knock(t + 0.09, 1600, 0.45, 0.07);
        break;
      case 'promote':
        knock(t, 1700, 0.5, 0.06);
        tone(t + 0.03, 660, 990, 0.22, 0.12, 'triangle');
        break;
      case 'start':
        tone(t, 523, 523, 0.14, 0.12);
        tone(t + 0.12, 784, 784, 0.22, 0.12);
        break;
      case 'end':
        tone(t, 659, 659, 0.16, 0.13);
        tone(t + 0.14, 523, 523, 0.16, 0.13);
        tone(t + 0.28, 392, 392, 0.35, 0.13);
        break;
      case 'illegal':
        tone(t, 150, 140, 0.15, 0.08, 'square');
        break;
      case 'correct':
        tone(t, 659, 659, 0.12, 0.13);
        tone(t + 0.1, 988, 988, 0.25, 0.13);
        break;
      case 'wrong':
        tone(t, 330, 330, 0.14, 0.12, 'triangle');
        tone(t + 0.12, 247, 240, 0.3, 0.12, 'triangle');
        break;
    }
  } catch {
    /* navegador sem áudio */
  }
}

/** Compatibilidade: som simples de lance. */
export function playMoveSound(capture: boolean): void {
  playSound(capture ? 'capture' : 'move');
}
