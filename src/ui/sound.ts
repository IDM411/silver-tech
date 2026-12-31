/** Music, effects and rain, all made in the browser. There are no audio files. */
import type { Action, GameState, Outcome } from '../engine/types';
import { BARS, BPM, pass, type Note } from './score';

export type Effect = 'found' | 'page' | 'click' | 'clunk' | 'panel' | 'hum' | 'beep' | 'start' | 'key' | 'enter' | 'thread' | 'wrong' | 'right' | 'stamp' | 'gavel' | 'close';
export interface Levels { music: number; effects: number; rain: number; mute: boolean }
export const DEFAULTS: Levels = { music: 0.6, effects: 0.65, rain: 0.35, mute: false };
export function readLevels(text: string | null): Levels {
  try {
    const x = JSON.parse(text ?? '');
    const n = (k: 'music' | 'effects' | 'rain') => (typeof x[k] === 'number' && x[k] >= 0 && x[k] <= 1 ? x[k] : DEFAULTS[k]);
    return { music: n('music'), effects: n('effects'), rain: n('rain'), mute: x.mute === true };
  } catch { return DEFAULTS; }
}

const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** The instruments, wired to a context. Also used with an offline context, to measure the mix. */
export function studio(ctx: BaseAudioContext) {
  const bus = () => { const g = ctx.createGain(); g.gain.value = 0; return g; };
  const [music, effects, rain] = [bus(), bus(), bus()];
  const safe = ctx.createDynamicsCompressor(); safe.threshold.value = -14; safe.ratio.value = 20; safe.attack.value = 0.002;
  const master = ctx.createGain(); master.gain.value = 0.6; safe.connect(master).connect(ctx.destination);
  for (const b of [music, effects, rain]) b.connect(safe);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  // A small dark room.
  const room = ctx.createConvolver();
  { const n = Math.floor(ctx.sampleRate * 1.9); const b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y = 0.6 * y + 0.4 * (Math.random() * 2 - 1); d[i] = y * (1 - i / n) ** 3.2; } } room.buffer = b; }
  const wet = ctx.createGain(); wet.gain.value = 0.35; room.connect(wet).connect(music);

  const env = (to: AudioNode, t: number, peak: number, attack: number, end: number, send = 0) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(to);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s).connect(room); }
    return g;
  };
  const tone = (to: AudioNode, type: OscillatorType, f: number, t: number, end: number) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(end + 0.05); return o; };
  const filter = (to: AudioNode, type: BiquadFilterType, f: number, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const hiss = (to: AudioNode, t: number, end: number) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); s.start(t, (t * 0.37) % 1.5); s.stop(end + 0.05); };

  const vibes = (to: AudioNode, f: number, t: number, len: number, v: number, send = 0) => {
    const end = t + Math.max(1.4, len);
    tone(env(to, t, v * 0.2, 0.004, end, send), 'sine', f, t, end); tone(env(to, t, v * 0.045, 0.002, t + 0.35, send), 'sine', f * 4, t, t + 0.35);
  };
  const play = (n: Note, t: number, beat: number) => {
    const len = n.len * beat, f = hz(n.note);
    if (n.voice === 'vibes') vibes(music, f, t, len, n.vel, 0.7);
    if (n.voice === 'bass') {
      const g = env(music, t, n.vel * 0.42, 0.012, t + len * 1.15);
      const low = filter(g, 'lowpass', 620); tone(low, 'triangle', f, t, t + len * 1.15); const o = ctx.createGain(); o.gain.value = 0.32; o.connect(low); tone(o, 'triangle', f * 2, t, t + len * 1.15);
      hiss(filter(env(music, t, n.vel * 0.035, 0.002, t + 0.04), 'bandpass', 900), t, t + 0.04);
    }
    if (n.voice === 'brush') hiss(filter(env(music, t, n.vel * 0.13, len * 0.4, t + len), 'bandpass', 4200, 0.5), t, t + len);
    if (n.voice === 'tap') hiss(filter(env(music, t, n.vel * 0.18, 0.003, t + 0.11, 0.4), 'highpass', 5200), t, t + 0.11);
    if (n.voice === 'horn') {
      // A muted trumpet: it slides up to the note, and the vibrato comes in late.
      const end = t + len + 0.12, g = ctx.createGain(), v = n.vel * 0.24;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.07); g.gain.linearRampToValueAtTime(v * 0.75, t + len * 0.8); g.gain.linearRampToValueAtTime(0.0001, end);
      g.connect(music); const s = ctx.createGain(); s.gain.value = 0.8; g.connect(s).connect(room);
      const mute = filter(filter(g, 'lowpass', 2600), 'bandpass', 1150, 0.9);
      const o = tone(mute, 'sawtooth', f, t, end); o.detune.setValueAtTime(-45, t); o.detune.linearRampToValueAtTime(0, t + 0.09);
      if (len > 0.7) { const depth = ctx.createGain(); depth.gain.setValueAtTime(0, t + 0.35); depth.gain.linearRampToValueAtTime(11, t + 0.9); depth.connect(o.detune); tone(depth, 'sine', 5.1, t, end); }
    }
  };

  const knock = (t: number, f: number, v: number, len = 0.13) => { const o = tone(env(effects, t, v, 0.002, t + len), 'sine', f, t, t + len); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + len); };
  const puff = (t: number, type: BiquadFilterType, f: number, v: number, attack: number, len: number, q = 0.8) => hiss(filter(env(effects, t, v, attack, t + len), type, f, q), t, t + len);
  const chime = (t: number, notes: number[], gap: number, v = 0.9) => notes.forEach((n, i) => vibes(effects, hz(n), t + i * gap, 1.5, v));
  const effect: Record<Effect, (t: number) => void> = {
    found: (t) => { puff(t, 'bandpass', 3400, 0.09, 0.03, 0.12); puff(t + 0.13, 'bandpass', 2900, 0.08, 0.03, 0.14); chime(t + 0.22, [67, 74], 0.13); },
    page: (t) => { puff(t, 'bandpass', 2200, 0.3, 0.08, 0.26, 0.5); puff(t + 0.12, 'highpass', 4800, 0.1, 0.03, 0.14); },
    click: (t) => { puff(t, 'bandpass', 2600, 0.5, 0.001, 0.022); knock(t, 420, 0.24, 0.03); },
    clunk: (t) => { knock(t, 170, 0.5); puff(t, 'bandpass', 1500, 0.24, 0.001, 0.05); puff(t + 0.09, 'bandpass', 2700, 0.17, 0.001, 0.025); },
    panel: (t) => { puff(t, 'bandpass', 1900, 0.2, 0.1, 0.34, 3); knock(t + 0.32, 240, 0.35); },
    hum: (t) => { effect.click(t); const o = tone(filter(env(effects, t + 0.05, 0.16, 0.5, t + 1.7), 'lowpass', 420), 'sawtooth', 48, t + 0.05, t + 1.7); o.frequency.linearRampToValueAtTime(96, t + 0.8); puff(t + 0.05, 'lowpass', 900, 0.09, 0.6, 1.7); },
    beep: (t) => { effect.hum(t); for (const x of [0.75, 1.0]) tone(env(effects, t + x, 0.06, 0.005, t + x + 0.17), 'square', 440, t + x, t + x + 0.17); },
    start: (t) => { effect.hum(t); chime(t + 0.8, [60, 67, 72, 76], 0.14); },
    key: (t) => { puff(t, 'bandpass', 2300 + Math.random() * 1200, 0.4, 0.001, 0.02); knock(t, 260, 0.16, 0.025); },
    enter: (t) => { puff(t, 'bandpass', 1700, 0.5, 0.001, 0.035); knock(t, 190, 0.32, 0.05); },
    thread: (t) => { tone(filter(env(effects, t, 0.3, 0.003, t + 0.6), 'lowpass', 1500), 'sawtooth', hz(55), t, t + 0.6); chime(t + 0.1, [67, 72], 0.1, 0.6); },
    wrong: (t) => { for (const [x, n] of [[0, 51], [0.17, 50]]) tone(filter(env(effects, t + x, 0.3, 0.01, t + x + 0.4), 'lowpass', 700), 'triangle', hz(n), t + x, t + x + 0.4); },
    right: (t) => chime(t, [72, 79], 0.1, 0.7),
    stamp: (t) => { knock(t, 120, 0.7, 0.2); puff(t, 'lowpass', 1300, 0.4, 0.001, 0.07); },
    gavel: (t) => { for (const x of [0, 0.32]) { knock(t + x, 310, 0.42, 0.09); puff(t + x, 'bandpass', 1300, 0.3, 0.001, 0.04); } },
    close: (t) => { effect.stamp(t); chime(t + 0.4, [48, 55, 60, 63, 69, 74], 0.16); },
  };

  const wash = (t = 0) => {
    const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = b.getChannelData(0);
    for (let i = 0, y = 0; i < d.length; i++) { y = 0.96 * y + 0.04 * (Math.random() * 2 - 1); d[i] = y * 2.4 + (Math.random() < 0.0006 ? Math.random() * 0.2 : 0); }
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(filter(rain, 'lowpass', 2400)); s.start(t);
  };
  return { music, effects, rain, play, effect, wash };
}

