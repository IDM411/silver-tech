/** What every long case around a simulated machine shares: chapters, hints, evidence, reports and saves. A case gives the machine, its faults and its own words. See docs/standards.md. */
import type { Reading } from './books';
import type { compare, Fault0 } from './sim/faults';

export interface Option { text: string; ok?: boolean; note: string }
export interface Chapter { id: string; help: 'full' | 'some' | 'asked' | 'none'; story: string[]; goal: string; method?: string[]; hints?: string[]; asks?: { ask: string; options: Option[] }[]; found: string; foundSpoiled?: string; foundMarch?: string; pro: string; last?: string[] }
export interface Finding { id: string; from: number; title: string; text: string }
export interface Person { id: string; name: string; role: string; asks: { ask: string; say: string }[]; show: Record<string, string>; turns?: string[]; else: string }
export interface Section { id: string; ask: string; options: Option[]; need: { any: string[]; why: string }[]; fits: string[] }
export interface Data { chapters: Chapter[]; evidence: Finding[]; people: Person[]; report: Section[]; practises: Record<string, string[]> }

/** Everything about the case that the plain reading does not hold. It is kept in the same save, under `more`. */
export interface More<S, D> {
  v: 1; seed: number; /** The machine on the bench. The name dates from the first one, a computer, and saves use it. */ pc: S;
  /** What was done in this chapter, and what could be noticed each time. */
  did: D[]; saw: string[]; minutes: number;
  hints: number; /** Reports sent back in this chapter. */ sent: number; asked: number;
  ev: string[]; /** Questions put to people, and things shown to them. */ said: string[];
  /** How each finished chapter went. */ marks: Record<number, { alone: boolean; minutes: number; /** Reports that came back. */ sent?: number }>;
  /** Strange machines tried in the last chapter. */ round: number;
}
export type Step<D> = { act: 'pc'; a: D } | { act: 'hint' } | { act: 'say'; key: string; ev?: string } | { act: 'back' } | { act: 'again' };
export interface Result<M> { m: M; say: string; bad?: boolean; bare?: boolean; got?: string[] }
export interface Found<S, F> { truth: F; among: readonly F[]; base: S }
export interface Verdict { ok: boolean; note: string }

export interface Spec<S, D, F extends string, M extends More<S, D>> extends ReturnType<typeof compare<S, D, F>> {
  id: string; data: Data; /** What this case remembers besides the usual. */ extra: Omit<M, keyof More<S, D>>;
  faults: Record<F, Fault0<S>>;
  /** Which fault a chapter holds, and which causes are believable there. */
  faultOf: (at: number, m: Pick<M, 'seed' | 'round'>) => Found<S, F> | null;
  /** The machine as it stands at the start of a chapter. */
  bench: (at: number, m: M) => S;
  /** What was done, in a few words. */ told: (a: D) => string;
  /** The setting of an observation, if it matters as much as the result. */ setting?: (f: Found<S, F>, m: M, i: number) => string;
  /** Changes when a chapter is finished or begun again. */ closing?: (at: number, m: M) => Partial<M>; undone?: (at: number, m: M) => Partial<M>;
  /** Whether a saved machine can be used. */ valid: (m: M) => boolean;
  /** Where an older save goes on, if the chapters have moved. */ moved?: (at: number) => number;
}

