/** The shorter casebooks, their hands-on jobs and the handbook. */
import cards1 from '../content/books/cards-core1.txt?raw';
import cards2 from '../content/books/cards-core2.txt?raw';
import jobs1 from '../content/books/jobs-1.txt?raw';
import jobs2 from '../content/books/jobs-2.txt?raw';
import stories1 from '../content/books/stories-1.txt?raw';
import stories2 from '../content/books/stories-2.txt?raw';
import { readCards, readJobs, readStories, type Job, type Task } from './booktext';

export * from './booktext';
export const books = readStories(stories1, stories2);
export const jobs = readJobs(jobs1, jobs2);
export const handbook = readCards(cards1, cards2);
export const bookOf = (id: string) => books.find((b) => b.id === id);
export const jobOf = (objective: string) => jobs.find((j) => j.id === objective);
export const topicOf = (objective: string) => handbook.find((t) => t.id === objective);
/** The book in which a topic has its chapter. */
export const chapterOf = (objective: string) => { const b = books.find((x) => x.scenes.some((s) => s.id === objective)); return b && { book: b, scene: b.scenes.find((s) => s.id === objective)! }; };

/** Where the reader is in a book. A chapter goes: look around, workbench, question, proof, found. */
export interface Reading { at: number; stage: number; seen: number[]; closed: boolean; /** What a case with rules of its own keeps here. */ more?: unknown }
export const opened = (): Reading => ({ at: 0, stage: 0, seen: [], closed: false });
export function readReading(id: string, text: string | null): Reading | null {
  try {
    const b = bookOf(id), r = JSON.parse(text ?? '');
    if (!b || !Number.isInteger(r.at) || !b.scenes[r.at] || !(r.stage >= 0 && r.stage <= 4)) return null;
    return { at: r.at, stage: r.stage, seen: Array.isArray(r.seen) ? r.seen.filter((n: unknown) => Number.isInteger(n)) : [], closed: !!r.closed, ...(r.more && typeof r.more === 'object' ? { more: r.more } : {}) };
  } catch { return null; }
}

/** The same shuffle each time for the same key, so that a page does not move about while it is being read. */
export function shuffle<T>(list: T[], key: string): T[] {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
/** What the computer says to a typed line. */
export function reply(job: Job, task: Task, typed: string): { ok: boolean; note: string; answer: string[] } {
  const line = typed.trim().replace(/\s+/g, ' ');
  const hit = [task, ...task.also].find((t) => new RegExp(`^(${t.accept})$`, 'i').test(line));
  if (hit) return { ok: true, note: '', answer: hit.answer };
  const word = line.split(' ')[0].toLowerCase(), like = job.note.filter((n) => n.line.split(' ')[0].toLowerCase() === word);
  if (!like.length) return { ok: false, answer: [], note: `The computer does not know “${word}”. Look at the note for the commands.` };
  return { ok: false, answer: [], note: `“${word}” is a real command, but this line does not do what you need now. On the note: ${like.map((n) => `${n.line} (${n.does.charAt(0).toLowerCase()}${n.does.slice(1)})`).join('; ')}.` };
}
