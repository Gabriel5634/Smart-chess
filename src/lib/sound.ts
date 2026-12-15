let ctx: AudioContext | null = null;

/** Som curto de lance, sintetizado (sem arquivos de áudio). */
export function playMoveSound(capture: boolean): void {
  try {
    ctx ??= new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = capture ? 220 : 330;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (capture ? 0.16 : 0.09));
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  } catch {
    /* sem áudio disponível */
  }
}
