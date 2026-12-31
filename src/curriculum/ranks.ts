/** The skill tree and the detective ranks. Both are worked out from the practice record. Nothing here gives points. */
import treeData from '../../content/curriculum/tree.yaml';
import { chapterOf } from '../books';
import { caseLessons, type Profile } from './curriculum';
import { allDrills, strength, type Drill } from './practice';

export interface Leaf { drill: Drill; part: number }
export interface Bough { id: string; name: string; leaves: Leaf[] }
const place = (key: string) => allDrills.find((d) => d.id === key || d.id === `job:${key}`)!;
export const boughs: Bough[] = (treeData as { id: string; name: string; parts: string[][] }[]).map((b) => ({ id: b.id, name: b.name, leaves: b.parts.flatMap((p, part) => p.map((k) => ({ drill: place(String(k)), part }))) }));
export const PARTS = ['First steps', 'Everyday work', 'Finding faults', 'Harder work'];

/** Dark: not met. Bud: tried, or seen with help. Lit: done at least once without help. Star: still known a day or more later. */
export type Light = 'dark' | 'bud' | 'lit' | 'star';
export const light = (p: Profile, met: string[], d: Drill): Light =>
  strength(p, d.id) >= 4 ? 'star' : p.solo?.includes(d.id) ? 'lit' : strength(p, d.id) > 0 || d.unlock.some((o) => met.includes(o)) ? 'bud' : 'dark';
/** The case in which a skill is first met. */
export const homeOf = (d: Drill) => (d.bench ? chapterOf(d.bench)!.book.id : Object.keys(caseLessons).find((c) => caseLessons[c].includes(d.lesson))!);

/** A rank once earned stays, so it counts what was ever done without help, not what is remembered today. */
export const RANKS = [
  { name: 'Recruit', solo: 0, kept: 0 },
  { name: 'Constable', solo: 5, kept: 0 },
  { name: 'Sergeant', solo: 15, kept: 5 },
  { name: 'Inspector', solo: 30, kept: 15 },
  { name: 'Chief Inspector', solo: 45, kept: 30 },
  { name: 'Superintendent', solo: 65, kept: 50 },
  { name: 'Commissioner', solo: allDrills.length, kept: 75 },
];
export function rankOf(p: Profile) {
  const solo = p.solo?.length ?? 0, kept = p.kept?.length ?? 0;
  const at = RANKS.findLastIndex((r) => solo >= r.solo && kept >= r.kept);
  return { at, name: RANKS[at].name, next: RANKS[at + 1] as (typeof RANKS)[number] | undefined, solo, kept };
}
