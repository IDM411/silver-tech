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

/** Dark: not met. Bud: tried, or seen with help. Lit: done at least once without help. New: done without help somewhere new. Star: still known a day or more later. */
export type Light = 'dark' | 'bud' | 'lit' | 'new' | 'star';
export const light = (p: Profile, met: string[], d: Drill): Light =>
  strength(p, d.id) >= 4 ? 'star' : p.elsewhere?.includes(d.id) ? 'new' : p.solo?.includes(d.id) ? 'lit' : strength(p, d.id) > 0 || d.unlock.some((o) => met.includes(o)) ? 'bud' : 'dark';
/** The case in which a skill is first met. */
export const homeOf = (d: Drill) => (d.bench ? chapterOf(d.bench)!.book.id : Object.keys(caseLessons).find((c) => caseLessons[c].includes(d.lesson))!);

/** The rank tells how far the detective has come: how many cases are closed. What the player can do is told by the skill tree alone. */
export const RANKS = [
  { name: 'Recruit', cases: 0 }, { name: 'Constable', cases: 1 }, { name: 'Sergeant', cases: 3 }, { name: 'Inspector', cases: 5 },
  { name: 'Chief Inspector', cases: 8 }, { name: 'Superintendent', cases: 12 }, { name: 'Commissioner', cases: 16 },
];
/** Ranks used to be earned with skills. Whoever has one keeps it. */
const OLD = [[0, 0], [5, 0], [15, 5], [30, 15], [45, 30], [65, 50], [85, 75]];
export const keepRank = (p: Profile): Profile => (p.rank !== undefined ? p : { ...p, rank: OLD.findLastIndex(([solo, kept]) => (p.solo?.length ?? 0) >= solo && (p.kept?.length ?? 0) >= kept) });
export function rankOf(p: Profile) {
  const cases = p.closed?.length ?? 0, at = Math.min(RANKS.length - 1, Math.max(p.rank ?? 0, RANKS.findLastIndex((r) => cases >= r.cases)));
  return { at, name: RANKS[at].name, next: RANKS[at + 1] as (typeof RANKS)[number] | undefined, cases };
}
