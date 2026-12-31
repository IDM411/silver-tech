import { describe, expect, it } from 'vitest';
import { bookOf, opened, readReading } from '../src/books';
import { begin, bench, BUILD, chapters, DEED, DISCS, faultOf, findings, finish, FIRST, foundIn, judge, judgeSection, LATER, NEW, next, notes, openReading, people, POWER, report, RESCUE, ruledOut, SECOND, step, wanted, type More, type Step } from '../src/clockmaker';
import { act, arr, FAULTS, GROUPS, left, load, mended, other, pieces, replay, runs, whole, type Do, type Fault, type Pc } from '../src/sim/pc';

const run = (p: Pc, list: Do[]) => list.reduce((q, a) => { const r = act(q, a); expect(r.no, JSON.stringify(a)).toBeUndefined(); return r.pc; }, p);
const does = (at: number, m: More, list: Do[]) => list.reduce((x, a) => step(at, x, { act: 'pc', a }).m, m);
const d = (x: string): Do => { const [k, a, b] = x.split(' '); return (k === 'put' ? { do: k, part: a, slot: b } : k === 'cable' ? { do: k, cable: a } : k === 'health' ? { do: k, disc: a } : k === 'video' ? { do: k, to: a } : a ? { do: k, slot: a } : { do: k }) as Do; };
const steps = (t: string) => t.split(', ').map(d);
const seedFor = (at: number, f: Fault) => Array.from({ length: 60 }, (_, i) => i).find((seed) => faultOf(at, { seed, round: 0 })!.truth === f)!;
const OPEN = 'mains, panel, strap', GO = 'mains, power';
/** How a careful person finds and mends each fault. */
const WAY: Record<string, { at: number; find: string; mend: string }> = {
  loose: { at: FIRST, find: `power, ${OPEN}, look a2, push a2`, mend: GO },
  stickA: { at: SECOND, find: `power, ${OPEN}, push a2, take b2, mains, power, mains, take a2, put ramA b2, mains, power`, mend: 'mains, take b2, put ramB a2, mains, power' },
  stickB: { at: SECOND, find: `power, ${OPEN}, push b2, take a2, mains, power, mains, take b2, put ramB a2, mains, power`, mend: 'mains, take a2, put ramA a2, mains, power' },
  slotA2: { at: SECOND, find: `power, ${OPEN}, push a2, take b2, mains, power, mains, take a2, put ramA b2, mains, power`, mend: '' },
  slotB2: { at: SECOND, find: `power, ${OPEN}, push b2, take a2, mains, power, mains, take b2, put ramB a2, mains, power`, mend: '' },
  weak: { at: POWER, find: 'power, chart', mend: 'mains, panel, take psu, put psu750 psu, cable atx24, cable eps8, cable pcie8, mains, power, chart' },
  eps8: { at: LATER, find: 'power, mains, panel, cable eps8', mend: `${GO}, chart` }, video: { at: LATER, find: 'power, video card', mend: 'power, power, chart' },
  card: { at: LATER, find: `power, ${OPEN}, push pcie`, mend: `${GO}, chart` }, fan: { at: LATER, find: 'power, chart, mains, panel, look cooler', mend: 'cable fan, mains, power, chart' },
  paste: { at: LATER, find: 'power, chart, mains, panel, cable fan, take cooler', mend: 'paste, put cooler cooler, cable fan, mains, power, chart' }, atx24: { at: LATER, find: 'power, mains, panel, cable atx24', mend: `${GO}, chart` },
};
describe('the computer', () => {
  it('starts when it is whole, and goes together step by step from pieces', () => {
    expect(runs({ ...whole, mains: true }).good).toBe(true); expect(mended({ ...other, mains: true })).toBe(true);
    let p = pieces, n = 0;
    for (let s = next(p); s && n < 40; s = next(p), n++) { const [k, a, b] = s.key.split(':'); p = run(p, [d(k === 'do' ? a : k === 'video' ? `video ${a}` : [k, a, b].filter(Boolean).join(' '))]); }
    expect(runs(p).good).toBe(true); expect(wanted(BUILD, { ...begin(BUILD), pc: p })).toBe(''); expect(n).toBeGreaterThan(15); expect(n).toBeLessThan(24);
  });
  it('does not take a wrong part, a hand near live power, or bare hands in the first lesson', () => {
    const p = run(pieces, steps(OPEN));
    for (const x of ['put cpu1700 cpu', 'put ram4 a2', 'put sod a2', 'put gpu m2', 'put cooler cooler', 'take bay1']) expect(act(p, d(x)).no, x).toBeTruthy();
    expect(act(pieces, d('put cpu5 cpu')).no).toMatch(/panel/); expect(act({ ...pieces, panel: false }, d('put cpu5 cpu')).no).toMatch(/plug/); expect(act({ ...pieces, panel: false, mains: false }, d('put cpu5 cpu')).no).toMatch(/strap/);
    expect(act({ ...whole, panel: false }, d('take a2')).no).toMatch(/plug/); expect(act({ ...whole, panel: false, mains: false }, d('take a2'))).toMatchObject({ bare: true });
  });
  it('gives the same sign for the causes of one group at first, and lets each be told apart', () => {
    const first = (f: Fault, base: Pc) => runs({ ...FAULTS[f].make(base), on: false }).tell;
    expect(new Set(GROUPS.second.map((f) => first(f, whole))).size).toBe(1); expect(new Set(GROUPS.silent.map((f) => first(f, other))).size).toBe(1);
    for (const f of GROUPS.hot) { expect(runs(FAULTS[f].make(other)).good, f).toBe(true); expect(load(FAULTS[f].make(other)).ok, f).toBe(false); }
    expect(new Set(GROUPS.hot.map((f) => load(FAULTS[f].make(other)).tell)).size).toBe(4);
  });
  it('shows the sign of whatever stops the start first, when there are two faults', () => {
    const order: Fault[][] = [[...GROUPS.silent], ['eps8'], [...GROUPS.second], ['card'], ['video']], rank = (f: Fault) => order.findIndex((g) => g.includes(f)), list = order.flat();
    for (const f of list) for (const g of list) if (rank(f) < rank(g)) expect(runs(FAULTS[f].make(FAULTS[g].make(other))).tell, `${f} and ${g}`).toBe(runs(FAULTS[f].make(other)).tell);
  });
  it('keeps the data on two discs, and loses it when the player is careless', () => {
    const p = bench(RESCUE, { seed: 0, round: 0, spoiled: false });
    expect(arr(p)).toMatchObject({ state: 'one', from: 'hddA' });
    const slow = run(p, steps('mains, panel, strap, put hddN bay2, cable sata2, mains, power, mirror')); expect(arr(slow).state).toBe('two');
    expect(slow.life).toBeLessThan(40);
    const late = run(p, steps('power, chart, chart, power, mains, panel, strap, put hddN bay2, cable sata2, mains, power, mirror')); expect(late.dead).toContain('hddA'); expect(late.data.hddN ?? 'none').toBe('none');
    const over = run(p, steps('mains, panel, strap, put hddB bay2, cable sata2, mains, power')); expect(over.spoiled).toBe(true);
    const small = run(p, steps('mains, panel, strap, put hddS bay2, cable sata2, mains, power')); expect(act(small, d('mirror')).no).toMatch(/half as big/);
  });
});
describe('Case 007', () => {
  it('has a text for every chapter, and names the same chapters as the book', () => {
    expect(bookOf('book-007')!.scenes.map((s) => s.id)).toEqual(chapters.map((c) => c.id));
    for (const c of chapters) expect(c.story.length && c.goal && c.found && c.pro, c.id).toBeTruthy();
    const ids = findings.map((e) => e.id); for (const x of [...people.flatMap((q) => Object.keys(q.show)), ...report.flatMap((s) => [...s.fits, ...s.need.flatMap((n) => n.any)])]) expect(ids, x).toContain(x);
    for (const s of report) for (const n of s.need) expect(n.any.every((e) => s.fits.includes(e))).toBe(true);
  });
  for (const [f, w] of Object.entries(WAY)) it(`lets a careful player find, prove and mend: ${f}`, () => {
    const seed = w.at === SECOND || w.at === LATER ? seedFor(w.at, f as Fault) : 1; expect(faultOf(w.at, { seed, round: 0 })!.truth).toBe(f);
    let m = does(w.at, begin(w.at, undefined, seed), steps(w.find)); const g = faultOf(w.at, m)!, seenAll = notes(w.at, m).map((x) => x.i);
    expect(left(g.among, g.base, m.did, m.saw, seenAll)).toEqual([f]); expect(judge(w.at, m, f as Fault, seenAll).ok).toBe(true);
    for (const x of g.among) if (x !== f) { const v = judge(w.at, m, x, seenAll); expect(v.ok, x).toBe(false); expect(v.note).toMatch(/would not fit/); }
    expect(ruledOut(w.at, m).map((x) => x.how).filter((x) => /Nothing/.test(x))).toEqual([]);
    if (w.mend) m = does(w.at, m, steps(w.mend)); expect(wanted(w.at, m), f).toBe('');
  });
  it('cannot be passed by pressing the button and guessing', () => {
    for (const at of [SECOND, LATER]) for (let seed = 0; seed < 12; seed++) {
      let m = does(at, begin(at, undefined, seed), steps('power')); const g = faultOf(at, m)!;
      expect(judge(at, m, g.truth, []).ok).toBe(false); if (g.truth !== 'video' && !['fan', 'paste', 'card', 'eps8'].includes(g.truth)) expect(judge(at, m, g.truth, notes(at, m).map((x) => x.i)).ok, g.truth).toBe(false); expect(wanted(at, m)).not.toBe('');
      m = step(at, m, { act: 'again' }).m; if (at === LATER) expect(faultOf(at, m)!.truth).not.toBe(g.truth);
    }
  });
  it('is not solved by somebody who presses anything and reports anything', () => {
    let n = 7; const roll = (k: number) => { n = (n * 16807) % 2147483647; return n % k; };
    const any = steps('power, power, chart, mains, panel, strap, psu, socket, paste, video card, video board, cable eps8, cable fan, cable atx24, cable pcie8, push a2, push b2, push pcie, look a2, look pcie, look cooler, take a2, take b2, take pcie, take cooler, put ramA a2, put ramB b2, put gpu pcie, put cooler cooler');
    let won = 0; const N = 400;
    for (let i = 0; i < N; i++) { const m = does(LATER, begin(LATER, undefined, i), Array.from({ length: 40 }, () => any[roll(any.length)])), g = faultOf(LATER, m)!, x = notes(LATER, m).filter(() => roll(2)).map((y) => y.i); if (!wanted(LATER, m) && judge(LATER, m, g.among[roll(4)], x).ok) won++; }
    expect(won / N).toBeLessThan(0.05);
  });
  it('accepts another repair that works', () => {
    const m = does(POWER, begin(POWER), steps('power, chart, mains, panel, strap, cable pcie8, take pcie, video board, mains, power, chart')); expect(wanted(POWER, m)).toBe('');
    const n = does(SECOND, begin(SECOND, undefined, seedFor(SECOND, 'slotA2')), steps(`power, ${OPEN}, take a2, take b2, put ramA a1, put ramB b1, ${GO}`)); expect(wanted(SECOND, n)).toBe('');
  });
  it('lets the discs speak, and keeps the evidence only for those who look before they plug', () => {
    let m = begin(DISCS); const one = (s: Step) => { const r = step(DISCS, m, s); m = r.m; return r; };
    expect(one({ act: 'log' }).bad).toBe(true); for (const a of steps('power')) one({ act: 'pc', a }); one({ act: 'log' }); for (const a of steps('health hddA, health hddB, mains, panel, look bay2')) one({ act: 'pc', a });
    expect(wanted(DISCS, m)).toBe(''); one({ act: 'read' }); expect(m.ev).toEqual(['log', 'healthA', 'healthB', 'tie', 'lastline']); expect(m.spoiled).toBe(false);
    m = begin(DISCS); for (const a of steps('mains, panel, strap, cable sata2, mains, power')) one({ act: 'pc', a }); expect(m.spoiled).toBe(true); expect(step(DISCS, m, { act: 'read' }).bad).toBe(true); expect(foundIn(DISCS, m)).toMatch(/written over/);
  });
  it('saves the counting in the right order, and offers a way on after a loss', () => {
    const good = does(RESCUE, begin(RESCUE), steps('power, copy, mains, panel, strap, put hddN bay2, cable sata2, mains, power, mirror, mains, cable sata1, take bay1, put hddM bay1, cable sata1, mains, power, mirror'));
    expect(wanted(RESCUE, good)).toBe(''); expect(good.saved).toBe('all');
    const lost = does(RESCUE, begin(RESCUE), steps('power, chart, chart, chart, chart, chart, chart, chart, chart, chart, chart, chart, chart, chart, chart, chart')); expect(lost.pc.dead).toContain('hddA');
    const after = does(RESCUE, lost, steps('mains, panel, strap, cable sata1, take bay1, put hddB bay1, cable sata1, put hddN bay2, cable sata2, mains, power, copy, mirror, mains, cable sata1, take bay1, put hddM bay1, cable sata1, mains, power, mirror'));
    expect(wanted(RESCUE, after)).toBe(''); expect(foundIn(RESCUE, after)).toMatch(/12 March/);
  });
  it('accepts only a report that the evidence carries', () => {
    const [disc, wall, far] = report, ok = (s: typeof disc) => s.options.findIndex((o) => o.ok);
    expect(judgeSection(disc, ok(disc), ['healthB', 'log']).ok).toBe(true); expect(judgeSection(disc, ok(disc), ['log']).note).toMatch(/worn out/); expect(judgeSection(disc, ok(disc), ['healthB', 'log', 'chart']).note).toMatch(/does not show/);
    expect(judgeSection(wall, ok(wall), ['chart', 'building']).ok).toBe(true); expect(judgeSection(far, ok(far), ['death']).ok).toBe(true); expect(judgeSection(far, (ok(far) + 1) % 4, ['death']).ok).toBe(false);
    for (const s of report) { const n = s.options.map((o) => o.text.length); expect(n.indexOf(Math.max(...n)) === ok(s) && n.indexOf(Math.min(...n)) === ok(s)).toBe(false); }
  });
  it('counts a chapter as done alone only without hints, and never the guided ones', () => {
    const m = begin(SECOND); expect(finish(SECOND, m).marks[SECOND].alone).toBe(true); expect(finish(SECOND, step(SECOND, m, { act: 'hint' }).m).marks[SECOND].alone).toBe(false); expect(finish(SECOND, { ...m, sent: 1 }).marks[SECOND].alone).toBe(false); expect(finish(BUILD, begin(BUILD)).marks[BUILD].alone).toBe(false);
  });
  it('opens old saves and survives damaged ones', () => {
    const id = 'book-007', old = (x: object) => openReading(readReading(id, JSON.stringify({ ...opened(), ...x }))!);
    expect(old({ at: 3, stage: 2, seen: [0] })).toMatchObject({ rebuilt: true, r: { at: 3, stage: 0, closed: false } }); expect(old({ at: 7, stage: 4, closed: true })).toMatchObject({ rebuilt: true, r: { at: 0, closed: true } }); expect(old({}).rebuilt).toBe(false);
    const m = does(SECOND, begin(SECOND), steps('power')), kept = readReading(id, JSON.stringify({ ...opened(), at: SECOND, stage: 1, more: m }))!; expect(openReading(kept)).toMatchObject({ rebuilt: false, m });
    for (const bad of [{ v: 9 }, { ...m, pc: null }, { ...m, pc: { ...m.pc, in: { cpu: 'nope' } } }, { ...m, did: [] }, { ...m, seed: 'x' }]) expect(openReading({ ...opened(), at: 2, more: bad }).m.pc).toBeTruthy();
    expect(NEW.every((f) => faultOf(FIRST, m)!.truth !== f)).toBe(true); expect(replay(whole, [])).toEqual([]); expect(chapters[DEED].id).toBe('deed');
  });
});
