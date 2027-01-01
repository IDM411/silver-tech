import { describe, expect, it } from 'vitest';
import { bookOf, books, chapterOf, handbook, jobOf, jobs, opened, readReading, readStories, reply, shuffle } from '../src/books';
import { objectives, newProfile } from '../src/curriculum/curriculum';
import { due, firstJob, help, known, allDrills, practise, strength } from '../src/curriculum/practice';

const ids = objectives.map((o) => o.id).sort(), /* Cases 004, 005 and 007 have rules of their own. */ plain = books.filter((b) => !['004', '005', '007'].includes(b.number)), scenes = plain.flatMap((b) => b.scenes.map((s) => ({ ...s, where: `${b.number} ${s.id}` })));
describe('the shorter books', () => {
  it('give every A+ topic one chapter, one job and a page in the handbook', () => {
    expect(ids).toHaveLength(63);
    expect(books.flatMap((b) => b.scenes).filter((s) => !['end', 'deed'].includes(s.id)).map((s) => s.id).sort()).toEqual(ids);
    expect(jobs.map((j) => j.id).sort()).toEqual(ids); expect(handbook.map((t) => t.id).sort()).toEqual(ids);
    expect(books.map((b) => b.number)).toEqual(Array.from({ length: 14 }, (_, i) => String(i + 3).padStart(3, '0')));
    for (const b of books) { expect(b.scenes.at(-1)!.id, b.number).toBe('end'); expect(b.scenes.filter((s) => s.id === 'end')).toHaveLength(1); }
  });
  it('are complete: three clues, one right answer, a reason for each and a clue that proves it', () => {
    for (const s of scenes) {
      expect(s.story && s.ask && s.found && s.title, s.where).toBeTruthy(); expect(s.clues, s.where).toHaveLength(3); expect(s.clues[s.proof], s.where).toBeTruthy();
      expect(s.options.length, s.where).toBeGreaterThan(1); expect(s.options.filter((o) => o.ok), s.where).toHaveLength(1);
      for (const o of s.options) expect(o.text && o.note, s.where).toBeTruthy(); for (const c of s.clues) expect(c.name && c.text, s.where).toBeTruthy();
    }
  });
  it('have jobs that can be done, and that answer every choice', () => {
    for (const j of jobs) {
      expect(j.goal && j.done && j.title, j.id).toBeTruthy(); expect([j.parts, j.steps, j.tasks].filter((x) => x.length), j.id).toHaveLength(1);
      for (const p of j.parts) { expect(p.options.some((o) => o.ok) && p.options.some((o) => !o.ok), `${j.id} ${p.name}`).toBe(true); for (const o of p.options) expect(o.note, `${j.id} ${o.text}`).toBeTruthy(); }
      if (j.parts.length) expect(j.parts.length, j.id).toBeGreaterThan(2);
      for (const [i, s] of j.steps.entries()) { expect(s.then && (s.early || !s.needs.length), `${j.id} ${s.text}`).toBeTruthy(); s.needs.forEach((k) => expect(k, `${j.id} ${s.text}`).toBeLessThan(i)); }
      for (const t of j.tasks) { expect(reply(j, t, t.show).ok, t.show).toBe(true); expect(reply(j, t, 'hello').note).toMatch(/does not know/); expect(t.answer.join('')).toBeTruthy(); t.also.forEach((x) => expect(x.answer.join('')).toBeTruthy()); }
    }
  });
  it('offer real choices, and cannot be solved by the length or the place of the answer', () => {
    const lists = [...jobs.flatMap((j) => j.parts.map((x) => ({ at: `${j.id} ${x.name}`, options: x.options }))), ...scenes.map((s) => ({ at: s.where, options: s.options }))];
    for (const x of lists) { expect(x.options.length, x.at).toBeGreaterThan(2); expect(new Set(x.options.map((o) => o.text)).size, x.at).toBe(x.options.length); }
    const wins = (pick: (o: { text: string; ok: boolean }[]) => { ok: boolean }, of = lists) => of.filter((x) => pick(x.options).ok).length / of.length;
    const by = (d: number) => (o: { text: string; ok: boolean }[]) => [...o].sort((a, b) => d * (a.text.length - b.text.length))[0];
    for (const [name, pick] of [['longest', by(-1)], ['shortest', by(1)]] as const) { for (const of of [lists.slice(0, -scenes.length), lists.slice(-scenes.length)]) expect(wins(pick, of), name).toBeLessThan(0.45); for (const j of jobs.filter((x) => x.parts.length)) expect(j.parts.every((x) => pick(x.options).ok), `${j.id} ${name}`).toBe(false); }
    const proofs = [0, 1, 2].map((k) => plain.flatMap((b) => b.scenes.map((s) => shuffle([0, 1, 2], `${s.title}${b.id}`).indexOf(s.proof))).filter((x) => x === k).length / scenes.length);
    for (const k of proofs) { expect(k).toBeGreaterThan(0.2); expect(k).toBeLessThan(0.47); }
  });
  it('accept other right ways to type, and explain a real command that does not fit', () => {
    const win = jobOf('1202-1.5')!, tux = jobOf('1202-1.9')!;
    expect(reply(win, win.tasks[0], ' IPCONFIG  /all').ok).toBe(true); expect(reply(win, win.tasks[1], 'ipconfig')).toMatchObject({ ok: false }); expect(reply(win, win.tasks[1], 'ping 1.1.1.1').note).toMatch(/real command/);
    expect(reply(tux, tux.tasks[3], 'sudo grep "wall" letters.txt').ok).toBe(true); expect(reply(tux, tux.tasks[3], 'grep wall letters.txt').ok).toBe(false);
  });
  it('explain every point once per topic', () => {
    let n = 0;
    for (const t of handbook) { const names = t.groups.flatMap((g) => g.points.map((p) => p.name)); n += names.length; expect(new Set(names).size, t.id).toBe(names.length); t.groups.forEach((g) => g.points.forEach((p) => expect(p.plain, `${t.id} ${p.name}`).toBeTruthy())); }
    expect(n).toBeGreaterThan(1000);
  });
  it('do not move the answers about, and do not leave the right one first', () => {
    expect(shuffle([1, 2, 3, 4], 'a')).toEqual(shuffle([1, 2, 3, 4], 'a')); expect(shuffle([3, 1, 2], 'x').sort()).toEqual([1, 2, 3]);
    const firsts = plain.flatMap((b) => b.scenes.map((s) => shuffle(s.options, `${b.id}${s.id}`)[0].ok)).filter(Boolean).length;
    expect(firsts / scenes.length).toBeGreaterThan(0.15); expect(firsts / scenes.length).toBeLessThan(0.55);
  });
  it('keep the place, and survive a damaged save', () => {
    const id = books[0].id; expect(readReading(id, JSON.stringify({ ...opened(), at: 2, stage: 3, seen: [0, 2] }))).toEqual({ at: 2, stage: 3, seen: [0, 2], closed: false });
    for (const bad of [null, '', 'x', '{}', '{"at":99,"stage":0}', '{"at":0,"stage":9}']) expect(readReading(id, bad), String(bad)).toBeNull(); expect(readReading('nope', JSON.stringify(opened()))).toBeNull();
    expect(() => readStories('what is this')).toThrow(); expect(bookOf('book-016')!.title).toBe('The Last Lamp'); expect(chapterOf('1202-2.6')!.book.number).toBe('013');
  });
  it('bring each job back as practice a day later, never as something to recite', () => {
    const DAY = 86400000, job = allDrills.find((d) => d.id === 'job:1201-3.4')!; let p = newProfile();
    expect(known([])).toHaveLength(0); p = firstJob(p, '1201-3.4', 1000); expect(p.met).toEqual(['job:1201-3.4']); expect(known(p.met!)).toEqual([job]);
    expect(due(p, p.met!, 1000)).toHaveLength(0); expect(due(p, p.met!, 1000 + DAY)).toEqual([job]); expect(help(p, job)).toBe(2);
    const missed = practise(p, job, false, 1000 + DAY); expect(strength(missed, job.id)).toBe(1); expect(due(missed, p.met!, 1001 + DAY)).toHaveLength(0);
    p = practise(p, job, true, 1000 + DAY); expect(strength(p, job.id)).toBe(3); expect(firstJob(p, '1201-3.4', 5)).toBe(p);
  });
});
