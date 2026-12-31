/** Recorded music and rain, from public/audio, and small effects made in the browser. */
import { useSyncExternalStore } from 'react';
import type { Action, GameState, Outcome } from '../engine/types';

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
  const env = (to: AudioNode, t: number, peak: number, attack: number, end: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(to);
    return g;
  };
  const tone = (to: AudioNode, type: OscillatorType, f: number, t: number, end: number) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(end + 0.05); return o; };
  const filter = (to: AudioNode, type: BiquadFilterType, f: number, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const hiss = (to: AudioNode, t: number, end: number) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); s.start(t, (t * 0.37) % 1.5); s.stop(end + 0.05); };

  const vibes = (to: AudioNode, f: number, t: number, len: number, v: number) => {
    const end = t + Math.max(1.4, len);
    tone(env(to, t, v * 0.2, 0.004, end), 'sine', f, t, end); tone(env(to, t, v * 0.045, 0.002, t + 0.35), 'sine', f * 4, t, t + 0.35);
  };
  const knock = (t: number, f: number, v: number, len = 0.13) => { const o = tone(env(effects, t, v, 0.002, t + len), 'sine', f, t, t + len); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + len); };
  const puff = (t: number, type: BiquadFilterType, f: number, v: number, attack: number, len: number, q = 0.8) => hiss(filter(env(effects, t, v, attack, t + len), type, f, q), t, t + len);
  const chime = (t: number, notes: number[], gap: number, v = 0.9) => notes.forEach((n, i) => vibes(effects, hz(n), t + i * gap, 1.5, v));
  const effect: Record<Effect, (t: number) => void> = {
    found: (t) => chime(t, [67, 74], 0.13),
    page: (t) => { puff(t, 'bandpass', 1600, 0.3, 0.001, 0.03); knock(t, 300, 0.14, 0.04); },
    click: (t) => { puff(t, 'bandpass', 2600, 0.5, 0.001, 0.022); knock(t, 420, 0.24, 0.03); },
    clunk: (t) => { knock(t, 170, 0.5); puff(t, 'bandpass', 1500, 0.24, 0.001, 0.05); puff(t + 0.09, 'bandpass', 2700, 0.17, 0.001, 0.025); },
    panel: (t) => { knock(t, 240, 0.35); puff(t, 'bandpass', 1900, 0.3, 0.001, 0.05); knock(t + 0.14, 200, 0.25); },
    hum: (t) => { effect.click(t); tone(filter(env(effects, t + 0.05, 0.16, 0.5, t + 1.7), 'lowpass', 420), 'sawtooth', 96, t + 0.05, t + 1.7); },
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

  return { music, effects, rain, effect };
}

/* ---------- playing ---------- */

let ctx: AudioContext | null = null;
let kit: ReturnType<typeof studio> | null = null;
let level: Levels = DEFAULTS;

/** The licence of the first one asks for its credit to be shown. */
export const TUNES = [
  { file: 'night-on-the-docks', name: 'Night on the Docks - Sax', by: 'Kevin MacLeod (incompetech.com)', licence: 'CC BY 4.0', terms: 'https://creativecommons.org/licenses/by/4.0/' },
  { file: 'satin-danger', name: 'Satin Danger', by: 'Kevin MacLeod', licence: 'public domain (CC0)', terms: 'https://creativecommons.org/publicdomain/zero/1.0/' },
];
const TUNE = 'digital-detective:tune';
let tune = 0;
try { tune = Math.max(0, TUNES.findIndex((t) => t.file === localStorage.getItem(TUNE))); } catch { /* the first one, then */ }
let player: HTMLAudioElement | null = null, loaded = '', rainOn = false;
const ears = new Set<() => void>(), got = new Map<string, Promise<Blob>>();
export const useTune = () => TUNES[useSyncExternalStore((f) => { ears.add(f); return () => ears.delete(f); }, () => tune)];
/** Fetched when first wanted, and kept. A failed one may be tried again. */
const recording = (file: string, kind = 'mp3') => { let p = got.get(file); if (!p) { p = fetch(`audio/${file}.${kind}`).then((r) => { if (!r.ok) throw new Error(file); return r.blob(); }); p.catch(() => got.delete(file)); got.set(file, p); } return p; };
const wanted = () => !!ctx && !level.mute && level.music > 0 && !document.hidden;

