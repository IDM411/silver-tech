/** The rules of Case 004, The Lighthouse Signal. The machine is in sim/wifi.ts, and the words are in content/cases/lighthouse. */
import caseData from '../content/cases/lighthouse/case.yaml';
import { longCase, type Data, type More as Common, type Result as R, type Step as S0 } from './longcase';
import { act, arrival, cable, calls, empty, ENDS, FAULTS, fares, GROUPS, joins, left, LINES, month, night, other, PASSES, replay, ROOMS, SECS, seen, stranger, telling, type Do, type Fault, type Site } from './sim/wifi';

const data = caseData as Data;
export const practises = data.practises;
export const ID = 'book-004';
export const VOICES = 0, SHORE = 1, WALL = 2, CALLS = 3, LOCK = 4, GATE = 5, DEED = 6, LATER = 7;
export type More = Common<Site, Do>;
export type Step = S0<Do>;
export type Result = R<More>;

/** The faults that the last chapter can give. None of them was the answer to an earlier chapter. */
export const NEW: Fault[] = ['crowded', 'key', 'flap', 'mode', 'weak', 'filter', 'street', 'pool'];
export function faultOf(at: number, m: Pick<More, 'seed' | 'round'>): { truth: Fault; among: readonly Fault[]; base: Site } | null {
  if (at === CALLS) return { truth: 'hog', among: GROUPS.voice, base: empty };
  if (at === LATER) { const truth = NEW[(m.seed + m.round) % NEW.length]; return { truth, among: (GROUPS.voice as readonly Fault[]).includes(truth) ? GROUPS.voice : GROUPS.none, base: other }; }
  return null;
}
export function bench(at: number, m: Pick<More, 'seed' | 'round'>): Site { const f = faultOf(at, m); return f ? FAULTS[f.truth].make(f.base) : empty; }

/** What an action shows besides its result. */
const FOUND: Partial<Record<Do['do'], string[]>> = { roof: ['dish'], follow: ['box'], lens: ['lens'], label: ['lintel3'], log: ['admin', 'doors'] };
export function step(at: number, m: More, s: Step): Result {
  if (s.act !== 'pc') return common(at, m, s);
  const a = s.a, r = act(m.pc, a); if (r.no) return { m, say: r.no, bad: true };
  const x: More = { ...m, pc: r.pc, did: [...m.did, a], saw: [...m.saw, seen(a, r)] }, say = r.say ?? '', ids = a.do === 'list' && at === CALLS && m.pc.calls.hog ? ['tuesday'] : FOUND[a.do];
  if (ids) return gain(ids, x, [say, ...ids.map(text)].join(' '));
  return { m: x, say, bad: a.do === 'ferry' ? !arrival(r.pc.aps).good : a.do === 'month' ? !month(r.pc.line).good : a.do === 'plugin' ? !['good', 'crossed'].includes(cable(r.pc.cable)) : a.do === 'call' ? calls(r.pc.calls) !== 'good' : a.do === 'stranger' ? !stranger(r.pc.lock).out : a.do === 'joins' ? !joins(r.pc.lock).good : a.do === 'night' ? !night(r.pc.gate).good : false };
}

const CHANGE: Do['do'][] = ['ap', 'line', 'mast', 'cut', 'crimp', 'channel', 'nearer', 'recable', 'unplug', 'first', 'street', 'key', 'mode', 'allow', 'pool', 'lock', 'gate', 'door'];
/** Whether this was done since the last change. */
export const tried = (m: More, what: Do['do']) => m.did.slice(m.did.findLastIndex((a) => CHANGE.includes(a.do)) + 1).some((a) => a.do === what);
/** What is still to do at the bench. Empty when the work is done. */
export function wanted(at: number, m: More): string {
  const s = m.pc, has = (e: string) => m.ev.includes(e);
  if (at === VOICES) return !arrival(s.aps).good || !tried(m, 'ferry') ? 'The ferry has to come in once without trouble.' : '';
  if (at === SHORE) return !has('dish') ? 'You have not looked round the gallery yet.' : !month(s.line).good || !tried(m, 'month') ? 'A whole month has to go by without a complaint.' : '';
  if (at === WALL) return cable(s.cable) !== 'good' || !tried(m, 'plugin') ? 'The antenna’s cable has to run at full speed, with the wires in order.' : !s.cable.found ? 'The antenna is connected. But where does the grey cable from the lamp room go?' : !has('lens') ? 'You found the lower end of the grey cable. See what hangs on the upper one.' : '';
  if (at === CALLS || at === LATER) return calls(s.calls) !== 'good' || !tried(m, 'call') ? 'You have to be able to ring Pell, and to understand every word.' : '';
  if (at === LOCK) return !has('lintel3') ? 'You have not read the label on the box yet.' : !stranger(s.lock).out || !tried(m, 'stranger') ? 'The stranger on the quay must not get in.' : !joins(s.lock).good || !tried(m, 'joins') ? 'The old tablet and the new telephone both have to get in.' : '';
  if (at === GATE) return !has('admin') ? 'You have not read the router’s diary yet.' : !night(s.gate).good || !tried(m, 'night') ? 'One night has to go by in which nobody gets in.' : '';
  return '';
}