/* ---------- playing ---------- */

let ctx: AudioContext | null = null;
let kit: ReturnType<typeof studio> | null = null;
let level: Levels = DEFAULTS;
let timer = 0;
let queue: Note[] = [];
let round = 0;
let from = 0;
const BEAT = 60 / BPM;

/** Keeps a little over two seconds of music lined up, which is enough when a browser slows its timers. */
function fill() {
  if (!ctx || !kit || ctx.state !== 'running') return;
  if (from < ctx.currentTime - 1 && !queue.length) from = ctx.currentTime + 0.1;
  for (;;) {
    if (!queue.length) { if (from > ctx.currentTime + 2.5) return; queue = pass(round++); }
    const t = from + queue[0].at * BEAT;
    if (t > ctx.currentTime + 2.5) return;
    const n = queue.shift()!;
    if (t > ctx.currentTime - 0.05) kit.play(n, Math.max(t, ctx.currentTime), BEAT);
    if (!queue.length) from += BARS * 4 * BEAT;
  }
}
function apply() {
  if (!ctx || !kit) return;
  const t = ctx.currentTime, on = level.mute ? 0 : 1;
  // Squared, so that the slider follows the ear.
  kit.music.gain.setTargetAtTime(on * level.music ** 2 * 1.6, t, 0.3); kit.effects.gain.setTargetAtTime(on * level.effects ** 2 * 1.4, t, 0.03); kit.rain.gain.setTargetAtTime(on * level.rain ** 2, t, 0.4);
  const music = on && level.music > 0;
  if (music && !timer) { from = t + 0.25; queue = []; timer = window.setInterval(fill, 400); fill(); }
  if (!music && timer) { clearInterval(timer); timer = 0; }
}
export function setLevels(l: Levels) { level = l; apply(); }

