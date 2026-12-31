/** Practice jobs and when to repeat them. Help is taken away as a skill gets stronger, and then the gaps grow. */
import drillData from '../../content/curriculum/drills.yaml';
import pairData from '../../content/curriculum/pairs.yaml';
import { jobs } from '../books';
import { lessons, type Profile, type Slip } from './curriculum';

export interface Drill {
  id: string; skill: string; lesson: string; unlock: string[]; job: string;
  /** A command to type. */
  show?: string; gap?: string; accept?: string[]; traps?: { match: string; note: string }[]; parts?: [string, string][]; hint?: string; prompt?: string;
  /** Capitals do not matter, as in Windows. */
  any?: boolean;
  /** Or a choice to make. */
  options?: { text: string; ok?: boolean; note: string }[];
  /** Or a job at the workbench, named by its exam objective. */
  bench?: string;
}
export interface Pair { id: string; title: string; a: { name: string; is: string }; b: { name: string; is: string }; tip: string }
export const drills = drillData as Drill[];
export const pairs = pairData as Pair[];
/** Every workbench job comes back as practice once its chapter has been read. */
const benches: Drill[] = jobs.map((j) => ({ id: `job:${j.id}`, skill: j.title, lesson: '', unlock: [`job:${j.id}`], job: j.goal, bench: j.id }));
export const allDrills = [...drills, ...benches];

const DAY = 86400000;
/** Days to wait after reaching each strength. Up to 2 the next go comes in the same sitting. */
const WAIT = [0, 0, 0, 1, 3, 7, 21];
export const TOP = WAIT.length - 1;
export const STRENGTH = ['Not practised yet', 'Done with the answer in view', 'Done with part of it hidden', 'Done from memory', 'Still remembered a day later', 'Still remembered days later', 'Yours to keep'];

/** The first go at the workbench has no answer in view, so it is told in other words. */
export const level = (d: Drill, n: number) => (d.bench && n === 1 ? 'Done once at the workbench' : STRENGTH[n]);

export const known = (obs: string[]) => allDrills.filter((d) => d.unlock.some((o) => obs.includes(o)));
/** Keeps what one case taught when another is opened. */
export function remember(p: Profile, obs: string[], closed?: string): Profile {
  const keys = new Set([...allDrills, ...lessons].flatMap((x) => x.unlock)), met = p.met ?? [];
  const fresh = obs.filter((o) => keys.has(o) && !met.includes(o));
  const done = closed && !p.closed?.includes(closed) ? [...(p.closed ?? []), closed] : p.closed;
  return fresh.length || done !== p.closed ? { ...p, met: [...met, ...fresh], closed: done } : p;
}
export const strength = (p: Profile, id: string) => p.drills?.[id]?.level ?? 0;
/** How much help to give: 0 shows the line, 1 leaves gaps, 2 shows nothing. A choice never shows its answer. */
export const help = (p: Profile, d: Drill) => (d.options || d.bench ? 2 : Math.min(2, strength(p, d.id)));
export const due = (p: Profile, obs: string[], now: number) => known(obs).filter((d) => (p.drills?.[d.id]?.due ?? 0) <= now);

/** Four skills at a time, the ones already begun first. */
export const round = (p: Profile, obs: string[], now: number) =>
  due(p, obs, now).map((d, i) => ({ d, i, k: strength(p, d.id) ? 0 : 1 })).sort((a, b) => a.k - b.k || a.i - b.i).slice(0, 4).map((x) => x.d);

/** Notes what the record shows was done without help. It also reads records from before this was noted. */
export function settle(p: Profile): Profile {
  const add = (was: string[] = [], least: number) => { const more = allDrills.filter((d) => strength(p, d.id) >= least && !was.includes(d.id)).map((d) => d.id); return more.length ? [...was, ...more] : was; };
  const solo = add(p.solo, 3), kept = add(p.kept, 4);
  return solo.length === (p.solo?.length ?? 0) && kept.length === (p.kept?.length ?? 0) ? p : { ...p, solo, kept };
}
export function practise(p: Profile, d: Drill, ok: boolean, now: number): Profile {
  const was = strength(p, d.id);
  // A job that works at the first try shows that its wrong ideas are gone.
  if (d.bench && ok && p.slips?.length) p = { ...p, slips: p.slips.filter((s) => s.topic !== d.bench) };
  // A job done with a mistake or two was still done. It waits a day, not a minute.
  if (d.bench && !ok) return { ...p, drills: { ...p.drills, [d.id]: { level: 1, due: now + DAY } } };
  const level = ok ? Math.min(TOP, Math.max(was + 1, d.options || d.bench ? 3 : 0)) : Math.max(0, Math.min(was, 2) - 1);
  return settle({ ...p, drills: { ...p.drills, [d.id]: { level, due: now + WAIT[level] * DAY } } });
}
/** The first go at a workbench job, inside its book. It comes back as practice a day later. `alone` means that it worked at the first try. */
export function firstJob(p: Profile, objective: string, now: number, alone = false): Profile {
  const id = `job:${objective}`, q = remember(p, [id]);
  const r = alone && !q.solo?.includes(id) ? { ...q, solo: [...(q.solo ?? []), id] } : q;
  return r.drills?.[id] ? r : { ...r, drills: { ...r.drills, [id]: { level: 1, due: now + DAY } } };
}
/** Notes that a job was done without help in a place that was not seen before. */
export function newPlace(p: Profile, objective: string): Profile { const id = `job:${objective}`; return p.elsewhere?.includes(id) ? p : { ...p, elsewhere: [...(p.elsewhere ?? []), id] }; }
/** Remembers a wrong idea, so that it can be looked at again. The newest 40 are kept. */
export const slip = (p: Profile, s: Slip): Profile => (p.slips?.some((x) => x.topic === s.topic && x.said === s.said) ? p : { ...p, slips: [...(p.slips ?? []), s].slice(-40) });
export function mark(d: Drill, line: string): { ok: boolean; note?: string } {
  const flags = d.any ? 'i' : '';
  const l = line.trim().replace(/\s+/g, ' ');
  if (d.accept!.every((a) => new RegExp(a, flags).test(l))) return { ok: true };
  return { ok: false, note: d.traps?.find((t) => new RegExp(t.match, flags).test(l))?.note };
}
