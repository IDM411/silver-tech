import { describe, expect, it } from 'vitest';
import { books } from '../src/books';
import { cases } from '../src/cases';
import { newProfile, openProfile } from '../src/curriculum/curriculum';
import { allDrills, firstJob, newPlace, practise, settle, slip } from '../src/curriculum/practice';
import { boughs, homeOf, keepRank, light, RANKS, rankOf } from '../src/curriculum/ranks';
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
    p = practise(p, smart, false, 1 + 4 * DAY); expect(light(p, [], smart)).toBe('lit'); expect(p.solo).toEqual(['smart']); expect(p.kept).toEqual(['smart']);
    const job = d('job:1201-3.4'); expect(light(firstJob(newProfile(), '1201-3.4', 1), [], job)).toBe('bud'); const alone = firstJob(newProfile(), '1201-3.4', 1, true); expect(light(alone, [], job)).toBe('lit'); expect(firstJob(alone, '1201-3.4', 2, true)).toBe(alone);
  });
  it('counts what was done before there were ranks', () => { const p = settle({ ...newProfile(), drills: { smart: { level: 3, due: 1 }, parts: { level: 5, due: 1 }, list: { level: 2, due: 1 } } }); expect([p.solo?.length, p.kept?.length]).toEqual([2, 1]); expect(settle(p)).toBe(p); });
});
describe('ranks', () => {
  const shelf = [...cases, ...books].map((x) => x.id);
  it('count closed cases and nothing else', () => {
    expect(RANKS.at(-1)!.cases).toBe(shelf.length); RANKS.forEach((r, i) => { if (i) expect(r.cases).toBeGreaterThan(RANKS[i - 1].cases); expect(rankOf({ ...newProfile(), closed: shelf.slice(0, r.cases) }).at).toBe(i); });
    expect(rankOf(keepRank({ ...newProfile(), rank: 0, solo: allDrills.map((x) => x.id) })).name).toBe('Recruit');
  });
  it('are never taken away from somebody who earned one with skills', () => {
    const ids = allDrills.map((x) => x.id), old = keepRank({ ...newProfile(), solo: ids.slice(0, 15), kept: ids.slice(0, 5) }); expect(rankOf(old).name).toBe('Sergeant'); expect(keepRank(old)).toBe(old); expect(rankOf({ ...old, closed: shelf.slice(0, 5) }).name).toBe('Inspector');
  });
  it('and every case has a trophy', () => { expect(Object.keys(TROPHIES).sort()).toEqual([...cases, ...books].map((x) => x.id).sort()); });
});
describe('the record of what a player knows', () => {
  it('marks work done somewhere new, and only once', () => { const p = newPlace(firstJob(newProfile(), '1201-5.1', 1, true), '1201-5.1'); expect(light(p, [], d('job:1201-5.1'))).toBe('new'); expect(newPlace(p, '1201-5.1')).toBe(p); });
  it('keeps a wrong idea until its job is done right', () => {
    const s = { topic: '1201-3.4', said: 'RAID is a backup', why: 'It is not.' }; let p = slip(newProfile(), s); expect(slip(p, s)).toBe(p); p = slip(p, { ...s, topic: '1201-3.3' });
    p = practise(p, d('job:1201-3.4'), false, 1); expect(p.slips).toHaveLength(2); p = practise(p, d('job:1201-3.4'), true, 2); expect(p.slips!.map((x) => x.topic)).toEqual(['1201-3.3']);
    for (let i = 0; i < 60; i++) p = slip(p, { ...s, said: `${i}` }); expect(p.slips).toHaveLength(40); expect(openProfile(JSON.stringify(p), null).profile).toEqual(p); expect(openProfile(JSON.stringify({ ...p, slips: [3] }), null).damaged).toBeTruthy();
  });
});
