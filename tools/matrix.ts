/** The curriculum matrix. Plans come from content/curriculum/coverage.yaml, and everything about the game is worked out from its own files, so nobody can claim cover by hand. Not part of the game itself. */
import coverageData from '../content/curriculum/coverage.yaml';
import { chapterOf, jobOf, type Job } from '../src/books';
import { caseLessons, lessons, objectives } from '../src/curriculum/curriculum';
import * as clockmaker from '../src/clockmaker';
import * as lighthouse from '../src/lighthouse';
import * as switchboard from '../src/switchboard';
import { situations } from '../src/curriculum/exam';
import { drills } from '../src/curriculum/practice';

export interface Plan { id: string; points: number; book: string[]; concepts: string; needs: string[]; misconception: string; target: string }
export const plans = coverageData as Plan[];

export const STATES = ['Not covered', 'Introduced', 'Practised in part', 'Independently assessed', 'Validated'] as const;
export type State = (typeof STATES)[number];
/** Objectives with an unaided assessment in a setting not seen before, and objectives whose content a qualified person and test players have checked. Name the evidence. Both are empty. The last chapter of Case 007 is such an assessment for 1201-5.1, but one fault out of six is not the whole objective. */
export const ASSESSED: Record<string, string> = {};
export const VALIDATED: Record<string, string> = {};

/** Cases around a machine that reacts. Each lists the points that its bench practises. */
const BENCH: Record<string, { practises: Record<string, string[]>; what: string }> = { [lighthouse.ID]: { practises: lighthouse.practises, what: 'a house with Wi-Fi, cables, locks and a router in Case 004' }, [switchboard.ID]: { practises: switchboard.practises, what: 'a network to plug together in Case 005' }, [clockmaker.ID]: { practises: clockmaker.practises, what: 'a computer to take apart in Case 007' } };

const kind = (j: Job) => (j.tasks.length ? 'typed lines, fixed replies' : j.steps.length ? 'steps in order' : 'choices with written results');

export function row(p: Plan) {
  const o = objectives.find((x) => x.id === p.id)!;
  // Only lessons whose technique is carried out in a long case count as practice. Reading and answering questions do not.
  const used = lessons.filter((l) => l.proof.apply.length + l.proof.troubleshoot.length > 0 && l.objectives.some((x) => x.id === p.id));
  const at = Object.keys(BENCH).filter((c) => BENCH[c].practises[p.id]), bench = [...new Set(at.flatMap((c) => BENCH[c].practises[p.id]))], practised = Math.max(bench.length, new Set(used.flatMap((l) => l.objectives.filter((x) => x.id === p.id).flatMap((x) => x.bullets))).size);
  const long = [...Object.keys(caseLessons).filter((c) => used.some((l) => caseLessons[c].includes(l.id))), ...at];
  const recalled = drills.filter((d) => used.some((l) => l.id === d.lesson)).length;
  const chapter = chapterOf(p.id), job = jobOf(p.id);
  const state: State = VALIDATED[p.id] ? 'Validated' : ASSESSED[p.id] ? 'Independently assessed' : practised ? 'Practised in part' : chapter && job ? 'Introduced' : 'Not covered';
  return { plan: p, title: o.title, number: o.number, exam: o.exam, state, practised, long, recalled, book: chapter?.book.id, bookTitle: chapter?.book.title, job: job?.title, mechanic: job ? kind(job) : 'none' };
}
export const rows = () => plans.map(row);
export const pages = (b: string) => { const [v, c, p] = b.split(':'); return `Vol. ${v}, ch. ${c}, pp. ${p}`; };

const LONG: Record<string, string> = { 'silent-workstation': '001', 'second-doorman': '002' };
export function page(): string {
  const all = rows(), n = (s: State) => all.filter((r) => r.state === s).length;
  const table = (exam: string) => all.filter((r) => r.exam === exam).map((r) =>
    `| ${r.number} | ${r.title} | ${r.plan.concepts} | ${r.plan.book.map(pages).join('; ')} | ${r.plan.needs.join(', ') || 'none'} | ${[...new Set([...r.long.map((c) => LONG[c] ?? c), r.book])].join(', ')} | ${r.job}: ${r.mechanic}${r.long.some((c) => LONG[c]) ? '; simulation in the long case' : ''}${r.long.filter((c) => BENCH[c]).map((c) => `; ${BENCH[c].what}`).join('')} | ${r.practised} of ${r.plan.points} | ${r.recalled ? `${r.recalled} practice jobs` : 'none'} | **${r.state}** | Not reviewed | ${r.plan.target} |`).join('\n');
  const head = '| No. | Objective | What must be learnt | Reference book | Learn first | Cases | Exercise today | Points used in a simulation, at most | Recalled without help | State | Technical review | Planned mechanic (not built) |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |';
  return `# The curriculum matrix

This page is written by \`npm test -- -u\` from \`content/curriculum/coverage.yaml\` and the game's own files. Do not edit it by hand.

Exam version: CompTIA A+ 220-1201 and 220-1202 (V15), objectives document version 4.0. Reference book: *CompTIA A+ Complete Study Guide*, Sixth Edition (Docter and Buhagiar, 2025), by printed page. The book's text is not in this repository.

| State | What it takes | Objectives |
| --- | --- | --- |
| Not covered | Nothing in the game | ${n('Not covered')} |
| Introduced | Explained, and tried by choosing, ordering or typing a line with a fixed reply | ${n('Introduced')} |
| Practised in part | Some of its points are carried out in a system that reacts, in Case 001, 002, 004, 005 or 007 | ${n('Practised in part')} |
| Independently assessed | Solved without help in a setting not seen before | ${n('Independently assessed')} |
| Validated | Also checked by a qualified person and by test players | ${n('Validated')} |

A dialogue, a tooltip or a multiple-choice answer never raises an objective above “Introduced”. The number of points is the number of lines under the objective in the official list, group headings included. “Points used” counts every point that a long case's lesson names, so it is an upper limit. For Cases 004, 005 and 007 the points are listed in their \`case.yaml\`.

The last chapter of Case 007 gives a fault that the player has not seen, on another computer and without hints. That tests a part of 1201-5.1 without help. It is one of six faults, so the objective is not counted as assessed. The last chapter of Case 005 does the same for a part of 1201-2.6, with one of seven faults, and the last chapter of Case 004 for a part of 1201-5.5, with one of eight.

The test room asks ${situations.length} situations, at least two for each objective, without help. They show what a player knows, and not that an objective is assessed: two situations cannot stand for all its points.

## Core 1 (220-1201)

${head}
${table('220-1201')}

## Core 2 (220-1202)

${head}
${table('220-1202')}
`;
}
