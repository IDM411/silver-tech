import { describe, expect, it } from 'vitest';
import { bookOf, opened, readReading } from '../src/books';
import { objectives } from '../src/curriculum/curriculum';
import * as clockmaker from '../src/clockmaker';
import * as lighthouse from '../src/lighthouse';
import * as switchboard from '../src/switchboard';
import { FAULTS as computer } from '../src/sim/pc';
import { FAULTS as network } from '../src/sim/lan';
import { FAULTS as radio } from '../src/sim/wifi';

/** The rules in docs/standards.md that a test can check. A new long case is added here, and has to pass them all. */
const CASES = [{ name: 'Case 004', c: lighthouse, faults: radio }, { name: 'Case 005', c: switchboard, faults: network }, { name: 'Case 007', c: clockmaker, faults: computer }] as unknown as { name: string; c: typeof clockmaker; faults: typeof computer }[];
const HELP = ['full', 'some', 'asked', 'none'];

for (const { name, c, faults } of CASES) describe(`${name} keeps the standards`, () => {
  const { chapters, findings, people, report, begin, faultOf } = c, DEED = chapters.length - 2, LATER = chapters.length - 1, ids = findings.map((e) => e.id);
  it('names the same chapters as its book, and each has a story, a task, a result and what a professional knows', () => {
    expect(bookOf(c.ID)!.scenes.map((s) => s.id)).toEqual(chapters.map((x) => x.id)); expect(chapters[DEED].id).toBe('deed'); expect(chapters[LATER].id).toBe('end');
    for (const x of chapters) { expect(x.story.length && x.goal && x.found && x.pro, x.id).toBeTruthy(); if (x.id !== 'deed' && x.id !== 'end') expect(objectives.map((o) => o.id)).toContain(x.id); }
  });
  it('helps less and less, and not at all at the end', () => {
    const h = chapters.map((x) => HELP.indexOf(x.help)); expect(h).toEqual([...h].sort()); expect(h[0]).toBe(0); expect(h.slice(DEED)).toEqual([3, 3]);
    for (const x of chapters) { if (x.help === 'some') expect(x.method!.length, x.id).toBeGreaterThan(3); if (x.help === 'some' || x.help === 'asked') expect(x.hints!.length, x.id).toBeGreaterThan(2); if (x.help === 'none') expect(x.hints ?? x.method, x.id).toBeUndefined(); }
  });
  it('gives a reason for every answer, and none away by its length', () => {
    for (const q of [...chapters.flatMap((x) => x.asks ?? []), ...report]) {
      expect(q.options.length, q.ask).toBeGreaterThanOrEqual(4); expect(q.options.filter((o) => o.ok), q.ask).toHaveLength(1); for (const o of q.options) if (!o.ok) expect(o.note, o.text).toBeTruthy();
    }
    const n = report.map((s) => ({ all: s.options.map((o) => o.text.length), ok: s.options.find((o) => o.ok)!.text.length })); expect(n.every((x) => x.ok === Math.max(...x.all))).toBe(false); expect(n.every((x) => x.ok === Math.min(...x.all))).toBe(false);
  });
  it('has a report whose evidence exists, can be found, and is needed', () => {
    for (const x of [...people.flatMap((q) => [...Object.keys(q.show), ...(q.turns ?? [])]), ...report.flatMap((s) => [...s.fits, ...s.need.flatMap((n) => n.any)])]) expect(ids, x).toContain(x);
    for (const p of people) for (const t of p.turns ?? []) expect(p.show[t], `${p.id} ${t}`).toBeTruthy(); expect(people.some((p) => p.turns?.length)).toBe(true); expect(people.length).toBeGreaterThanOrEqual(3);
    for (const s of report) { const ok = s.options.findIndex((o) => o.ok); expect(c.judgeSection(s, ok, []).ok).toBe(false); expect(c.judgeSection(s, ok, ids).ok, `${s.id} with everything ticked`).toBe(false); expect(c.judgeSection(s, ok, s.need.map((n) => n.any[0])).ok).toBe(true); for (const n of s.need) expect(n.any.every((e) => s.fits.includes(e))).toBe(true); }
    expect(findings.some((e) => !report.some((s) => s.fits.includes(e.id))), 'some evidence leads nowhere').toBe(true);
  });
  it('offers at least four causes for one sign, and ends with faults that were not seen before', () => {
    const at = chapters.map((_, i) => i).filter((i) => faultOf(i, { seed: 0, round: 0 })), last = new Set<string>(), before = new Set<string>(); expect(at).toContain(LATER); expect(at.length).toBeGreaterThan(1);
    for (const i of at) for (let seed = 0; seed < 40; seed++) { const f = faultOf(i, { seed, round: 0 })!; expect(f.among.length).toBeGreaterThanOrEqual(4); expect(f.among).toContain(f.truth); expect(faults[f.truth].was).toBeTruthy(); (i === LATER ? last : before).add(f.truth); }
    expect(last.size).toBeGreaterThanOrEqual(6); expect([...last].filter((f) => before.has(f))).toEqual([]);
    for (const i of at) { const m = begin(i, undefined, 3), f = faultOf(i, m)!; expect(c.judge(i, m, f.truth, []).ok).toBe(false); expect(c.wanted(i, m)).not.toBe(''); }
  });
  it('keeps every chapter in a save, and opens older and damaged ones', () => {
    for (const at of chapters.keys()) { const m = begin(at, undefined, 5), r = readReading(c.ID, JSON.stringify({ ...opened(), at, stage: 1, more: m }))!; expect(c.openReading(r)).toEqual({ r, m, rebuilt: false }); }
    const old = (x: object) => c.openReading(readReading(c.ID, JSON.stringify({ ...opened(), ...x }))!);
    expect(old({}).rebuilt).toBe(false); expect(old({ at: 2, stage: 1 })).toMatchObject({ rebuilt: true, r: { stage: 0, closed: false } }); expect(old({ at: 6, stage: 4, closed: true })).toMatchObject({ rebuilt: true, r: { at: 0, closed: true } });
    const m = begin(1); for (const bad of [{ v: 9 }, { ...m, pc: null }, { ...m, pc: {} }, { ...m, did: [{}] }, { ...m, seed: 'x' }, { ...m, marks: null }]) expect(c.openReading({ ...opened(), at: 1, more: bad }).m).toMatchObject({ v: 1, did: [] });
  });
});
