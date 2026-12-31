/** The rules of Case 007, The Clockmaker's Engine. The computer is in sim/pc.ts, and the words are in content/cases/clockmakers-engine. */
import caseData from '../content/cases/clockmakers-engine/case.yaml';
import type { Reading } from './books';
import { act, arr, COST, FAULTS, GROUPS, left, mended, other, PARTS, pieces, replay, runs, seen, SLOTS, CABLES, slotOf, telling, wants, whole, type CableId, type Do, type Fault, type Group, type PartId, type Pc, type SlotId } from './sim/pc';

export interface Option { text: string; ok?: boolean; note: string }
export interface Chapter { id: string; help: 'full' | 'some' | 'asked' | 'none'; story: string[]; goal: string; method?: string[]; hints?: string[]; asks?: { ask: string; options: Option[] }[]; found: string; foundSpoiled?: string; foundMarch?: string; pro: string; last?: string[] }
export interface Finding { id: string; from: number; title: string; text: string }
export interface Person { id: string; name: string; role: string; asks: { ask: string; say: string }[]; show: Record<string, string>; turns?: string[]; else: string }
export interface Section { id: string; ask: string; options: Option[]; need: { any: string[]; why: string }[]; fits: string[] }
const data = caseData as { chapters: Chapter[]; manual: [string, string][]; evidence: Finding[]; people: Person[]; report: Section[]; practises: Record<string, string[]> };
export const { chapters, manual, evidence: findings, people, report, practises } = data;
export const ID = 'book-007';
export const BUILD = 0, FIRST = 1, SECOND = 2, POWER = 3, DISCS = 4, RESCUE = 5, DEED = 6, LATER = 7;

/** Everything about the case that the plain reading does not hold. It is kept in the same save, under `more`. */
export interface More {
  v: 1; seed: number; pc: Pc;
  /** What was done in this chapter, and what could be noticed each time. */
  did: Do[]; saw: string[]; minutes: number;
  hints: number; /** Reports sent back in this chapter. */ sent: number; asked: number;
  ev: string[]; /** Questions put to people, and things shown to them. */ said: string[];
  /** How each finished chapter went. */ marks: Record<number, { alone: boolean; minutes: number; /** Reports that came back. */ sent?: number }>;
  bare: PartId[]; spoiled: boolean; saved: Pc['copy']; /** Strange computers tried in the last chapter. */ round: number;
}
export type Step = { act: 'pc'; a: Do } | { act: 'log' } | { act: 'read' } | { act: 'hint' } | { act: 'say'; key: string; ev?: string } | { act: 'back' } | { act: 'again' };

/** The faults that the last chapter can give. None of them was the answer to an earlier chapter. */
export const NEW: Fault[] = ['eps8', 'fan', 'atx24', 'video', 'paste', 'card'];
const groupOf = (f: Fault): Group => (GROUPS.silent as readonly Fault[]).includes(f) ? 'silent' : (GROUPS.hot as readonly Fault[]).includes(f) ? 'hot' : 'black';
/** Which fault a chapter holds, and which causes are believable there. */
export function faultOf(at: number, m: Pick<More, 'seed' | 'round'>): { truth: Fault; among: readonly Fault[]; base: Pc } | null {
  if (at === FIRST) return { truth: 'loose', among: GROUPS.first, base: whole };
  if (at === SECOND) { const list = GROUPS.second.slice(1); return { truth: list[m.seed % list.length], among: GROUPS.second, base: whole }; }
  if (at === POWER) return { truth: 'weak', among: GROUPS.hot, base: { ...whole, mat: [...whole.mat, 'psu750'] } };
  if (at === LATER) { const truth = NEW[(m.seed + m.round) % NEW.length]; return { truth, among: GROUPS[groupOf(truth)], base: other }; }
  return null;
}
const strong: Pc = { ...whole, sealed: false, in: { ...whole.in, psu: 'psu750' }, mat: [...whole.mat.filter((x) => x !== 'psu450'), 'psu750'] };
export function bench(at: number, m: Pick<More, 'seed' | 'round' | 'spoiled'>): Pc {
  const f = faultOf(at, m); if (f) return FAULTS[f.truth].make(f.base);
  if (at === DISCS) return strong;
  if (at === RESCUE) { const { bay2: _, ...rest } = strong.in; return { ...strong, in: rest, life: 150, data: { hddA: 'all', hddB: m.spoiled ? 'all' : 'march' }, spoiled: m.spoiled, mat: [...strong.mat, 'hddN', 'hddM', 'hddS'] }; }
  return pieces;
}
/** What is known at the start of a chapter if the earlier ones were never played in this form. */
const known = (at: number, m: More) => { const want = findings.filter((e) => e.from < at && !(at > e.from && m.marks[e.from])).map((e) => e.id); return [...new Set([...m.ev, ...want])]; };
export function begin(at: number, was?: More, seed = Math.floor(Math.random() * 9973)): More {
  const m: More = was ?? { v: 1, seed, pc: pieces, did: [], saw: [], minutes: 0, hints: 0, sent: 0, asked: 0, ev: [], said: [], marks: {}, bare: [], spoiled: false, saved: 'none', round: 0 };
  return { ...m, pc: bench(at, m), did: [], saw: [], minutes: 0, hints: 0, sent: 0, asked: 0, ev: known(at, m) };
}

