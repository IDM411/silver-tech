/** Reads the plain text files in content/books. The form is described at the top of each file. */
export interface Choice { text: string; ok: boolean; note: string }
export interface Scene { id: string; title: string; story: string; clues: { name: string; text: string }[]; ask: string; options: Choice[]; proof: number; found: string }
export interface Book { id: string; number: string; title: string; teaser: string; scenes: Scene[] }
export interface Task { goal: string; accept: string; show: string; answer: string[]; /** Other lines that do as well, with what they show. */ also: { accept: string; answer: string[] }[] }
export interface Job {
  id: string; title: string; goal: string; done: string;
  parts: { name: string; options: Choice[] }[];
  /** `needs` holds the places of the steps that must be done before. */
  steps: { text: string; then: string; early: string; needs: number[] }[];
  tasks: Task[]; note: { line: string; does: string }[];
}
export interface Topic { id: string; groups: { name: string; points: { name: string; plain: string }[] }[] }

const lines = (...files: string[]) => files.join('\n').split('\n').map((l) => l.trim()).filter((l) => l && !/^#( |$)/.test(l));
const cut = (l: string) => l.split(' | ').map((x) => x.trim());
const said = (l: string) => l.split('\\n').map((x) => x.trim());
const choice = (l: string): Choice => { const [text, note] = cut(l.slice(2)); return { text, note, ok: l[0] === '+' }; };

export function readStories(...files: string[]): Book[] {
  const out: Book[] = [];
  let s: Scene;
  for (const l of lines(...files)) {
    const rest = l.slice(2).trim();
    if (l.startsWith('#=')) { const [number, title, teaser] = cut(rest); out.push({ id: `book-${number}`, number, title, teaser, scenes: [] }); }
    else if (l.startsWith('##')) { const [id, title] = cut(rest); s = { id, title, story: '', clues: [], ask: '', options: [], proof: -1, found: '' }; out[out.length - 1].scenes.push(s); }
    else if (l[0] === '>') s!.story = rest;
    else if (l[0] === '*') { const [name, text] = cut(rest); s!.clues.push({ name, text }); }
    else if (l[0] === '?') s!.ask = rest;
    else if (l[0] === '+' || l[0] === '-') s!.options.push(choice(l));
    else if (l[0] === '!') s!.proof = Number(rest) - 1;
    else if (l[0] === '=') s!.found = rest;
    else throw new Error(`Unreadable line in a story: ${l}`);
  }
  return out;
}
export function readJobs(...files: string[]): Job[] {
  const out: Job[] = [];
  let j: Job;
  for (const l of lines(...files)) {
    const rest = l.slice(2).trim();
    if (l.startsWith('##')) { const [id, title] = cut(rest); j = { id, title, goal: '', done: '', parts: [], steps: [], tasks: [], note: [] }; out.push(j); }
    else if (l[0] === '>') j!.goal = rest;
    else if (l[0] === '=') j!.done = rest;
    else if (l[0] === '@') j!.parts.push({ name: rest, options: [] });
    else if (l[0] === '+' || l[0] === '-') j!.parts[j!.parts.length - 1].options.push(choice(l));
    else if (l[0] === '$') { const [goal, accept, show, answer] = cut(rest); j!.tasks.push({ goal, accept, show, answer: said(answer), also: [] }); }
    else if (l[0] === '&') { const [accept, answer] = cut(rest); j!.tasks[j!.tasks.length - 1].also.push({ accept, answer: said(answer) }); }
    else if (l.startsWith('h ')) { const [line, does] = cut(rest); j!.note.push({ line, does }); }
    else if (/^\d+ /.test(l)) {
      const [text, then, ...more] = cut(l.replace(/^\d+ /, '')), after = more.find((x) => /^after [\d ]+$/.test(x));
      const needs = more.includes('any time') ? [] : after ? after.split(' ').slice(1).map((n) => Number(n) - 1) : j!.steps.map((_, i) => i);
      j!.steps.push({ text, then, needs, early: more.find((x) => x.startsWith('x '))?.slice(2) ?? '' });
    }
    else throw new Error(`Unreadable line in a job: ${l}`);
  }
  return out;
}
export function readCards(...files: string[]): Topic[] {
  const out: Topic[] = [];
  for (const l of lines(...files)) {
    if (l.startsWith('## ')) out.push({ id: l.slice(3), groups: [] });
    else if (l[0] === '@') out[out.length - 1].groups.push({ name: l.slice(2), points: [] });
    else { const [name, plain] = cut(l); out[out.length - 1].groups.at(-1)!.points.push({ name, plain }); }
  }
  return out;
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
