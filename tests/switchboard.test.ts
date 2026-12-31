import { describe, expect, it } from 'vitest';
import { opened, readReading } from '../src/books';
import { begin, CABINET, CAFE, DEED, DESK, DIARIES, DOORS, faultOf, finish, HOSTS, judge, LATER, LEDGER, next, notes, openReading, ruledOut, step, wanted, type More } from '../src/switchboard';
import { act, empty, eye, FAULTS, GROUPS, is, left, mended, morning, other, page, reach, seenBy, whole, wifi, work, type Conf, type Desk, type Do, type Fault, type Lan, type Laptop, type Zone } from '../src/sim/lan';

const d = (x: string): Do => { const [k, a, b] = x.split(' '); return (k === 'plug' ? { do: k, cable: a, to: b ?? null } : k === 'box' ? { do: k, box: a } : k === 'swap' || k === 'inject' ? { do: k, cable: a } : k === 'net' ? { do: k, port: a } : k === 'ping' ? { do: k, desk: a, to: b } : ['ip', 'name', 'browse'].includes(k) ? { do: k, desk: a } : k === 'door' ? { do: k, port: +a } : k === 'ask' ? { do: k, host: a } : { do: k }) as Do; };
const does = (at: number, m: More, list: Do[]) => list.reduce((x, a) => step(at, x, { act: 'pc', a }).m, m), steps = (t: string) => t.split(', ').map(d);
const auto: Conf = { auto: true, ip: '', mask: '', gw: '', dns: '', proxy: '' }, set = (conf: Partial<Conf>, desk: Desk = 'night'): Do => ({ do: 'conf', desk, conf: { ...auto, ...conf } });
const typed = (l: Lan, x: Partial<Conf> = {}) => set({ auto: false, ip: `${l.plan.net}.30`, mask: '255.255.255.0', gw: l.plan.gw, dns: l.plan.dns, ...x });
const seedFor = (f: Fault) => Array.from({ length: 60 }, (_, i) => i).find((seed) => faultOf(LATER, { seed, round: 0 })!.truth === f)!;
const run = (l: Lan, list: Do[]) => list.reduce((q, a) => { const r = act(q, a); expect(r.no, JSON.stringify(a)).toBeUndefined(); return r.pc; }, l);