const wordsFor: Record<string, string> = { log: 'You read the engine’s own log. ', read: 'You read the end of disc 2 through a small adapter that cannot write. ' };
export interface Result { m: More; say: string; bad?: boolean; bare?: boolean; got?: string[] }
/** One thing that the player does. `at` is the chapter. */
export function step(at: number, m: More, s: Step): Result {
  const gain = (ids: string[], x: More, say: string, more: Partial<Result> = {}): Result => { const got = ids.filter((id) => !x.ev.includes(id)); return { m: { ...x, ev: [...x.ev, ...got] }, say, got, ...more }; };
  const text = (id: string) => findings.find((e) => e.id === id)!.text;
  if (s.act === 'hint') return { m: { ...m, hints: Math.min(m.hints + 1, chapters[at].hints?.length ?? 0) }, say: '' };
  if (s.act === 'say') return gain(s.ev ? [s.ev] : [], { ...m, said: m.said.includes(s.key) ? m.said : [...m.said, s.key] }, '');
  // The machine as it stood at the start of the chapter. Used when somebody has lost the thread.
  if (s.act === 'back') return { m: { ...m, pc: { ...bench(at, m), spoiled: m.spoiled }, did: [], saw: [], /* A second evening is a help. */ sent: m.sent + (at === RESCUE ? 1 : 0) }, say: 'Everything is as you found it.' };
  if (s.act === 'again') return { m: begin(at, { ...m, round: m.round + 1 }), say: '' };
  if (s.act === 'log') return !m.pc.on ? { m, say: 'It has to be running before you can read its log.', bad: true } : gain(['log'], { ...m, minutes: m.minutes + 5 }, wordsFor.log + text('log'));
  if (s.act === 'read') {
    if (m.pc.cables.includes('sata2')) return { m, say: 'Unplug disc 2 from the engine first. The adapter has to be the only thing on it.', bad: true };
    const x = { ...m, minutes: m.minutes + 5 }; return m.pc.spoiled ? { m: x, say: `${wordsFor.read}The last line is from this morning. The engine has written over everything that stood there before.`, bad: true } : gain(['lastline'], x, wordsFor.read + text('lastline'));
  }
  const a = s.a, r = act(m.pc, a);
  if (r.no) return { m, say: r.no, bad: true };
  let x: More = { ...m, pc: r.pc, did: [...m.did, a], saw: [...m.saw, seen(a, r)], minutes: m.minutes + COST[a.do], bare: [...new Set([...m.bare, ...r.pc.bare])], spoiled: m.spoiled || r.pc.spoiled };
  let say = r.say ?? '';
  if (at === DISCS) {
    if (a.do === 'health') { const id = a.disc === 'hddA' ? 'healthA' : a.disc === 'hddB' ? 'healthB' : null; if (id) return gain([id], x, `${say} ${text(id)}`, { bare: r.bare }); }
    if (a.do === 'look' && a.slot === 'bay2' && !m.pc.cables.includes('sata2')) return gain(['tie'], x, `Disc 2 sits straight in its bay. But look at its cable. ${text('tie')}`);
  }
  if (at === RESCUE && x.pc.copy !== 'none') x = { ...x, saved: x.pc.copy };
  return { m: x, say, bad: a.do === 'power' && r.pc.on ? !runs(r.pc).good : a.do === 'chart' ? !r.pc.on : false, bare: r.bare };
}

