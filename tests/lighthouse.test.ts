import { describe, expect, it } from 'vitest';
import { opened, readReading } from '../src/books';
import { begin, CALLS, DEED, faultOf, GATE, judge, LATER, LOCK, next, notes, openReading, ruledOut, SHORE, step, VOICES, WALL, wanted, type More } from '../src/lighthouse';
import { act, analyse, arrival, cable, calls, covers, empty, FAULTS, GROUPS, joins, left, month, night, other, overlap, PASSES, ROOMS, SECS, stranger, strength, T568A, T568B, TIDY, wired, type Ap, type Aps, type Do, type Fault, type Gate, type Kind, type Lock, type Pass, type Sec } from '../src/sim/wifi';

const w = (x: string): Do[] => x.split(', ').map((y) => { const [k, a, b] = y.split(' '); return (k === 'ping' ? { do: k, from: a, to: b } : k === 'channel' ? { do: k, to: +a } : { do: k }) as Do; });
const does = (at: number, m: More, list: Do[]) => list.reduce((x, a) => step(at, x, { act: 'pc', a }).m, m);
const ap = (room: Ap['room'], band: Ap['band'], ch: number, width = 20): Ap => ({ room, band, ch, width }), fine = (a: Ap | null, b: Ap | null = null) => arrival({ a, b }).lines.map((x) => x.ok);
const seedFor = (f: Fault) => Array.from({ length: 60 }, (_, i) => i).find((seed) => faultOf(LATER, { seed, round: 0 })!.truth === f)!;

