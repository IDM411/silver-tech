import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { apply } from '../src/engine/engine';
import type { Action } from '../src/engine/types';
import { silentWorkstation as c } from '../src/cases';
import { cue, DEFAULTS, readLevels, seamless, SLIDES, TUNES } from '../src/ui/sound';
import { investigate, Player, writeUp } from './play';

describe('the recordings', () => {
  it('are there, and each is credited with a licence that allows this use', () => {
    const credits = readFileSync('public/audio/CREDITS.md', 'utf8'), files = readdirSync('public/audio').filter((f) => !f.endsWith('.md'));
    expect(files.sort()).toEqual([...TUNES.map((t) => `${t.file}.mp3`), 'rain.mp3', ...SLIDES.map((f) => `${f}.wav`)].sort());
    for (const f of files) expect(credits.split('\n').find((l) => l.includes(f)), f).toMatch(/CC0 1\.0|CC BY 4\.0/);
    for (const t of TUNES) expect(credits).toContain(`| ${t.name} | ${t.by}`);
  });
  it('rain comes round again without a jump', () => {
    const rate = 1000, x = Float32Array.from({ length: 10000 }, (_, i) => i / 10000), [out] = seamless([x], rate);
    expect(out).toHaveLength(6800); expect(out[0]).toBeCloseTo(x[6900], 3); expect(Math.abs(out[0] - out.at(-1)!)).toBeLessThan(0.001);
  });
});
describe('effects', () => {
  const on = (p: Player, a: Action) => { const b = p.s; const o = apply(c, b, a); p.s = o.state; return cue(a, b, o); };
  it('match what happened', () => {
    const p = new Player();
    expect(on(p, { type: 'power', key: 'none' })).toBe('click'); expect(on(p, { type: 'bench', do: 'plug' })).toBe('clunk'); expect(on(p, { type: 'power', key: 'none' })).toBe('beep');
    expect(on(p, { type: 'bench', do: 'open' })).toBe('wrong'); on(p, { type: 'bench', do: 'unplug' }); expect(on(p, { type: 'bench', do: 'open' })).toBe('panel');
    expect(on(p, { type: 'ask', who: 'falk', topic: 'working' })).toBe('found'); expect(on(p, { type: 'linux', line: 'ls' })).toBe('enter'); expect(on(p, { type: 'note', text: 'x' })).toBeNull();
  });
  it('mark the end of the case', () => {
    const p = investigate(new Player()); expect(on(p, { type: 'tie', from: 'e-dust', to: 'vance', rel: 'supports' })).toBe('wrong');
    writeUp(p); expect(on(p, { type: 'submit' })).toBe('gavel'); expect(on(p, { type: 'defend', challenge: 'clock', option: 'battery' })).toBe('wrong');
    const last: Action = { type: 'defend', challenge: 'integrity', option: 'hash' }; p.do({ type: 'defend', challenge: 'clock', option: 'shift' }); p.do({ type: 'defend', challenge: 'badge', option: 'limits' }); expect(on(p, last)).toBe('close');
  });
});
it('keeps the player\'s sound settings and ignores damaged ones', () => {
  expect(readLevels('{"music":0,"effects":0.2,"rain":1,"mute":true}')).toEqual({ music: 0, effects: 0.2, rain: 1, mute: true });
  for (const t of [null, '', '7', '{"music":9}']) expect(readLevels(t)).toEqual(DEFAULTS);
});
