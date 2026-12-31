/** The rules of Case 007, The Clockmaker's Engine. The computer is in sim/pc.ts, and the words are in content/cases/clockmakers-engine. */
import caseData from '../content/cases/clockmakers-engine/case.yaml';
import { longCase, type Data, type More as Common, type Result as R, type Step as S0 } from './longcase';
import { act, arr, COST, FAULTS, GROUPS, left, mended, other, PARTS, pieces, replay, runs, seen, SLOTS, CABLES, slotOf, telling, wants, whole, type CableId, type Do, type Fault, type Group, type PartId, type Pc, type SlotId } from './sim/pc';

const data = caseData as Data & { manual: [string, string][] };
export const { manual, practises } = data;
export const ID = 'book-007';
export const BUILD = 0, FIRST = 1, SECOND = 2, POWER = 3, DISCS = 4, RESCUE = 5, DEED = 6, LATER = 7;

export interface More extends Common<Pc, Do> { bare: PartId[]; spoiled: boolean; saved: Pc['copy'] }
export type Step = S0<Do> | { act: 'log' } | { act: 'read' };
export type Result = R<More>;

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
const wordsFor: Record<string, string> = { log: 'You read the engine’s own log. ', read: 'You read the end of disc 2 through a small adapter that cannot write. ' };
/** One thing that the player does. `at` is the chapter. */
export function step(at: number, m: More, s: Step): Result {
  if (s.act === 'hint' || s.act === 'say' || s.act === 'back' || s.act === 'again') return common(at, m, s);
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
const rules = longCase<Pc, Do, Fault, More>({
  id: ID, data, faults: FAULTS, replay, left, telling, faultOf, bench, told, setting, extra: { bare: [], spoiled: false, saved: 'none' },
  closing: (at, m) => (at === RESCUE ? { ev: [...new Set([...m.ev, 'chart'])], saved: m.pc.copy } : {}),
  // A second evening is a help.
  undone: (at, m) => ({ pc: { ...bench(at, m), spoiled: m.spoiled }, sent: m.sent + (at === RESCUE ? 1 : 0) }),
  valid: ({ pc: p, bare }) => typeof p.in === 'object' && [p.loose, p.cables, p.dead, p.deadSlot, p.mat, p.bare, bare].every(Array.isArray) && Object.values(p.in).every((id) => id! in PARTS) && p.mat.every((id) => id in PARTS),
});
export const { chapters, findings, people, report, begin, gain, text, common, notes, judge, ruledOut, judgeSection, finish, openReading } = rules;
export const foundIn = (at: number, m: More) => { const c = chapters[at]; return (at === DISCS && m.spoiled && c.foundSpoiled) || (at === RESCUE && m.saved === 'march' && c.foundMarch) || c.found; };
