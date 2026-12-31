let ctx: AudioContext | null = null;
let out: GainNode | null = null;
/** Rain made from filtered noise, so there is no audio file to load. Returns nothing to clean up. */
export function rain(on: boolean): void {
  if (!on) { if (out && ctx) out.gain.setTargetAtTime(0, ctx.currentTime, 0.4); return; }
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0, last = 0; i < d.length; i++) { last = 0.96 * last + 0.04 * (Math.random() * 2 - 1); d[i] = last * 6 + (Math.random() < 0.0006 ? Math.random() * 0.5 : 0); }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 2400;
      out = ctx.createGain(); out.gain.value = 0;
      src.connect(low).connect(out).connect(ctx.destination); src.start();
    }
    void ctx.resume(); out!.gain.setTargetAtTime(0.12, ctx.currentTime, 0.8);
  } catch { /* no sound available */ }
}
