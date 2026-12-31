import { describe, expect, it } from 'vitest';
import { books } from '../src/books';
import { cases } from '../src/cases';
import { newProfile } from '../src/curriculum/curriculum';
import { allDrills, firstJob, practise, settle } from '../src/curriculum/practice';
import { boughs, homeOf, light, RANKS, rankOf } from '../src/curriculum/ranks';
import { TROPHIES } from '../src/ui/Trophies';

const DAY = 86400000, d = (id: string) => allDrills.find((x) => x.id === id)!;
describe('the skill tree', () => {
  it('has one place for every skill, and each has a case where it is met', () => {
    const on = boughs.flatMap((b) => b.leaves.map((l) => l.drill?.id)); expect([...on].sort()).toEqual(allDrills.map((x) => x.id).sort());
    const shelf = [...cases, ...books].map((x) => x.id); for (const x of allDrills) expect(shelf, x.id).toContain(homeOf(x));
  });
  it('lights a leaf only for work done without help', () => {
    let p = newProfile(); const smart = d('smart'); expect(light(p, [], smart)).toBe('dark'); expect(light(p, ['smart.health'], smart)).toBe('bud');
    p = practise(p, smart, true, 1); p = practise(p, smart, true, 1); expect(light(p, [], smart)).toBe('bud'); p = practise(p, smart, true, 1); expect(light(p, [], smart)).toBe('lit'); p = practise(p, smart, true, 1 + DAY); expect(light(p, [], smart)).toBe('star');
    // What is forgotten loses its star, but the rank that it helped to earn stays.
    p = practise(p, smart, false, 1 + 4 * DAY); expect(light(p, [], smart)).toBe('lit'); expect(rankOf(p)).toMatchObject({ solo: 1, kept: 1 });
    const job = d('job:1201-3.4'); expect(light(firstJob(newProfile(), '1201-3.4', 1), [], job)).toBe('bud'); const alone = firstJob(newProfile(), '1201-3.4', 1, true); expect(light(alone, [], job)).toBe('lit'); expect(firstJob(alone, '1201-3.4', 2, true)).toBe(alone);
  });
  it('counts what was done before there were ranks', () => { const p = settle({ ...newProfile(), drills: { smart: { level: 3, due: 1 }, parts: { level: 5, due: 1 }, list: { level: 2, due: 1 } } }); expect(rankOf(p)).toMatchObject({ solo: 2, kept: 1 }); expect(settle(p)).toBe(p); });
});
describe('ranks', () => {
  it('can all be reached, one after the other', () => {
    const ids = allDrills.map((x) => x.id);
    RANKS.forEach((r, i) => { expect(r.solo).toBeLessThanOrEqual(ids.length); expect(r.kept).toBeLessThanOrEqual(r.solo); if (i) expect(r.solo).toBeGreaterThan(RANKS[i - 1].solo); expect(rankOf({ ...newProfile(), solo: ids.slice(0, r.solo), kept: ids.slice(0, r.kept) }).at).toBe(i); });
    expect(rankOf({ ...newProfile(), solo: ids }).name).toBe('Constable');
  });
  it('and every case has a trophy', () => { expect(Object.keys(TROPHIES).sort()).toEqual([...cases, ...books].map((x) => x.id).sort()); });
});