/** What is still to do at the bench. Empty when the work is done. */
export function wanted(at: number, m: More): string {
  const p = m.pc, r = runs(p), going = p.on && r.good;
  if (at === BUILD) return !going ? 'It has to start.' : wants(p);
  if (at === FIRST || at === SECOND) return !going ? 'It has to start again.' : '';
  if (at === POWER || at === LATER) {
    const since = m.did.findLastIndex((a) => a.do === 'power'), ran = m.did.slice(since + 1).some((a) => a.do === 'chart');
    return !going ? (at === LATER ? 'It has to start, and then hold out while the chart runs.' : 'It has to draw the chart to the end.') : !ran ? 'It starts. Now let it work hard: draw the chart.' : !mended(p) ? 'It has to draw the chart to the end.' : '';
  }
  if (at === DISCS) { const n = ['log', 'healthA', 'healthB', 'tie'].filter((e) => !m.ev.includes(e)).length; return n ? `You can still learn more here. ${n === 1 ? 'One thing is' : `${n} things are`} missing.` : ''; }
  if (at === RESCUE) {
    const a = arr(p), old = ['hddA', 'hddB'].some((d) => [a.from, a.to].includes(d as 'hddA'));
    if (p.copy === 'none') return 'The counting is not on the rescue stick yet.';
    if (a.state === 'two' && !old) return going ? '' : 'Start the engine and see that both discs are there.';
    return a.state === 'copying' ? 'The engine is ready to copy. Let it.' : a.state === 'two' ? 'Both discs hold the same, but one of them is not fit to stay.' : 'The engine still needs two good discs that hold the same.';
  }
  return '';
}

/** What to do next, for the first chapter only. `key` names the button. */
export function next(p: Pc): { key: string; text: string; why: string } | null {
  const inn = (s: SlotId) => !!p.in[s], wire = (c: CableId) => p.cables.includes(c);
  const put = (id: PartId, s: SlotId, text: string, why: string) => ({ key: `put:${id}:${s}`, text, why });
  const inside = !(inn('cpu') && p.paste && inn('cooler') && wire('fan') && p.in.a2 && p.in.b2 && inn('m2') && inn('pcie') && wire('atx24') && wire('eps8') && wire('pcie8'));
  if (inside) {
    if (p.mains) return { key: 'do:mains', text: 'Pull out the mains plug', why: 'Mains power can kill you, and it can kill the parts. So this always comes first.' };
    if (p.panel) return { key: 'do:panel', text: 'Take off the side panel', why: 'Everything that you need is behind it.' };
    if (!p.strap) return { key: 'do:strap', text: 'Put on the wrist strap', why: 'You collect static electricity when you move about. A spark too small to feel can kill a part.' };
    if (!inn('cpu')) return put('cpu5', 'cpu', 'Put the processor that says AM5 into the socket', 'It does the thinking. The board says “Socket AM5”, so only that one fits.');
    if (!inn('cooler') && !p.paste) return { key: 'do:paste', text: 'Put thermal paste on the processor', why: 'It fills tiny gaps, so that the heat can get out.' };
    if (!inn('cooler')) return put('cooler', 'cooler', 'Put the cooler on top', 'Without it the processor is too hot within seconds.');
    if (!p.paste) return { key: 'take:cooler', text: 'Take the cooler off again', why: 'The paste is missing underneath.' };
    if (!wire('fan')) return { key: 'cable:fan', text: 'Plug in the small fan plug', why: 'The cooler’s fan gets its power from the board.' };
    const odd = (['a1', 'b1'] as const).find((s) => p.in[s]); if (odd) return { key: `take:${odd}`, text: `Take the memory out of slot ${odd.toUpperCase()}`, why: 'With two sticks, the manual asks for A2 and B2.' };
    for (const s of ['a2', 'b2'] as const) if (!p.in[s]) { const id = slotOf(p, 'ramA') ? 'ramB' : 'ramA'; return put(id, s, `Put a stick of DDR5 DIMM into slot ${s.toUpperCase()}`, s === 'a2' ? 'Memory holds what the computer is working on. It has to be the right generation, DDR5, and the long kind, DIMM.' : 'Two sticks in the right pair of slots work at the same time. That is called dual channel.'); }
    if (!inn('m2')) return put('ssd', 'm2', 'Put the small drive into the M.2 slot', 'Windows is on it. The computer needs something to start.');
    if (!inn('pcie')) return put('gpu', 'pcie', 'Put the graphics card into the long PCIe slot', 'It draws the picture for the screen.');
    if (!wire('atx24')) return { key: 'cable:atx24', text: 'Plug in the wide 24-pin plug', why: 'It feeds the board.' };
    if (!wire('eps8')) return { key: 'cable:eps8', text: 'Plug in the 8-pin plug beside the processor', why: 'The processor has a power plug of its own. Many people forget it.' };
    return { key: 'cable:pcie8', text: 'Plug in the graphics card’s power plug', why: 'It needs more power than its slot can give.' };
  }
  if (p.video !== 'card') return { key: 'video:card', text: 'Plug the screen into the graphics card', why: 'The picture comes out of the card, and not out of the board.' };
  if (!p.mains) return { key: 'do:mains', text: 'Put the mains plug back in', why: 'Your hands are out of the case, so now it is safe.' };
  if (!p.psu) return { key: 'do:psu', text: 'Turn on the switch at the back', why: 'The power supply has a switch of its own.' };
  return p.on ? null : { key: 'do:power', text: 'Press the power button', why: 'Watch the lamps on the board, and listen.' };
}

