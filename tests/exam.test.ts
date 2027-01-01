import { describe, expect, it } from 'vitest';
import { jobOf } from '../src/books';
import { loadProfile, newProfile, objectives, type Profile } from '../src/curriculum/curriculum';
import { answer, EXAMS, labDone, LABS, paper, partOf, QUESTIONS, ready, situations, six, state } from '../src/curriculum/exam';

const HOUR = 3600000, DAY = 24 * HOUR, T = Date.UTC(2027, 0, 1), of = (t: string) => situations.filter((s) => s.topic === t);
/** Everything right and sure, on two days. */
const master = (topics: string[]) => topics.reduce<Profile>((p, t) => answer(answer(p, of(t)[0], true, true, T), of(t)[1], true, true, T + DAY), newProfile());

describe('the situations', () => {
  it('cover every objective at least twice, and fault finding three times', () => {
    for (const o of objectives) expect(of(o.id).length, o.id).toBeGreaterThanOrEqual(/^1201-5|^1202-3/.test(o.id) ? 3 : 2);
    expect(situations.every((s) => objectives.some((o) => o.id === s.topic))).toBe(true); expect(new Set(situations.map((s) => s.ask)).size).toBe(situations.length);
  });
  it('give a reason for every answer, and never ask for a definition', () => {
    for (const s of situations) {
      expect(s.options.length, s.ask).toBe(4); expect(new Set(s.options.map((o) => o.text)).size, s.ask).toBe(4); for (const o of s.options) expect(o.note, `${s.ask} ${o.text}`).toBeTruthy();
      expect([1, 2], s.ask).toContain(s.need); expect(/stand for|what is an? |define|which (two|three) /i.test(s.ask) && s.need === 1, s.ask).toBe(false); if (s.need === 2) expect(/two|which\?$/i.test(s.ask), s.ask).toBe(true);
    }
  });
  it('cannot be passed by looking at the length of the answers', () => {
    const one = situations.filter((s) => s.need === 1), hit = (sign: number) => one.filter((s) => [...s.options].sort((a, b) => sign * (b.text.length - a.text.length))[0].ok).length / one.length;
    expect(hit(1)).toBeLessThan(0.36); expect(hit(-1)).toBeLessThan(0.36);
  });
});
describe('what counts as known', () => {
  const t = '1201-2.4', [a, b] = of(t), p = newProfile();
  it('takes two different situations, right and sure, with a night between them', () => {
    expect(state(p, t)).toBe('new'); const once = answer(p, a, true, true, T); expect(state(once, t)).toBe('once');
    expect(state(answer(once, b, true, true, T + HOUR), t)).toBe('once'); expect(state(answer(once, a, true, true, T + DAY), t)).toBe('once'); expect(state(answer(once, b, true, true, T + DAY), t)).toBe('known');
  });
  it('does not count guesses, and a mistake begins it again', () => {
    expect(state(answer(p, a, true, false, T), t)).toBe('again'); const known = answer(answer(p, a, true, true, T), b, true, true, T + DAY), lost = answer(known, a, false, true, T + 20 * DAY);
    expect(state(lost, t)).toBe('again'); expect(state(answer(lost, b, true, true, T + 21 * DAY), t)).toBe('once');
  });
  it('asks what went wrong first, with another situation, and leaves the rest alone until it is due', () => {
    const e = EXAMS[0], wrong = answer(p, a, false, true, T), list = six(wrong, e, T + HOUR); expect(list[0]).toBe(b); expect(list).toHaveLength(6); expect(new Set(list.map((s) => s.topic)).size).toBe(6);
    const mine = objectives.filter((o) => o.exam === e.id).map((o) => o.id); expect(six(master(mine), e, T + 2 * DAY)).toEqual([]); expect(six(master(mine), e, T + 16 * DAY)).toHaveLength(6);
    expect(six({ ...p, met: ['job:1201-4.2'] }, e, T)[0].topic).toBe('1201-4.2');
  });
});
describe('a rehearsal and the verdict', () => {
  it('has the shares of the real test, and nothing twice', () => {
    for (const e of EXAMS) { expect(e.parts.reduce((n, x) => n + x.weight, 0)).toBe(100); for (let k = 0; k < 40; k++) {
      const { labs, asks } = paper(newProfile(), e, `k${k}`), all = [...labs, ...asks.map((s) => s.topic)]; expect(labs).toHaveLength(LABS); expect(asks).toHaveLength(QUESTIONS); expect(new Set(asks).size).toBe(QUESTIONS); for (const t of labs) expect(jobOf(t), t).toBeTruthy();
      e.parts.forEach((x, i) => expect(Math.abs(all.filter((t) => partOf(t) === i).length - (x.weight * 30) / 100)).toBeLessThan(1)); expect(all.every((t) => t.startsWith(e.id.slice(4)))).toBe(true);
    } }
  });
  it('says ready only when every part is firm and two rehearsals went well', () => {
    const e = EXAMS[1], mine = objectives.filter((o) => o.exam === e.id).map((o) => o.id), trial = (right: number) => ({ exam: e.id, at: T, right, of: 30, minutes: 20 });
    expect(ready(newProfile(), e)).toMatchObject({ share: 0, good: false, firm: false }); const all = master(mine); expect(ready(all, e)).toMatchObject({ share: 100, good: false, firm: true });
    expect(ready({ ...all, trials: [trial(27)] }, e).good).toBe(false); expect(ready({ ...all, trials: [trial(27), trial(25)] }, e).good).toBe(false); expect(ready({ ...all, trials: [trial(10), trial(26), trial(27)] }, e).good).toBe(true);
    expect(ready(master(mine.filter((t) => partOf(t) !== 1)), e)).toMatchObject({ firm: false, share: 72, weakest: { name: 'Security' } });
  });
  it('is kept in the profile, apart from skills and ranks, and older and broken records open', () => {
    const p = labDone({ ...master(['1201-1.1']), trials: [{ exam: '220-1201', at: T, right: 9, of: 30, minutes: 12 }] }, 'book-007', true); expect(loadProfile(JSON.stringify(p))).toEqual(p); expect(p.solo ?? p.drills ?? p.closed).toBeUndefined();
    expect(loadProfile('{"v":1,"proofs":{},"read":[]}')).toEqual(newProfile()); expect(loadProfile(JSON.stringify({ ...p, answers: { x: 5 } }))).toEqual(newProfile()); expect(loadProfile(JSON.stringify({ ...p, trials: [{}] }))).toEqual(newProfile());
  });
});