describe('the network', () => {
  it('works when it is whole, in both houses', () => { for (const l of [whole, other]) { expect(mended(l)).toBe(true); expect(is(l, 'night').ip).toBe(`${l.plan.net}.101`); expect(reach(l, 'night', l.plan.gw)).toBe('ok'); } });
  it('takes only plugs that fit', () => {
    const l = run(empty, steps('box ont, box poe'));
    for (const x of ['plug street wan', 'plug street s1', 'plug night ontin', 'box dsl', 'box plain']) expect(act(l, d(x)).no, x).toBeTruthy();
    expect(act(empty, d('plug night s5')).no).toBeTruthy(); expect(act(run(empty, steps('box dsl')), d('plug street dslin')).no).toMatch(/glass/); expect(act(run(l, steps('plug night s5')), d('plug day s5')).no).toMatch(/already/);
  });
  it('gives power only where there is some, and the injector does the same job', () => {
    expect(eye(run(whole, steps('plug cam s5'.replace('s5', 's4'))))).toBe('ok'); const l = run(whole, steps('plug day, plug cam s6')); expect(eye(l)).toBe('dark'); expect(eye(run(l, steps('inject cam')))).toBe('ok');
    const plain = run(whole, steps('box poe, box plain, plug up s8, plug ledger s7, plug night s5, plug day s6, plug cam s1, plug ap s3')); expect(eye(plain)).toBe('dark'); expect(page(plain, 'night').ok).toBe(true); expect(eye(run(plain, steps('inject cam')))).toBe('ok');
    expect(eye(run(whole, steps('plug up s4')))).toBe('lost'); expect(page(run(whole, steps('plug up s4')), 'day').ok).toBe(true); expect(wifi(run(whole, steps('plug up')))).toBe('lost');
  });
  it('follows the rules of addresses', () => {
    const at = (x: Partial<Conf>, l = whole) => run(l, [typed(l, x)]), go = (x: Partial<Conf>, l = whole) => page(at(x, l), 'night').ok;
    expect(go({})).toBe(true); expect(go({ mask: '255.255.0.0' })).toBe(true); expect(go({ dns: '9.9.9.9' })).toBe(true); expect(go({}, other)).toBe(true);
    for (const x of [{ ip: '10.5.0.30' }, { gw: '' }, { gw: '10.4.0.5' }, { dns: '' }, { dns: '10.4.0.1' }, { ip: '10.4.0.1' }, { ip: '10.4.0.102' }, { ip: '192.168.7.30' }]) expect(go(x), JSON.stringify(x)).toBe(false);
    for (const x of [{ ip: '10.4.0' }, { ip: '10.4.0.300' }, { mask: '255.0.255.0' }, { mask: '0.0.0.0' }, { gw: 'router' }, { dns: 'ledger' }]) expect(act(whole, typed(whole, x)).no, JSON.stringify(x)).toBeTruthy();
    expect(is(at({ ip: '10.4.0.5' }), 'night').how).toBe('double'); expect(reach(at({ gw: '10.4.0.2' }), 'night', '10.4.0.102')).toBe('ok');
    // A desk on the camera network speaks to nobody. With the cable out, Windows shows no address at all, not even one of its own.
    const cam = FAULTS.camport.make(whole); expect(is(cam, 'night').ip).toBe('169.254.18.4'); expect(reach(cam, 'night', '10.4.0.1')).toBe('failure'); expect(is(run(whole, steps('plug night')), 'night')).toMatchObject({ media: false, ip: '' });
  });
  it('gives the same first sign for the causes of one group', () => {
    for (const g of Object.values(GROUPS)) for (const f of g) { const l = FAULTS[f].make(other); expect(page(l, 'night').ok, f).toBe(false); expect(mended(l), f).toBe(false); }
    for (const f of GROUPS.nopage) expect(is(FAULTS[f].make(other), 'night').ip, f).toMatch(/^192\.168\.7\./); for (const f of GROUPS.noaddress) expect(is(FAULTS[f].make(other), 'night').ip, f).not.toMatch(/^192/);
  });
  it('lets a morning go well in more than one way, and complains about each mistake', () => {
    const good: Zone = { from: 100, to: 199, keep: false, printer: 'reserve', mx: 'mail', spf: 'ours' }, bad = (x: Partial<Zone>) => morning({ ...good, ...x }).lines.filter((y) => !y.ok).length;
    expect(bad({})).toBe(0); expect(bad({ from: 1, keep: true })).toBe(0); expect(bad({ printer: 'hand' })).toBe(0); expect(bad({ printer: 'hand', from: 1, keep: true })).toBe(0);
    for (const x of [{ to: 107 }, { to: 110 }, { from: 1 }, { printer: 'lease' }, { mx: 'old' }, { mx: 'number' }, { spf: 'none' }, { spf: 'all' }] as Partial<Zone>[]) expect(bad(x), JSON.stringify(x)).toBe(1);
    expect(morning({ ...good, printer: 'hand', from: 1 }).lines.filter((y) => !y.ok)).toHaveLength(2);
  });
  it('hides the laptop and opens the folder, whichever safe way is chosen', () => {
    const p: Laptop = { profile: 'private', share: true, wall: true, vpn: false, drive: '' };
    expect([p, { ...p, wall: false }, { ...p, profile: 'public' as const, wall: false }].map((x) => seenBy(x).hidden)).toEqual([false, false, false]); expect(seenBy({ ...p, share: false }).hidden).toBe(true); expect(seenBy({ ...p, profile: 'public' }).hidden).toBe(true);
    expect(work({ ...p, vpn: true, drive: '\\\\FILES\\Tides\\' }).ok).toBe(true); for (const x of ['', '\\\\files\\tides']) expect(work({ ...p, drive: x }).ok).toBe(false); for (const x of ['C:\\tides', '//files/tides', 'files\\tides', '\\\\files', '\\\\tides\\files']) expect(work({ ...p, vpn: true, drive: x }).ok, x).toBe(false);
  });
});