/* ---------- reports ---------- */

const place = (s: SlotId) => SLOTS[s].name.charAt(0).toLowerCase() + SLOTS[s].name.slice(1);
/** What was done, in a few words, for the list in the report. */
export function told(a: Do): string {
  switch (a.do) {
    case 'power': return 'You pressed the power button.'; case 'chart': return 'You let it draw the chart.'; case 'panel': return 'You moved the side panel.'; case 'strap': return 'You put on or took off the strap.';
    case 'mains': return 'You pulled or plugged the mains plug.'; case 'psu': return 'You used the switch at the back.'; case 'paste': return 'You looked after the paste.'; case 'socket': return 'You tried another socket in the wall.';
    case 'mirror': case 'copy': return 'You copied.'; case 'video': return `You plugged the screen into the ${a.to === 'card' ? 'graphics card' : 'board'}.`; case 'put': return `You put in: ${PARTS[a.part].name}, ${place(a.slot)}.`;
    case 'take': return `You took out what was in the ${place(a.slot)}.`; case 'push': return `You pressed on what sits in the ${place(a.slot)}.`; case 'look': return `You looked at the ${place(a.slot)}.`;
    case 'cable': return `You used this plug: ${CABLES[a.cable].name}.`; case 'health': return `You read the health record of ${PARTS[a.disc].name}.`;
  }
}
/** The observations that can serve as proof, newest last. The same thing seen twice is listed once. */
export function notes(at: number, m: More): { i: number; did: string; saw: string }[] {
  const f = faultOf(at, m); if (!f) return [];
  const out: { i: number; did: string; saw: string }[] = [];
  for (const i of telling(f.among, f.base, m.did)) {
    // The setting matters as much as the result, so it is told beside it.
    const x = { i, did: `${told(m.did[i])}${setting(f, m, i)}`, saw: m.saw[i].split('|')[0] };
    if (!out.some((o) => o.did === x.did && o.saw === x.saw)) out.push(x);
  }
  return out;
}
function setting(f: { truth: Fault; base: Pc }, m: More, i: number): string {
  if (m.did[i].do !== 'power' && m.did[i].do !== 'chart') return '';
  let p = FAULTS[f.truth].make(f.base); for (const a of m.did.slice(0, i)) p = act(p, a).pc;
  const s = (['a1', 'a2', 'b1', 'b2'] as const).filter((x) => p.in[x]), bits: string[] = [];
  const usual = s.length === 2 && p.in.a2 === 'ramA' && p.in.b2 === 'ramB';
  if (!usual) bits.push(s.length ? s.map((x) => `stick ${p.in[x] === 'ramA' ? 1 : 2} in ${x.toUpperCase()}`).join(' and ') : 'no memory at all');
  if (p.in.psu && p.in.psu !== FAULTS[f.truth].make(f.base).in.psu) bits.push('the other power supply'); if (!p.in.pcie) bits.push('no graphics card');
  if (FAULTS[f.truth].make(f.base) && m.did.slice(0, i).some((a) => a.do === 'socket')) bits.push('the other socket in the wall');
  return bits.length ? ` With ${bits.join(', ')}.` : '';
}
export interface Verdict { ok: boolean; note: string }
/** Judges a diagnosis by what was seen, and explains it with the player's own observations. */
export function judge(at: number, m: More, cause: Fault, chosen: number[]): Verdict {
  const f = faultOf(at, m)!;
  if (cause !== f.truth) {
    const as = replay(FAULTS[cause].make(f.base), m.did), i = m.did.findIndex((_, k) => as[k] !== m.saw[k]);
    if (i < 0) return { ok: false, note: 'It could have been that. But nothing that you have seen shows it. Go back to the bench and test it.' };
    return { ok: false, note: `Then something would not fit. ${told(m.did[i])} You saw: “${m.saw[i].split('|')[0]}” If your cause were right, it would have been: “${as[i].split('|')[0]}”` };
  }
  if (!chosen.length) return { ok: false, note: 'That may be so. But a report needs at least one thing that you saw with your own eyes.' };
  const still = left(f.among, f.base, m.did, m.saw, chosen).filter((x) => x !== f.truth);
  if (still.length) return { ok: false, note: `Your cause fits. But so ${still.length === 1 ? 'does another one' : 'do others'}: ${still.map((x) => FAULTS[x].name.charAt(0).toLowerCase() + FAULTS[x].name.slice(1)).join('; ')}. Add an observation that rules ${still.length === 1 ? 'it' : 'them'} out, or go back and make one.` };
  return { ok: true, note: FAULTS[f.truth].was };
}
/** For the end of a chapter: the causes that it was not, each with the first thing that gave it away. */
export function ruledOut(at: number, m: More): { name: string; how: string }[] {
  const f = faultOf(at, m)!;
  return f.among.filter((x) => x !== f.truth).map((x) => { const as = replay(FAULTS[x].make(f.base), m.did), i = m.did.findIndex((_, k) => as[k] !== m.saw[k]); return { name: FAULTS[x].name, how: i < 0 ? 'Nothing that you saw rules it out.' : `${told(m.did[i])} It would have been: “${as[i].split('|')[0]}”` }; });
}
/** Judges one part of the last report. */
export function judgeSection(s: Section, pick: number, chosen: string[]): Verdict {
  const o = s.options[pick]; if (!o.ok) return { ok: false, note: o.note };
  const odd = chosen.find((e) => !s.fits.includes(e)); if (odd) return { ok: false, note: `Your answer holds. But “${findings.find((e) => e.id === odd)!.title}” does not show it. Take it out: one weak piece makes people doubt the rest.` };
  const gap = s.need.find((n) => !n.any.some((e) => chosen.includes(e))); if (gap) return { ok: false, note: `Your answer holds, but the evidence has a gap. ${gap.why}` };
  return { ok: true, note: 'This part stands.' };
}