/** Browsers allow sound only after the player has clicked or pressed something. */
export function wake() {
  try {
    if (!ctx) {
      if (level.mute) return;
      ctx = new AudioContext(); kit = studio(ctx); kit.wash();
      document.addEventListener('visibilitychange', () => { void (document.hidden ? ctx!.suspend() : ctx!.resume()); });
      ctx.addEventListener('statechange', fill);
      apply();
    }
    if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
  } catch { /* no sound available */ }
}
export function sfx(e: Effect) {
  if (!ctx || !kit || level.mute || !level.effects || ctx.state !== 'running') return;
  try { kit.effect[e](ctx.currentTime + 0.01); } catch { /* no sound available */ }
}

/** What an action sounds like. The most important thing that happened wins. */
export function cue(a: Action, before: GameState, o: Outcome): Effect | null {
  const s = o.state;
  if (s.phase === 'closed' && before.phase !== 'closed') return 'close';
  if (s.phase === 'defence' && before.phase === 'active') return 'gavel';
  if (a.type === 'power') return !s.machine.plugged ? 'click' : s.machine.screen === 'windows' ? 'start' : s.machine.screen === 'nodevice' || s.machine.screen === 'bcderror' ? 'beep' : 'hum';
  if (a.type === 'tie') return o.message?.tone === 'bad' ? 'wrong' : s.ties.length > before.ties.length || JSON.stringify(s.ties) !== JSON.stringify(before.ties) ? 'thread' : null;
  if (a.type === 'defend') return o.message?.tone === 'bad' ? 'wrong' : 'right';
  if (a.type === 'submit') return s.returned > before.returned ? 'stamp' : 'wrong';
  if (o.message?.tone === 'bad') return 'wrong';
  if (o.found.length) return 'found';
  if (a.type === 'move') return JSON.stringify(s.machine) !== JSON.stringify(before.machine) ? 'clunk' : 'click';
  if (a.type === 'bench') return s.machine.open !== before.machine.open ? 'panel' : a.do === 'plug' || a.do === 'unplug' || a.do === 'usb' ? 'clunk' : 'click';
  if (a.type === 'linux' || a.type === 'winre') return 'enter';
  if (a.type === 'readFile' || a.type === 'exhibit') return 'page';
  if (a.type === 'inspect' || a.type === 'test' || a.type.startsWith('firmware') || a.type === 'untie') return 'click';
  return null;
}
