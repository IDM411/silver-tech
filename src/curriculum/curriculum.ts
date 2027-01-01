/** Lessons, the objective matrix and the competence record. Knows nothing about the story. */
import lessonsData from '../../content/curriculum/lessons.yaml';
import objectivesData from '../../content/curriculum/objectives.yaml';

export type Proof = 'explain' | 'recognise' | 'apply' | 'troubleshoot' | 'justify' | 'retain';
export const PROOFS: { id: Proof; name: string; how: string }[] = [
  { id: 'explain', name: 'Explain', how: 'Answer the first question in the lesson' },
  { id: 'recognise', name: 'Recognise', how: 'Answer the question set somewhere else' },
  { id: 'apply', name: 'Apply', how: 'Use the technique in a case' },
  { id: 'troubleshoot', name: 'Troubleshoot', how: 'Use it to find or mend a fault' },
  { id: 'justify', name: 'Justify', how: 'Cite it in a report section that is accepted' },
  { id: 'retain', name: 'Retain', how: 'Answer a new question at least a day later' },
];
export interface Check { kind: 'explain' | 'recognise' | 'retain'; ask: string; options: { text: string; ok?: boolean; note: string }[] }
export interface Lesson {
  id: string; title: string; unlock: string[]; prerequisites: string[];
  objectives: { id: string; bullets: string[] }[];
  body: string[];
  figure: { type: 'steps' | 'bar'; caption: string; rows: { name: string; steps?: string[]; note?: string; w?: number }[] };
  misconceptions: string[];
  proof: { apply: string[]; troubleshoot: string[]; justify: string[] };
  checks: Check[];
}
export interface Objective { id: string; exam: string; number: string; title: string; items?: number }

export const lessons = lessonsData as Lesson[];
export const objectives = objectivesData as Objective[];

/** Which cases use which lessons. A second case adds a second context. */
export const caseLessons: Record<string, string[]> = {
  'silent-workstation': ['uefi', 'partitions', 'drivehealth', 'bootchain', 'clock', 'power', 'eventlogs', 'handling'],
  'second-doorman': ['addresses', 'dhcp', 'dns', 'tracing', 'trust', 'eventlogs'],
};

export type Coverage = 'planned' | 'partial' | 'covered';
export interface Row { objective: Objective; state: Coverage; bullets: string[]; lessons: string[]; cases: string[]; checks: number }

/** Coverage is always worked out from content. There is no field that sets it. */
export function matrix(ls: Lesson[] = lessons, uses: Record<string, string[]> = caseLessons): Row[] {
  return objectives.map((o) => {
    const mine = ls.filter((l) => l.objectives.some((x) => x.id === o.id));
    const bullets = [...new Set(mine.flatMap((l) => l.objectives.filter((x) => x.id === o.id).flatMap((x) => x.bullets)))];
    const cases = Object.keys(uses).filter((c) => mine.some((l) => uses[c].includes(l.id)));
    const full = !!o.items && bullets.length >= o.items && cases.length >= 2 && mine.every((l) => l.checks.length >= 2);
    return { objective: o, state: !mine.length ? 'planned' : full ? 'covered' : 'partial', bullets, lessons: mine.map((l) => l.id), cases, checks: mine.reduce((n, l) => n + l.checks.length, 0) };
  });
}

/* ---------- the competence record, kept apart from any one save ---------- */

export interface Profile { v: 1; proofs: Record<string, Partial<Record<Proof, number>>>; read: string[]; /** Practice: how strong each skill is, and when to repeat it. */ drills?: Record<string, { level: number; due: number }>; /** What has been seen in any case, and which cases are closed. */ met?: string[]; closed?: string[]; /** Skills ever done without help, and skills ever still known a day or more later. These only grow. */ solo?: string[]; kept?: string[]; /** Skills done without help in a place that was new. */ elsewhere?: string[]; /** Wrong ideas, one for each answer that was wrong. */ slips?: Slip[]; /** Cases in which every report was accepted the first time. */ clean?: string[]; /** The test room: the newest answers to each topic, whole rehearsals, and labs for each machine. */ answers?: Record<string, Answer[]>; trials?: Trial[]; labs?: Record<string, { done: number; alone: number }>; /** The rank from the days when skills made the rank. It is never taken away. */ rank?: number }
export interface Answer { n: number; ok: boolean; sure: boolean; at: number }
export interface Trial { exam: string; at: number; right: number; of: number; minutes: number }
export interface Slip { topic: string; said: string; why: string }
export const newProfile = (): Profile => ({ v: 1, proofs: {}, read: [] });
const DAY = 86400000;

export function prove(p: Profile, lesson: string, kind: Proof, now: number): Profile {
  if (p.proofs[lesson]?.[kind]) return p;
  return { ...p, proofs: { ...p.proofs, [lesson]: { ...p.proofs[lesson], [kind]: now } } };
}
/** Credits what a player has done in a case. `justified` lists the accepted report sections. */
export function creditCase(p: Profile, seen: string[], justified: string[], now: number): Profile {
  let out = p;
  for (const l of lessons) {
    if (l.proof.apply.some((o) => seen.includes(o))) out = prove(out, l.id, 'apply', now);
    if (l.proof.troubleshoot.some((o) => seen.includes(o))) out = prove(out, l.id, 'troubleshoot', now);
    if (l.proof.justify.some((o) => justified.includes(o))) out = prove(out, l.id, 'justify', now);
  }
  return out;
}
/** The review opens a day after the lesson's own questions were answered. */
export function reviewState(p: Profile, lesson: string, now: number): 'locked' | 'waiting' | 'due' | 'done' {
  const r = p.proofs[lesson] ?? {};
  if (r.retain) return 'done';
  if (!r.explain || !r.recognise) return 'locked';
  return now - Math.max(r.explain, r.recognise) >= DAY ? 'due' : 'waiting';
}
export const unlocked = (l: Lesson, obs: string[]) => l.unlock.some((o) => obs.includes(o));
const thing = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x);
function readProfile(text: string | null): Profile | null {
  try {
    const p = JSON.parse(text ?? '');
    const lists = [p.read, p.met ?? [], p.closed ?? [], p.solo ?? [], p.kept ?? [], p.elsewhere ?? [], p.clean ?? []];
    return p.v === 1 && thing(p.proofs) && thing(p.drills ?? {}) && (p.slips ?? []).every((x: Slip) => [x.topic, x.said, x.why].every((y) => typeof y === 'string')) && thing(p.answers ?? {}) && Object.values(p.answers ?? {}).every((l) => Array.isArray(l) && l.every((a) => thing(a) && Number.isFinite(a.at))) && Array.isArray(p.trials ?? []) && (p.trials ?? []).every((t: Trial) => [t.at, t.right, t.of, t.minutes].every(Number.isFinite)) && thing(p.labs ?? {}) && (p.rank === undefined || Number.isInteger(p.rank)) && lists.every((l) => Array.isArray(l) && l.every((x) => typeof x === 'string')) ? p : null;
  } catch { return null; }
}
/** Opens the record. A damaged one is never thrown away in silence: the copy from the last good start takes its place, and `damaged` holds the broken text. */
export function openProfile(text: string | null, copy: string | null): { profile: Profile; damaged: string | null; restored: boolean } {
  const p = readProfile(text);
  if (p) return { profile: p, damaged: null, restored: false };
  const old = readProfile(copy);
  return { profile: old ?? newProfile(), damaged: text || null, restored: !!old };
}
export const loadProfile = (text: string | null): Profile => openProfile(text, null).profile;