/** What to do next, for the first chapter only. `key` names the button. */
export function next(m: More): { key: string; text: string; why: string } | null {
  const { a, b } = m.pc.aps, x = a!;
  if (!m.did.some((d) => d.do === 'ferry')) return { key: 'do:ferry', text: 'Let the ferry come in, and watch', why: 'See the trouble for yourself before you change anything.' };
  if (!m.did.some((d) => d.do === 'walk')) return { key: 'walk:office', text: 'Measure the air in the ticket office', why: 'A Wi-Fi analyser lists every network that it hears. dBm says how loud it is, and a number nearer to zero is louder: -50 is loud, and -80 is a whisper.' };
  if (x.band !== '2.4') return { key: 'a:band:2.4', text: 'Set access point one back to 2.4 GHz', why: 'The till is old and knows nothing else.' };
  if (!['hall', 'tower'].includes(x.room)) return { key: 'a:room:hall', text: 'Hang access point one in the exhibition hall', why: 'It sits in a cupboard behind a thick stone wall. In the middle of the house it reaches the till on one side, and the tower on the other.' };
  if (x.width !== 20) return { key: 'a:width:20', text: 'Make access point one narrower: 20 MHz', why: 'A wide channel carries more, but on 2.4 GHz it takes half of the band, and runs into every neighbour.' };
  if (x.ch !== 11) return { key: 'a:ch:11', text: 'Move access point one to channel 11', why: 'Only channels 1, 6 and 11 keep out of each other’s way. The café, the pilots and a stranger are on 6, and the ferry brings its own network on 1.' };
  if (!b) return m.did.findLastIndex((d) => d.do === 'ferry') < m.did.findLastIndex((d) => d.do === 'ap') ? { key: 'do:ferry', text: 'Let the ferry come in again', why: 'Look at what has become better, and what has not.' } : { key: 'b:room:hall', text: 'Hang access point two in the exhibition hall as well', why: 'The till works now. But forty telephones need more room than 2.4 GHz has. The second point will send on 5 GHz, where there is plenty.' };
  if (b.band !== '5') return { key: 'b:band:5', text: 'Set access point two to 5 GHz', why: 'The telephones all know that band, and it has many more channels.' };
  if (!fares(m.pc.aps, 'phones').ok) return b.ch === 124 ? { key: 'b:ch:36', text: 'Move access point two to channel 36', why: 'This channel belongs to the weather radar first. Wi-Fi has to make way for it.' } : { key: 'b:room:hall', text: 'Hang access point two in the exhibition hall', why: '5 GHz is quick, but stone stops it. It has to be in the same room as the telephones.' };
  return !tried(m, 'ferry') ? { key: 'do:ferry', text: 'Let the ferry come in', why: 'Forty telephones at once. This is the test that counts.' } : null;
}
/** What was done, in a few words, for the list in the report. */
export function told(a: Do): string {
  switch (a.do) {
    case 'call': return 'You rang Pell.'; case 'look': return 'You read the screen of the telephone.'; case 'join': return 'You tried to join with your own laptop.'; case 'ping': return `You measured the delay ${a.from === 'air' ? 'over Wi-Fi' : 'with a cable'}, to ${a.to === 'router' ? 'the router' : 'the world outside'}.`;
    case 'speed': return 'You tested the speed with a cable.'; case 'air': return 'You held the analyser beside the telephone.'; case 'list': return 'You read who uses the line.'; case 'diary': return 'You read the router’s diary.'; case 'channel': return `You moved the network to channel ${a.to}.`; case 'nearer': return 'You hung up the access point near the telephone.';
    case 'recable': return 'You replaced the cable of the access point.'; case 'unplug': return 'You unplugged the busiest machine.'; case 'first': return 'You changed what goes first on the line.'; case 'street': return 'You rang the internet company.'; case 'key': return 'You typed in the password again.'; case 'mode': return 'You changed which locks the network takes.'; case 'allow': return 'You changed the list of allowed devices.'; case 'pool': return 'You gave the router more addresses.';
    default: return 'You tried something.';
  }
}
const rules = longCase<Site, Do, Fault, More>({
  id: ID, data, faults: FAULTS, replay, left, telling, faultOf, bench, told, extra: {},
  /** An observation after a change was made says so, because the setting matters as much as the result. */
  setting: (_, m, i) => { const n = m.did.slice(0, i).filter((a) => CHANGE.includes(a.do)).length; return n ? ` This was after your ${n === 1 ? 'first change' : `${n} changes`}.` : ''; },
  valid: ({ pc: s }) => !!s.aps && [s.aps.a, s.aps.b].every((p) => !p || p.room in ROOMS) && !!s.line && s.line.kind in LINES && !!s.cable && Object.keys(ENDS).every((e) => s.cable[e as 'top'] === null || Array.isArray(s.cable[e as 'top'])) && !!s.calls && Array.isArray(s.calls.near) && !!s.lock && s.lock.sec in SECS && s.lock.pass in PASSES && !!s.gate && Array.isArray(s.gate.doors),
});
export const { chapters, findings, people, report, begin, gain, text, common, notes, judge, ruledOut, judgeSection, finish, openReading } = rules;