/** How a careful person finds and mends each fault, and other repairs that work as well. */
const LOOK = 'browse night, ip night, ip day, lamps, ledger', WAY: Record<Fault, { at: number; find: string; mend: Do[][] }> = {
  camport: { at: DESK, find: LOOK, mend: [steps('plug night s4'), steps('net s2')] }, cable: { at: LATER, find: LOOK, mend: [steps('swap night')] },
  service: { at: LATER, find: LOOK, mend: [steps('start')] }, clash: { at: LATER, find: LOOK, mend: [[set({})], [typed(other)]] },
  gateway: { at: LATER, find: 'browse night, ip night, ping night 192.168.7.10, ping night 203.0.113.80, browse day', mend: [[set({})], [typed(other)]] }, names: { at: LATER, find: 'browse night, ip night, ping night 203.0.113.80, name night', mend: [[set({})], [typed(other, { dns: '9.9.9.9' })]] },
  street: { at: LATER, find: 'browse night, ping night 192.168.7.254, ping night 203.0.113.80, browse day, lamps', mend: [steps('call')] }, proxy: { at: LATER, find: 'browse night, name night, ping night 203.0.113.80', mend: [[set({})]] },
};
describe('Case 005', () => {
  it('is wired step by step in the first chapter', () => {
    let m = begin(CABINET), n = 0;
    for (let s = next(m); s && n < 30; s = next(m), n++) { const [k, a, b] = s.key.split(':'); m = does(CABINET, m, steps(k === 'box' ? `box ${a}` : k === 'put' ? `plug ${a} ${b}` : k === 'out' ? `plug ${a}` : a === 'browse' ? 'browse night' : a)); }
    expect(wanted(CABINET, m)).toBe(''); expect(n).toBe(13);
    // After a wrong turn, the guide leads back.
    m = does(CABINET, begin(CABINET), steps('box dsl, box plain, plug night s1')); for (n = 0; next(m) && n < 30; n++) { const [k, a, b] = next(m)!.key.split(':'); m = does(CABINET, m, steps(k === 'box' ? `box ${a}` : k === 'put' ? `plug ${a} ${b}` : k === 'out' ? `plug ${a}` : a === 'browse' ? 'browse night' : a)); } expect(wanted(CABINET, m)).toBe('');
  });
  for (const [f, w] of Object.entries(WAY) as [Fault, (typeof WAY)[Fault]][]) it(`lets a careful player find, prove and mend: ${f}`, () => {
    const start = begin(w.at, undefined, w.at === LATER ? seedFor(f) : 1); expect(faultOf(w.at, start)!.truth).toBe(f);
    const m = does(w.at, start, steps(w.find)), g = faultOf(w.at, m)!, seenAll = notes(w.at, m).map((x) => x.i);
    expect(left(g.among, g.base, m.did, m.saw, seenAll)).toEqual([f]); expect(judge(w.at, m, f, seenAll).ok).toBe(true);
    for (const x of g.among) if (x !== f) { const v = judge(w.at, m, x, seenAll); expect(v.ok, x).toBe(false); expect(v.note).toMatch(/would not fit/); }
    expect(ruledOut(w.at, m).filter((x) => /Nothing/.test(x.how))).toEqual([]);
    for (const way of w.mend) { const done = does(w.at, m, way); expect(wanted(w.at, done), 'tested only when a page was opened').not.toBe(''); expect(wanted(w.at, does(w.at, done, steps('browse night'))), f).toBe(''); }
  });
  it('is not solved by somebody who presses anything and reports anything', () => {
    let n = 7; const roll = (k: number) => { n = (n * 16807) % 2147483647; return n % k; };
    const any: Do[] = [...steps('browse night, browse day, ip night, ip day, name night, name day, lamps, camera, wifi, ledger, start, call, ping night 192.168.7.254, ping night 203.0.113.80, net s2, net s5, plug night, plug night s4, plug night s2, plug day s1, plug up s5, swap day, swap night'), typed(other, { gw: '192.168.7.1' }), typed(other, { ip: '192.168.7.254' }), set({ proxy: 'x:1' })];
    let won = 0; const N = 400;
    for (let i = 0; i < N; i++) { const m = does(LATER, begin(LATER, undefined, i), Array.from({ length: 30 }, () => any[roll(any.length)])), g = faultOf(LATER, m)!, x = notes(LATER, m).filter(() => roll(2)).map((y) => y.i); if (!wanted(LATER, m) && judge(LATER, m, g.among[roll(4)], x).ok) won++; }
    expect(won / N).toBeLessThan(0.05);
  });
  it('needs the letter, the diaries and the test before a chapter is done', () => {
    const z = (key: keyof Zone, to: string | number): Do => ({ do: 'zone', key, to }), rules = [z('to', 199), z('printer', 'reserve'), z('mx', 'mail'), z('spf', 'ours')];
    let m = does(LEDGER, begin(LEDGER), [...rules, d('morning')]); expect(wanted(LEDGER, m)).toMatch(/letter/); m = does(LEDGER, m, [d('letter')]); expect(wanted(LEDGER, m)).toBe(''); expect(m.ev).toContain('letter'); expect(wanted(LEDGER, does(LEDGER, m, [z('to', 107)]))).not.toBe('');
    m = does(DIARIES, begin(DIARIES), steps('ask syslog, ask dhcp, ask camera, ask time')); expect(wanted(DIARIES, m)).toMatch(/clock/); expect(wanted(DIARIES, does(DIARIES, m, steps('sync')))).toBe(''); expect(Object.values(HOSTS).every((h) => h.says || h.ev)).toBe(true);
    m = does(DOORS, begin(DOORS), steps('door 23, evening')); expect(wanted(DOORS, m)).not.toBe(''); m = does(DOORS, m, steps('remote, door 22, door 445, door 3389, evening')); expect(wanted(DOORS, m)).toBe(''); expect(wanted(DOORS, does(DOORS, m, steps('door 80, evening')))).toBe(''); expect(wanted(DOORS, does(DOORS, m, steps('door 25, evening')))).not.toBe('');
    const lap = (key: keyof Laptop, to: string | boolean): Do => ({ do: 'lap', key, to }); m = does(CAFE, begin(CAFE), [d('stranger'), d('opened'), lap('profile', 'public'), lap('vpn', true), lap('drive', '\\\\files\\tides'), d('stranger')]); expect(wanted(CAFE, m)).toMatch(/drive/); expect(wanted(CAFE, does(CAFE, m, steps('work')))).toBe('');
    expect(finish(DESK, begin(DESK)).ev).toContain('thread'); expect(begin(DEED).ev).toEqual(expect.arrayContaining(['syslog', 'lease', 'clock', 'opened', 'thread']));
  });
  it('opens an old save at the same topic, although the chapters have moved', () => {
    const at = (n: number) => openReading(readReading('book-005', JSON.stringify({ ...opened(), at: n, stage: 1 }))!).r.at;
    expect([0, 1, 2, 3, 4, 5, 6].map(at)).toEqual([DOORS, DIARIES, LEDGER, CABINET, DESK, CAFE, DEED]);
  });
});