async function playMusic() {
  if (!wanted()) { player?.pause(); return; }
  const file = TUNES[tune].file;
  try {
    if (loaded !== file) {
      const b = await recording(file);
      if (TUNES[tune].file !== file || loaded === file) return;
      if (player!.src) URL.revokeObjectURL(player!.src);
      player!.src = URL.createObjectURL(b); loaded = file;
    }
    if (wanted()) await player!.play();
  } catch { /* no music, but the game goes on */ }
}
export function nextTune() {
  tune = (tune + 1) % TUNES.length; ears.forEach((f) => f()); player?.pause();
  try { localStorage.setItem(TUNE, TUNES[tune].file); } catch { /* it is only forgotten */ }
  void playMusic();
}
/** Lays the end of the rain over its beginning, so that nobody hears where it starts again. */
export function seamless(chans: Float32Array[], rate: number): Float32Array<ArrayBuffer>[] {
  const skip = Math.floor(rate * 0.1), fade = Math.floor(rate * 3);
  return chans.map((d) => {
    const x = d.subarray(skip, d.length - skip), n = x.length - fade, out = new Float32Array(n);
    out.set(x.subarray(0, n));
    for (let i = 0; i < fade; i++) { const a = (i / fade) * (Math.PI / 2); out[i] = x[i] * Math.sin(a) + x[n + i] * Math.cos(a); }
    return out;
  });
}
async function playRain() {
  if (rainOn || !ctx || !kit || level.mute || !level.rain) return;
  rainOn = true;
  try {
    const a = await ctx.decodeAudioData(await (await recording('rain')).arrayBuffer());
    const parts = seamless(Array.from({ length: a.numberOfChannels }, (_, i) => a.getChannelData(i)), a.sampleRate), b = ctx.createBuffer(parts.length, parts[0].length, a.sampleRate);
    parts.forEach((d, i) => b.copyToChannel(d, i));
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(kit.rain); s.start();
  } catch { rainOn = false; }
}
/** A book sliding on its shelf: three recordings, never the same one twice in a row. */
export const SLIDES = ['slide-1', 'slide-2', 'slide-3'];
let slides: AudioBuffer[] = [], lastSlide = 0, sliding: { s: AudioBufferSourceNode; g: GainNode } | null = null;
const fetchSlides = async () => { try { slides = await Promise.all(SLIDES.map(async (f) => ctx!.decodeAudioData(await (await recording(f, 'wav')).arrayBuffer()))); } catch { /* the books are silent */ } };
export function slide() {
  if (!ctx || !kit || !slides.length || level.mute || !level.effects || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  // Quick moves along the shelf let go of one book before the next.
  if (sliding) { sliding.g.gain.setTargetAtTime(0, t, 0.02); sliding.s.stop(t + 0.12); }
  lastSlide = (lastSlide + 1 + Math.floor(Math.random() * (slides.length - 1))) % slides.length;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = slides[lastSlide]; s.playbackRate.value = 0.94 + Math.random() * 0.12; g.gain.value = 1.1;
  s.connect(g).connect(kit.effects); s.start(t); sliding = { s, g }; s.onended = () => { if (sliding?.s === s) sliding = null; };
}
function apply() {
  if (!ctx || !kit) return;
  const t = ctx.currentTime, on = level.mute ? 0 : 1;
  // Squared, so that the slider follows the ear.
  kit.music.gain.setTargetAtTime(on * level.music ** 2 * 1.6, t, 0.3); kit.effects.gain.setTargetAtTime(on * level.effects ** 2 * 1.4, t, 0.03); kit.rain.gain.setTargetAtTime(on * level.rain ** 2 * 3, t, 0.4);
  void playMusic(); void playRain();
}
export function setLevels(l: Levels) { level = l; apply(); }

/** Browsers allow sound only after the player has clicked or pressed something. */
export function wake() {
  try {
    if (!ctx) {
      if (level.mute) return;
      ctx = new AudioContext(); kit = studio(ctx);
      player = new Audio(); ctx.createMediaElementSource(player).connect(kit.music);
      player.addEventListener('ended', () => setTimeout(nextTune, 4000));
      document.addEventListener('visibilitychange', () => { void (document.hidden ? ctx!.suspend() : ctx!.resume()); void playMusic(); });
      apply(); void fetchSlides();
    }
    if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
    // Phones let music start only during a tap, and it may have arrived after the first one.
    if (loaded && player!.paused && !player!.ended) void playMusic();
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
  if (a.type === 'unplugBox') return s.net?.box === before.net?.box ? 'click' : 'clunk';
  if (a.type === 'linux' || a.type === 'winre' || a.type === 'net') return 'enter';
  if (a.type === 'browse' || a.type === 'readFile' || a.type === 'exhibit') return 'page';
  if (a.type === 'look' || a.type === 'pc' || a.type === 'inspect' || a.type === 'test' || a.type.startsWith('firmware') || a.type === 'untie') return 'click';
  return null;
}