/** Closes a chapter and says how it went. `alone` means without hints and with a report that was right the first time. */
export function finish(at: number, m: More): More {
  const alone = chapters[at].help !== 'full' && chapters[at].help !== 'some' && !m.hints && !m.sent && !m.asked;
  return { ...m, marks: { ...m.marks, [at]: { alone, minutes: m.minutes, sent: m.sent } }, ...(at === RESCUE ? { ev: [...new Set([...m.ev, 'chart'])], saved: m.pc.copy } : {}) };
}
export const foundIn = (at: number, m: More) => { const c = chapters[at]; return (at === DISCS && m.spoiled && c.foundSpoiled) || (at === RESCUE && m.saved === 'march' && c.foundMarch) || c.found; };

/* ---------- saves ---------- */

const ok = (x: unknown): x is More => {
  const m = x as More, list = (l: unknown) => Array.isArray(l);
  return !!m && m.v === 1 && Number.isInteger(m.seed) && m.seed >= 0 && Number.isInteger(m.round) && m.round >= 0 && [m.did, m.saw, m.ev, m.said, m.bare].every(list) && m.did.length === m.saw.length && !!m.pc && typeof m.pc.in === 'object' && [m.pc.loose, m.pc.cables, m.pc.dead, m.pc.deadSlot, m.pc.mat, m.pc.bare].every(list) && Object.values(m.pc.in).every((id) => id! in PARTS) && m.pc.mat.every((id) => id in PARTS) && typeof m.marks === 'object' && [m.minutes, m.hints, m.sent, m.asked].every(Number.isFinite);
};
/** Opens a save. One from before the case was rebuilt keeps its chapter, or stays closed. `rebuilt` says that this happened. */
export function openReading(r: Reading): { r: Reading; m: More; rebuilt: boolean } {
  if (ok(r.more)) return { r, m: r.more, rebuilt: false };
  const at = r.closed ? 0 : r.at, began = r.closed || r.at > 0 || r.stage > 0 || r.seen.length > 0;
  return { r: { at, stage: 0, seen: [], closed: r.closed }, m: begin(at), rebuilt: began };
}
