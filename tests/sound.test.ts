import { describe, expect, it } from 'vitest';
import { apply } from '../src/engine/engine';
import type { Action } from '../src/engine/types';
import { silentWorkstation as c } from '../src/case001';
import { BARS, CHORDS, HORN, pass, PASSES } from '../src/ui/score';
import { cue, DEFAULTS, readLevels } from '../src/ui/sound';
import { investigate, Player, writeUp } from './play';

describe('the score', () => {
  it('has sixteen full bars, and nothing starts outside them', () => {
    expect(CHORDS).toHaveLength(BARS); for (const x of CHORDS) expect(x.bass).toHaveLength(4);
    for (let n = 0; n < PASSES; n++) for (const x of pass(n)) { expect(x.at).toBeGreaterThanOrEqual(0); expect(x.at).toBeLessThan(BARS * 4); }
  });
  it('rests every long horn note on its chord', () => {
    for (const [bar, , note, len] of HORN) if (len >= 1.5) expect([...CHORDS[bar].notes, CHORDS[bar].bass[0]].map((x) => x % 12), `bar ${bar + 1}`).toContain(note % 12);
  });
  it('never asks one horn for two notes at once', () => { for (let i = 1; i < HORN.length; i++) expect(HORN[i][0] * 4 + HORN[i][1]).toBeGreaterThanOrEqual(HORN[i - 1][0] * 4 + HORN[i - 1][1] + HORN[i - 1][3] - 0.01); });
});
it('has no brushes or other hiss in the music: a player found them annoying', () => { for (let n = 0; n < PASSES; n++) expect([...new Set(pass(n).map((x) => x.voice as string))].filter((v) => !['bass', 'vibes', 'horn'].includes(v))).toEqual([]); });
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