export function longCase<S, D, F extends string, M extends More<S, D>>(c: Spec<S, D, F, M>) {
  const { chapters, evidence: findings } = c.data, first = (x: string) => x.split('|')[0], low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
  const DEED = chapters.findIndex((x) => x.id === 'deed'), LATER = chapters.length - 1;
  /** What is known at the start of a chapter if the earlier ones were never played in this form. */
  const known = (at: number, m: M) => [...new Set([...m.ev, ...findings.filter((e) => e.from < at && !(at > e.from && m.marks[e.from])).map((e) => e.id)])];
  function begin(at: number, was?: M, seed = Math.floor(Math.random() * 9973)): M {
    const m = was ?? { v: 1, seed, minutes: 0, did: [], saw: [], hints: 0, sent: 0, asked: 0, ev: [], said: [], marks: {}, round: 0, ...c.extra } as unknown as M;
    return { ...m, pc: c.bench(at, m), did: [], saw: [], minutes: 0, hints: 0, sent: 0, asked: 0, ev: known(at, m) };
  }
  const gain = (ids: string[], x: M, say: string, more: Partial<Result<M>> = {}): Result<M> => { const got = ids.filter((id) => !x.ev.includes(id)); return { m: { ...x, ev: [...x.ev, ...got] }, say, got, ...more }; };
  const text = (id: string) => findings.find((e) => e.id === id)!.text;
  /** The steps that are the same in every case. */
  function common(at: number, m: M, s: Exclude<Step<D>, { act: 'pc' }>): Result<M> {
    if (s.act === 'hint') return { m: { ...m, hints: Math.min(m.hints + 1, chapters[at].hints?.length ?? 0) }, say: '' };
    if (s.act === 'say') return gain(s.ev ? [s.ev] : [], { ...m, said: m.said.includes(s.key) ? m.said : [...m.said, s.key] }, '');
    // The machine as it stood at the start of the chapter. Used when somebody has lost the thread.
    if (s.act === 'back') return { m: { ...m, pc: c.bench(at, m), did: [], saw: [], ...c.undone?.(at, m) }, say: 'Everything is as you found it.' };
    return { m: begin(at, { ...m, round: m.round + 1 }), say: '' };
  }
  /** The observations that can serve as proof. The same thing seen twice is listed once. */
  function notes(at: number, m: M): { i: number; did: string; saw: string }[] {
    const f = c.faultOf(at, m); if (!f) return [];
    const out: { i: number; did: string; saw: string }[] = [];
    for (const i of c.telling(f.among, f.base, m.did)) {
      // The setting matters as much as the result, so it is told beside it.
      const x = { i, did: `${c.told(m.did[i])}${c.setting?.(f, m, i) ?? ''}`, saw: first(m.saw[i]) };
      if (!out.some((o) => o.did === x.did && o.saw === x.saw)) out.push(x);
    }
    return out;
  }
  /** Judges a diagnosis by what was seen, and explains it with the player's own observations. */
  function judge(at: number, m: M, cause: F, chosen: number[]): Verdict {
    const f = c.faultOf(at, m)!;
    if (cause !== f.truth) {
      const as = c.replay(c.faults[cause].make(f.base), m.did), i = m.did.findIndex((_, k) => as[k] !== m.saw[k]);
      if (i < 0) return { ok: false, note: 'It could have been that. But nothing that you have seen shows it. Go back to the bench and test it.' };
      return { ok: false, note: `Then something would not fit. ${c.told(m.did[i])} You saw: “${first(m.saw[i])}” If your cause were right, it would have been: “${first(as[i])}”` };
    }
    if (!chosen.length) return { ok: false, note: 'That may be so. But a report needs at least one thing that you saw with your own eyes.' };
    const still = c.left(f.among, f.base, m.did, m.saw, chosen).filter((x) => x !== f.truth);
    if (still.length) return { ok: false, note: `Your cause fits. But so ${still.length === 1 ? 'does another one' : 'do others'}: ${still.map((x) => low(c.faults[x].name)).join('; ')}. Add an observation that rules ${still.length === 1 ? 'it' : 'them'} out, or go back and make one.` };
    return { ok: true, note: c.faults[f.truth].was };
  }
  /** For the end of a chapter: the causes that it was not, each with the first thing that gave it away. */
  function ruledOut(at: number, m: M): { name: string; how: string }[] {
    const f = c.faultOf(at, m)!;
    return f.among.filter((x) => x !== f.truth).map((x) => { const as = c.replay(c.faults[x].make(f.base), m.did), i = m.did.findIndex((_, k) => as[k] !== m.saw[k]); return { name: c.faults[x].name, how: i < 0 ? 'Nothing that you saw rules it out.' : `${c.told(m.did[i])} It would have been: “${first(as[i])}”` }; });
  }
  /** Judges one part of the last report. */
  function judgeSection(s: Section, pick: number, chosen: string[]): Verdict {
    const o = s.options[pick]; if (!o.ok) return { ok: false, note: o.note };
    const odd = chosen.find((e) => !s.fits.includes(e)); if (odd) return { ok: false, note: `Your answer holds. But “${findings.find((e) => e.id === odd)!.title}” does not show it. Take it out: one weak piece makes people doubt the rest.` };
    const gap = s.need.find((n) => !n.any.some((e) => chosen.includes(e))); if (gap) return { ok: false, note: `Your answer holds, but the evidence has a gap. ${gap.why}` };
    return { ok: true, note: 'This part stands.' };
  }
  /** Closes a chapter and says how it went. `alone` means without hints and with a report that was right the first time. */
  function finish(at: number, m: M): M {
    const alone = chapters[at].help !== 'full' && chapters[at].help !== 'some' && !m.hints && !m.sent && !m.asked;
    return { ...m, marks: { ...m.marks, [at]: { alone, minutes: m.minutes, sent: m.sent } }, ...c.closing?.(at, m) };
  }
  const ok = (x: unknown): x is M => {
    const m = x as M, list = (l: unknown) => Array.isArray(l);
    return !!m && m.v === 1 && Number.isInteger(m.seed) && m.seed >= 0 && Number.isInteger(m.round) && m.round >= 0 && [m.did, m.saw, m.ev, m.said].every(list) && m.did.length === m.saw.length && !!m.pc && !!m.marks && typeof m.marks === 'object' && [m.minutes, m.hints, m.sent, m.asked].every(Number.isFinite) && c.valid(m);
  };
  /** Opens a save. One from before the case was rebuilt keeps its chapter, or stays closed. `rebuilt` says that this happened. */
  function openReading(r: Reading): { r: Reading; m: M; rebuilt: boolean } {
    if (ok(r.more)) return { r, m: r.more, rebuilt: false };
    const at = r.closed ? 0 : c.moved && !r.more ? c.moved(r.at) : r.at, began = r.closed || r.at > 0 || r.stage > 0 || r.seen.length > 0;
    return { r: { at, stage: 0, seen: [], closed: r.closed }, m: begin(at), rebuilt: began };
  }
  return { ...c.data, id: c.id, findings, faults: c.faults, faultOf: c.faultOf, DEED, LATER, begin, gain, text, common, notes, judge, ruledOut, judgeSection, finish, openReading };
}
