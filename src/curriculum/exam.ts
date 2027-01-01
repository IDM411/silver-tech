/** The test room: situations as the real tests ask them, how sure the player was, and what that says about being ready. It knows nothing about cases or ranks. */
import one from '../../content/exam/core1.txt?raw';
import two from '../../content/exam/core2.txt?raw';
import { shuffle, type Choice } from '../booktext';
import { objectives, type Profile } from './curriculum';

export interface Situation { topic: string; /** Its place among those of the topic. */ n: number; ask: string; options: Choice[]; /** How many answers are right. */ need: number }
export function readSituations(...files: string[]): Situation[] {
  const out: Situation[] = [];
  let topic = '';
  for (const l of files.join('\n').split('\n').map((x) => x.trim()).filter((x) => x && !/^#( |$)/.test(x))) {
    const s = out[out.length - 1];
    if (l.startsWith('## ')) topic = l.slice(3);
    else if (l.startsWith('? ')) out.push({ topic, n: out.filter((x) => x.topic === topic).length, ask: l.slice(2), options: [], need: 0 });
    else if (/^[+-] /.test(l)) { const [text, note] = l.slice(2).split(' | '), ok = l[0] === '+'; s.options.push({ text, note, ok }); if (ok) s.need++; }
    else throw new Error(`Unreadable line in a situation: ${l}`);
  }
  return out;
}
export const situations = readSituations(one, two);

/** From the official objectives, version 4.0: at most 90 questions in 90 minutes, the mark to pass on a scale from 100 to 900, and how much each part counts. */
export const EXAMS = [
  { id: '220-1201', name: 'Core 1', pass: 675, parts: [{ name: 'Mobile devices', weight: 13 }, { name: 'Networking', weight: 23 }, { name: 'Hardware', weight: 25 }, { name: 'Virtual machines and the cloud', weight: 11 }, { name: 'Finding faults in hardware and networks', weight: 28 }] },
  { id: '220-1202', name: 'Core 2', pass: 700, parts: [{ name: 'Operating systems', weight: 28 }, { name: 'Security', weight: 28 }, { name: 'Finding faults in software', weight: 23 }, { name: 'Working procedures', weight: 21 }] },
];
export type Exam = (typeof EXAMS)[number];
export const partOf = (topic: string) => Number(topic.split('-')[1].split('.')[0]) - 1;
const topicsOf = (e: Exam, part?: number) => objectives.filter((o) => o.exam === e.id && (part === undefined || partOf(o.id) === part)).map((o) => o.id);

const HOUR = 3600000, DAY = 24 * HOUR;
/** A topic is known after two different situations, right and sure, with a night between them. */
const NIGHT = 16 * HOUR, WAIT = { again: 0, once: NIGHT, new: 0, known: 14 * DAY };
export type State = keyof typeof WAIT;
export function state(p: Profile, topic: string): State {
  const all = p.answers?.[topic] ?? [], last = all[all.length - 1];
  if (!last) return 'new';
  if (!last.ok || !last.sure) return 'again';
  const run = all.slice(all.findLastIndex((a) => !a.ok || !a.sure) + 1);
  return run.some((a) => run.some((b) => b.n !== a.n && b.at - a.at >= NIGHT)) ? 'known' : 'once';
}
/** The newest eight answers of each topic are kept. */
export const answer = (p: Profile, s: Situation, ok: boolean, sure: boolean, at: number): Profile => ({ ...p, answers: { ...p.answers, [s.topic]: [...(p.answers?.[s.topic] ?? []), { n: s.n, ok, sure, at }].slice(-8) } });

/** The situation of a topic that was asked longest ago. */
function pick(p: Profile, topic: string, not: Situation[] = []): Situation | undefined {
  const seen = (s: Situation) => p.answers?.[topic]?.findLast((a) => a.n === s.n)?.at ?? 0;
  return situations.filter((s) => s.topic === topic && !not.includes(s)).sort((a, b) => seen(a) - seen(b))[0];
}
/** Six situations: first what went wrong, then what should be checked again, then what is new, beginning with what a case has taught. */
export function six(p: Profile, e: Exam, now: number): Situation[] {
  const last = (t: string) => p.answers?.[t]?.at(-1)?.at ?? 0, order = (t: string) => { const s = state(p, t); return s === 'again' ? 0 : s === 'once' ? 1 : s === 'known' ? 3 : p.met?.includes(`job:${t}`) ? 2 : 4; };
  return shuffle(topicsOf(e), String(Math.floor(now / DAY))).filter((t) => now - last(t) >= WAIT[state(p, t)]).sort((a, b) => order(a) - order(b) || last(a) - last(b)).slice(0, 6).map((t) => pick(p, t)!);
}

/** Labs and questions in a rehearsal, and its minutes. The pace is that of the real test. */
export const LABS = 3, QUESTIONS = 27, MINUTES = 30;
/** A rehearsal: each part has the share that it has in the real test. The labs come first, as they often do there. */
export function paper(p: Profile, e: Exam, key: string): { labs: string[]; asks: Situation[] } {
  const total = LABS + QUESTIONS, want = e.parts.map((x) => (x.weight * total) / 100), many = want.map(Math.floor);
  want.map((w, i) => ({ i, rest: w - many[i] })).sort((a, b) => b.rest - a.rest).slice(0, total - many.reduce((a, b) => a + b)).forEach((x) => many[x.i]++);
  const labs = shuffle(e.parts.map((_, i) => i), key).slice(0, LABS).map((i) => shuffle(topicsOf(e, i), key)[0]), asks: Situation[] = [];
  many.forEach((n, i) => {
    const topics = shuffle(topicsOf(e, i), `${key}${i}`);
    for (let k = 0, left = n - labs.filter((t) => partOf(t) === i).length; left > 0; k++) { const s = pick(p, topics[k % topics.length], asks); if (s) { asks.push(s); left--; } }
  });
  return { labs, asks: shuffle(asks, `${key}asks`) };
}

/** How far each part has come. `share` weighs the parts as the real test does. */
export function ready(p: Profile, e: Exam) {
  const parts = e.parts.map((x, i) => { const s = topicsOf(e, i).map((t) => state(p, t)), count = (k: State) => s.filter((y) => y === k).length; return { ...x, of: s.length, known: count('known'), once: count('once'), again: count('again'), new: count('new') }; });
  const share = Math.floor(parts.reduce((n, x) => n + (x.weight * x.known) / x.of, 0) + 1e-9), trials = (p.trials ?? []).filter((t) => t.exam === e.id);
  // Our own bar, set high on purpose: CompTIA does not publish how answers turn into its marks.
  const good = trials.length > 1 && trials.slice(-2).every((t) => t.right / t.of >= 0.85), firm = parts.every((x) => x.known / x.of >= 0.8);
  return { parts, share, trials, good, firm, weakest: [...parts].sort((a, b) => b.weight * (1 - b.known / b.of) - a.weight * (1 - a.known / a.of))[0] };
}
/** Counts a lab. `alone` means that the first report was right. */
export const labDone = (p: Profile, id: string, alone: boolean): Profile => { const x = p.labs?.[id] ?? { done: 0, alone: 0 }; return { ...p, labs: { ...p.labs, [id]: { done: x.done + 1, alone: x.alone + (alone ? 1 : 0) } } }; };