describe('the radio', () => {
  it('fades with distance, and stone stops 5 GHz sooner than 2.4 GHz', () => {
    const { cupboard, office, hall, lamp, kitchen } = Object.fromEntries(Object.entries(ROOMS).map(([k, v]) => [k, v.at])) as Record<keyof typeof ROOMS, (typeof ROOMS)['hall']['at']>;
    expect(strength(hall, office, '2.4')).toBeGreaterThan(strength(hall, kitchen, '2.4')); for (const b of [office, hall, lamp]) expect(strength(cupboard, b, '2.4') - strength(cupboard, b, '5')).toBeGreaterThan(10); expect(strength(hall, lamp, '2.4')).toBeGreaterThan(-68); expect(strength(hall, lamp, '5')).toBeLessThan(-75);
  });
  it('knows which channels keep out of each other’s way', () => {
    const c = (ch: number, width = 20, band: Ap['band'] = '2.4') => ({ band, ch, width }); expect([[1, 6], [6, 11], [1, 11]].some(([a, b]) => overlap(c(a), c(b)))).toBe(false); expect([[1, 3], [3, 6], [6, 9], [9, 11]].every(([a, b]) => overlap(c(a), c(b)))).toBe(true); expect(overlap(c(11, 40), c(6))).toBe(true);
    expect(covers(c(36, 80, '5'))).toEqual([5170, 5250]); expect(covers(c(44, 80, '5'))).toEqual([5170, 5250]); expect(overlap(c(36, 20, '5'), c(44, 20, '5'))).toBe(false); expect(overlap(c(36, 40, '5'), c(44, 40, '5'))).toBe(false); expect(overlap(c(36, 80, '5'), c(149, 80, '5'))).toBe(false);
  });
  it('accepts every plan that would work, and no other', () => {
    for (const a of ['hall', 'tower'] as const) for (const b of ['hall', 'office', 'tower'] as const) for (const width of [20, 40, 80]) expect(fine(ap(a, '2.4', 11), ap(b, '5', 149, width)), `${a} ${b} ${width}`).toEqual([true, true, true]);
    expect(fine(ap('hall', '5', 36, 80), ap('hall', '2.4', 11))).toEqual([true, true, true]);
    // The ferry is on channel 1, the café on 6. The old till does not know 5 GHz, and stone stops it.
    expect(fine(empty.aps.a)).toEqual([false, false, false]); for (const ch of [1, 3, 6, 9]) expect(fine(ap('hall', '2.4', ch), ap('hall', '5', 36))[0], `${ch}`).toBe(false); expect(fine(ap('hall', '2.4', 11, 40), ap('hall', '5', 36))[0]).toBe(false);
    expect(fine(ap('hall', '5', 36), ap('hall', '5', 149))).toEqual([false, true, false]); expect(fine(ap('hall', '2.4', 11))).toEqual([true, false, true]); expect(fine(ap('hall', '2.4', 11), ap('kitchen', '5', 36))[1]).toBe(false); expect(fine(ap('hall', '2.4', 11), ap('hall', '5', 124))[1]).toBe(false);
    expect(fine(ap('hall', '2.4', 11), ap('office', '2.4', 11))).toEqual([false, false, false]); expect(analyse(empty.aps, 'cupboard')).toMatch(/LINTEL-3: 2.4 GHz, channel 6/); expect(analyse(empty.aps as Aps, 'office')).toMatch(/Ferry-Guest/);
  });
});
describe('line, cable, lock and router', () => {
  it('lets two lines pass, and says what is wrong with each of the others', () => {
    const good = (['dsl', 'fibre', 'sat', 'low', 'cell', 'cellfree', 'wisp'] as Kind[]).flatMap((kind) => (['yard', 'gallery'] as const).map((mast) => ({ kind, mast }))).filter((l) => month(l).good); expect(good).toEqual([{ kind: 'cellfree', mast: 'gallery' }, { kind: 'wisp', mast: 'gallery' }]);
    for (const [kind, n] of [['sat', /begin to speak at once/], ['low', /costs 85/], ['cell', /50 GB/], ['dsl', /picture stands still/]] as const) { const bad = month({ kind, mast: 'gallery' }).lines.filter((x) => !x.ok).map((x) => x.text).join(' '); expect(bad, kind).toMatch(n); }
  });
  it('tells a cable that lights the lamps from a good one', () => {
    const c = (top: typeof TIDY | null, foot: typeof TIDY | null) => cable({ ...empty.cable, top, foot });
    expect([c(T568B, T568B), c(T568A, T568A), c(T568A, T568B), c(TIDY, TIDY), c(TIDY, T568B), c(TIDY, null)]).toEqual(['good', 'good', 'crossed', 'split', 'swapped', 'loose']);
    expect(wired({ ...empty.cable, foot: TIDY })).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); expect(wired({ ...empty.cable, top: T568A, foot: T568B })).toEqual([3, 6, 1, 4, 5, 2, 7, 8]); expect(act(empty, { do: 'crimp', end: 'top', order: T568B }).no).toBeTruthy(); expect(act(empty, { do: 'crimp', end: 'foot', order: [...T568B.slice(1), 'o'] }).no).toBeTruthy();
  });
  it('finds only the grey cable', () => {
    const t = act(empty, { do: 'tone' }).pc, say = (from: number, to = from) => act(t, { do: 'probe', from, to }).say; expect(act(empty, { do: 'probe', from: 16, to: 20 }).no).toBeTruthy();
    expect([say(1, 5), say(11, 15), say(16, 20), say(21, 25), say(17), say(19), say(20)].map((x) => (/loudly/.test(x!) ? 2 : /faint/.test(x!) ? 1 : 0))).toEqual([0, 1, 2, 0, 2, 1, 0]); expect(act(t, { do: 'follow', n: 16 }).no).toBeTruthy(); expect(act(t, { do: 'lens' }).no).toBeTruthy();
  });
  it('keeps the stranger out only with a lock that holds', () => {
    const all: Lock[] = (Object.keys(SECS) as Sec[]).flatMap((sec) => (Object.keys(PASSES) as Pass[]).flatMap((pass) => [true, false].map((wps) => ({ sec, pass, wps, hidden: false })))), ok = all.filter((l) => stranger(l).out && joins(l).good);
    expect(ok.map((l) => `${l.sec} ${l.pass} ${l.wps}`)).toEqual(['wpa2 long false', 'mixed long false']); for (const l of all) expect(stranger({ ...l, hidden: true }).out, 'hiding changes nothing').toBe(stranger(l).out);
    expect(stranger({ sec: 'wpa3', pass: 'word', wps: true, hidden: false }).out).toBe(true); expect(stranger({ sec: 'tkip', pass: 'long', wps: false, hidden: false }).out).toBe(false); expect(joins({ ...empty.lock, sec: 'radius' }).good).toBe(false);
  });
  it('lets a night go well only when every door has a reason', () => {
    const g: Gate = { own: true, fresh: true, far: false, upnp: false, guest: true, page: 'screened', doors: [443] }, bad = (x: Partial<Gate>) => night({ ...g, ...x }).lines.filter((y) => !y.ok).length;
    expect(bad({})).toBe(0); for (const x of [{ own: false }, { fresh: false }, { far: true }, { upnp: true }, { guest: false }, { page: 'inside' }, { doors: [] }, { doors: [443, 3389] }] as Partial<Gate>[]) expect(bad(x), JSON.stringify(x)).toBe(1); expect(night({ ...g, upnp: true }).lines.some((x) => /open again/.test(x.text))).toBe(true); expect(night(empty.gate).lines.filter((x) => !x.ok)).toHaveLength(8);
  });
});
/** How a careful person finds each fault, and the repairs that work. */
const AIR = 'call, look, ping air router, ping wire out, list, air, diary', WAY: Record<Fault, { find: string; mend: string[] }> = {
  hog: { find: AIR, mend: ['unplug', 'first'] }, crowded: { find: AIR, mend: ['channel 11'] }, flap: { find: AIR, mend: ['recable'] }, weak: { find: AIR, mend: ['nearer'] }, street: { find: AIR, mend: ['street'] },
  key: { find: 'call, join, diary', mend: ['key'] }, mode: { find: 'call, join, diary', mend: ['mode'] }, filter: { find: 'call, join', mend: ['allow'] }, pool: { find: 'call, look', mend: ['pool'] },
};
describe('Case 004', () => {
  it('works when nothing is wrong, and each group of causes begins alike', () => { expect(calls(empty.calls)).toBe('good'); expect(calls(other.calls)).toBe('good'); for (const [g, is] of [['voice', 'broken'], ['none', 'none']] as const) for (const f of GROUPS[g]) for (const s of [empty, other]) expect(calls(FAULTS[f].make(s).calls), f).toBe(is); });
  it('is done by following the first chapter, also after a wrong turn', () => {
    const play = (m: More) => { let n = 0; for (let s = next(m); s && n < 30; s = next(m), n++) { const [k, a, b] = s.key.split(':'); m = does(VOICES, m, [k === 'do' ? { do: 'ferry' } : k === 'walk' ? { do: 'walk', room: a as Ap['room'] } : { do: 'ap', id: k as 'a', set: a === 'band' || a === 'room' ? { [a]: b } : { [a]: +b } }]); } expect(wanted(VOICES, m)).toBe(''); return n; };
    expect(play(begin(VOICES))).toBe(8); expect(play(does(VOICES, begin(VOICES), [{ do: 'ap', id: 'a', set: { band: '5' } }, { do: 'ap', id: 'b', set: { room: 'kitchen', band: '2.4' } }, { do: 'ap', id: 'b', set: { band: '5', ch: 124 } }]))).toBeLessThan(15);
  });
  for (const [f, { find, mend }] of Object.entries(WAY) as [Fault, (typeof WAY)[Fault]][]) it(`lets a careful player find, prove and mend: ${f}`, () => {
    const at = f === 'hog' ? CALLS : LATER, start = begin(at, undefined, f === 'hog' ? 1 : seedFor(f)), m = does(at, start, w(find)), g = faultOf(at, m)!, all = notes(at, m).map((x) => x.i); expect(g.truth).toBe(f);
    expect(left(g.among, g.base, m.did, m.saw, all)).toEqual([f]); expect(judge(at, m, f, all).ok).toBe(true); for (const x of g.among) if (x !== f) expect(judge(at, m, x, all).note, x).toMatch(/would not fit/); expect(ruledOut(at, m).filter((x) => /Nothing/.test(x.how))).toEqual([]);
    for (const way of mend) { const done = does(at, m, w(way)); expect(wanted(at, done), 'heard only when Pell was rung').not.toBe(''); expect(wanted(at, does(at, done, w('call')))).toBe(''); }
  });
  it('is not solved by somebody who presses anything and reports anything', () => {
    let n = 7; const roll = (k: number) => { n = (n * 16807) % 2147483647; return n % k; }, any = w(`${AIR}, join, speed, pages, ping air out, ping wire router, channel 1, channel 6, channel 11, recable, nearer, first, street, key, mode, allow, pool`); let won = 0;
    for (let i = 0; i < 400; i++) { const m = does(LATER, begin(LATER, undefined, i), Array.from({ length: 30 }, () => any[roll(any.length)])), g = faultOf(LATER, m)!, x = notes(LATER, m).filter(() => roll(2)).map((y) => y.i); if (!wanted(LATER, m) && judge(LATER, m, g.among[roll(g.among.length)], x).ok) won++; } expect(won / 400).toBeLessThan(0.05);
  });
  it('needs the traces as well as the repair before a chapter is done', () => {
    let m = does(SHORE, begin(SHORE), [{ do: 'line', kind: 'wisp' }, { do: 'mast', to: 'gallery' }, { do: 'month' }]); expect(wanted(SHORE, m)).toMatch(/gallery/); m = does(SHORE, m, [{ do: 'roof' }]); expect(wanted(SHORE, m)).toBe(''); expect(m.ev).toContain('dish');
    m = does(WALL, begin(WALL), [{ do: 'crimp', end: 'foot', order: TIDY }, { do: 'lamps' }, { do: 'plugin' }]); expect(m.saw[1]).toMatch(/in order: 1, 2/); expect(m.saw[2]).toMatch(/10 Mb/); expect(wanted(WALL, m)).toMatch(/full speed/);
    m = does(WALL, m, [{ do: 'cut', end: 'foot' }, { do: 'cut', end: 'top' }, { do: 'crimp', end: 'foot', order: T568A }, { do: 'crimp', end: 'top', order: T568A }, { do: 'plugin' }, { do: 'tone' }, { do: 'follow', n: 17 }]); expect(wanted(WALL, m)).toMatch(/upper one/); expect(wanted(WALL, does(WALL, m, [{ do: 'lens' }]))).toBe('');
    m = does(LOCK, begin(LOCK), [{ do: 'lock', set: { sec: 'mixed', pass: 'long', wps: false } }, { do: 'stranger' }, { do: 'joins' }]); expect(wanted(LOCK, m)).toMatch(/label/); expect(wanted(LOCK, does(LOCK, m, [{ do: 'label' }]))).toBe('');
    m = does(GATE, begin(GATE), [{ do: 'gate', set: { own: true, fresh: true, far: false, upnp: false, guest: true, page: 'screened' } }, ...[445, 3389, 8080, 37777].map((port): Do => ({ do: 'door', port })), { do: 'night' }]); expect(wanted(GATE, m)).toMatch(/diary/); m = does(GATE, m, [{ do: 'log' }]); expect(wanted(GATE, m)).toBe(''); expect(m.ev).toEqual(expect.arrayContaining(['admin', 'doors']));
    expect(begin(DEED).ev).toEqual(expect.arrayContaining(['dish', 'lens', 'tuesday', 'lintel3', 'admin'])); expect(does(CALLS, begin(CALLS), w('list')).ev).toContain('tuesday');
  });
  it('opens an old save at the same topic', () => { const at = (n: number) => openReading(readReading('book-004', JSON.stringify({ ...opened(), at: n, stage: 1 }))!).r.at; expect([0, 1, 2, 3, 4, 5, 6].map(at)).toEqual([0, 1, 2, 3, 4, 5, DEED]); });
});
