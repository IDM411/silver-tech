/** The rules of Case 005, The Switchboard. The network is in sim/lan.ts, and the words are in content/cases/switchboard. */
import caseData from '../content/cases/switchboard/case.yaml';
import { longCase, type Data, type More as Common, type Result as R, type Step as S0 } from './longcase';
import { BOXES, CABLES, cables, empty, evening, eye, FAULTS, GROUPS, left, mended, morning, other, page, portName, replay, sockets, seenBy, telling, whole, wifi, work, act, seen, type Do, type Fault, type Lan, type Service } from './sim/lan';

const data = caseData as Data;
export const practises = data.practises;
export const ID = 'book-005';
export const CABINET = 0, DESK = 1, LEDGER = 2, DIARIES = 3, DOORS = 4, CAFE = 5, DEED = 6, LATER = 7;
export type More = Common<Lan, Do>;
export type Step = S0<Do>;
export type Result = R<More>;

/** The faults that the last chapter can give. None of them was the answer to an earlier chapter. */
export const NEW: Fault[] = ['gateway', 'cable', 'names', 'service', 'proxy', 'clash', 'street'];
export function faultOf(at: number, m: Pick<More, 'seed' | 'round'>): { truth: Fault; among: readonly Fault[]; base: Lan } | null {
  if (at === DESK) return { truth: 'camport', among: GROUPS.noaddress, base: whole };
  if (at === LATER) { const truth = NEW[(m.seed + m.round) % NEW.length]; return { truth, among: (GROUPS.noaddress as readonly Fault[]).includes(truth) ? GROUPS.noaddress : GROUPS.nopage, base: other }; }
  return null;
}
export function bench(at: number, m: Pick<More, 'seed' | 'round'>): Lan { const f = faultOf(at, m); return f ? FAULTS[f.truth].make(f.base) : at === CABINET ? empty : whole; }

/** The machines in the cabinet room, for the chapter about what each of them does. */
export const HOSTS: Record<Service, { name: string; job: string; says: string; ev?: string }> = {
  mail: { name: 'Mail server', job: 'takes in letters and keeps them', says: 'It has kept 412 letters. None of them was opened last night.' },
  web: { name: 'Web server', job: 'hands out the pages of the exchange', says: 'It counted nine readers last night. They read the notices, and nothing else.' },
  files: { name: 'File server', job: 'keeps the shared folders', says: 'Nobody opened a folder between midnight and seven.' },
  print: { name: 'Print server', job: 'lines up what is to be printed', says: 'Nothing was printed last night.' },
  desk: { name: 'Message desk', job: 'holds the messages and the harbour warnings', says: '', ev: 'wiped' },
  syslog: { name: 'Syslog server', job: 'collects the diaries of the other machines', says: '', ev: 'syslog' },
  dhcp: { name: 'The Ledger', job: 'gives out addresses (DHCP) and knows the names (DNS)', says: '', ev: 'lease' },
  aaa: { name: 'Sign-in server', job: 'checks who may come in, and writes down who did (AAA)', says: '', ev: 'aaa' },
  time: { name: 'Time server', job: 'tells all machines what time it is (NTP)', says: '', ev: 'clock' },
  camera: { name: 'Camera at the back door', job: 'takes a picture when somebody moves', says: '', ev: 'camera' },
};
export function step(at: number, m: More, s: Step): Result {
  if (s.act !== 'pc') return common(at, m, s);
  const a = s.a, r = act(m.pc, a); if (r.no) return { m, say: r.no, bad: true };
  const x: More = { ...m, pc: r.pc, did: [...m.did, a], saw: [...m.saw, seen(a, r)] }, say = r.say ?? '';
  if (a.do === 'ask') { const h = HOSTS[a.host]; return h.ev ? gain([h.ev], x, `${h.name}. ${a.host === 'time' ? 'You compare its clock with the camera’s. ' : ''}${text(h.ev)}`) : { m: x, say: `${h.name}. ${h.says}` }; }
  if (a.do === 'letter') return gain(['letter'], x, say);
  if (a.do === 'opened') return gain(['opened'], x, `${say} ${text('opened')}`);
  const d = 'desk' in a ? a.desk : 'night';
  return { m: x, say, bad: a.do === 'browse' ? !page(r.pc, d).ok : a.do === 'morning' ? !morning(r.pc.zone).good : a.do === 'evening' ? !evening(r.pc).good : a.do === 'stranger' ? !seenBy(r.pc.lap).hidden : a.do === 'work' ? !work(r.pc.lap).ok : a.do === 'camera' ? eye(r.pc) !== 'ok' : a.do === 'wifi' ? wifi(r.pc) !== 'ok' : false };
}

const CHANGE: Do['do'][] = ['box', 'plug', 'inject', 'swap', 'net', 'start', 'call', 'conf', 'zone', 'door', 'remote', 'sync', 'lap'];
/** Whether something was tried since the last change. */
const tried = (m: More, ok: (a: Do) => boolean) => m.did.slice(m.did.findLastIndex((a) => CHANGE.includes(a.do)) + 1).some(ok);
const pageOn = (d: 'night' | 'day') => (a: Do) => a.do === 'browse' && a.desk === d;
/** What is still to do at the bench. Empty when the work is done. */
export function wanted(at: number, m: More): string {
  const l = m.pc;
  if (at === CABINET) {
    const loose = cables.filter((c) => !l.ports[c]).length; if (loose) return loose === 1 ? 'One cable still hangs loose.' : `${loose} cables still hang loose.`;
    if (!mended(l)) return 'Every cable has a socket, but not everything works yet. Try each thing.';
    return !tried(m, (a) => a.do === 'camera') || !tried(m, (a) => a.do === 'wifi') || !tried(m, pageOn('night')) ? 'Now see for yourself that it works: the camera, the wireless network, and a page on the night desk.' : '';
  }
  if (at === DESK || at === LATER) return !page(l, 'night').ok || !tried(m, pageOn('night')) ? 'The night desk has to open a page again.' : !page(l, 'day').ok ? 'The day desk has to work too.' : eye(l) !== 'ok' || wifi(l) !== 'ok' ? 'The night desk works. But something else in the cabinet has stopped.' : '';
  if (at === LEDGER) return !m.ev.includes('letter') ? 'You have not read the hidden lines of the letter yet.' : !morning(l.zone).good || !tried(m, (a) => a.do === 'morning') ? 'One morning has to go by without a complaint.' : '';
  if (at === DIARIES) { const n = ['syslog', 'lease', 'camera', 'clock'].filter((e) => !m.ev.includes(e)).length; return n ? 'The machines can still tell you more about that night.' : !l.synced ? 'The camera’s clock is still wrong for the next picture. Let it ask the time server.' : ''; }
  if (at === DOORS) return !evening(l).good || !tried(m, (a) => a.do === 'evening') ? 'One evening has to go by in which everybody can work and nobody can get in.' : '';
  if (at === CAFE) return !m.ev.includes('opened') ? 'You have not read yet who opened the folder.' : !seenBy(l.lap).hidden || !tried(m, (a) => a.do === 'stranger') ? 'Look from the next table. The laptop must not be seen.' : !work(l.lap).ok || !tried(m, (a) => a.do === 'work') ? 'Noor has to be able to open drive T:.' : '';
  return '';
}

/** What to do next, for the first chapter only. `key` names the button. */
export function next(m: More): { key: string; text: string; why: string } | null {
  const l = m.pc, put = (cable: keyof typeof CABLES, to: Parameters<typeof portName>[0], text: string, why: string) => (l.ports[cable] === to ? null : l.ports[cable] ? { key: `out:${cable}`, text: `Pull out this plug again: ${CABLES[cable].name}`, why: `It belongs somewhere else: ${portName(to)}.` } : { key: `put:${cable}:${to}`, text, why });
  const wrong = l.boxes.includes('dsl') ? 'dsl' : l.boxes.includes('plain') ? 'plain' : null;
  if (wrong) return { key: `box:${wrong}`, text: `Take this out again: ${BOXES[wrong].name}`, why: wrong === 'dsl' ? 'It is made for a telephone wire, and what comes out of the wall here is glass.' : 'It cannot send power through a cable, and the camera has no plug of its own.' };
  if (!l.boxes.includes('ont')) return { key: 'box:ont', text: 'Put the optical network terminal into the cabinet', why: 'The cable from the street is a glass fibre, and it carries light. This box turns the light into electricity.' };
  const a = put('street', 'ontin', 'Plug the fibre from the street into the glass socket', 'This is the city’s way in. Only this socket is made for glass.') ?? put('line', 'wan', 'Plug the cable from the fibre box into the router, socket WAN', 'WAN means the wide world outside. The router stands between it and the house, and decides what may pass.');
  if (a) return a;
  if (!l.boxes.includes('poe')) return { key: 'box:poe', text: 'Put the managed switch with PoE into the cabinet', why: 'A switch joins everything inside the house. This one can also send electricity through the cable. The camera on its pole has no other plug.' };
  return put('up', 's8', 'Plug the router into port 8 of the switch', 'Port 8 is marked for the router. Now everything on the switch has a way out.')
    ?? put('ledger', 's7', 'Plug the Ledger into port 7', 'This machine gives every computer its address. It needs no power from the cable, so a port without power will do.')
    ?? put('night', 's5', 'Plug the night desk into port 5', 'Ports 5 to 7 are for desks and machines that have a plug of their own.') ?? put('day', 's6', 'Plug the day desk into port 6', 'The same goes for this one.')
    ?? put('ap', 's3', 'Plug the access point into port 3', 'It makes the wireless network. It hangs on the ceiling, so it takes its power from the cable.') ?? put('cam', 's1', 'Plug the camera into port 1', 'Ports 1 and 2 are a network of their own for cameras (a VLAN). Nobody who opens a camera on the street can reach the desks.')
    ?? (!tried(m, (x) => x.do === 'camera') ? { key: 'do:camera', text: 'Look through the camera', why: 'A lamp that is lit only says that a cable is good. See whether the thing works.' } : !tried(m, (x) => x.do === 'wifi') ? { key: 'do:wifi', text: 'Join the wireless network with your telephone', why: 'This tests the access point.' } : !tried(m, pageOn('night')) ? { key: 'do:browse', text: 'Open a page on the night desk', why: 'This tests the whole way: switch, router, fibre box and street.' } : null);
}
/** What was done, in a few words, for the list in the report. */
export function told(a: Do): string {
  const d = 'desk' in a ? `the ${a.desk} desk` : '';
  switch (a.do) {
    case 'box': return `You used this box: ${BOXES[a.box].name}.`; case 'plug': return a.to ? `You plugged in: ${CABLES[a.cable].name}, ${portName(a.to)}.` : `You pulled out: ${CABLES[a.cable].name}.`; case 'inject': return 'You used the injector.'; case 'swap': return `You replaced: ${CABLES[a.cable].name}.`; case 'net': return `You changed the network of ${portName(a.port)}.`;
    case 'lamps': return 'You read the lamps of the cabinet.'; case 'camera': return 'You looked through the camera.'; case 'wifi': return 'You tried the wireless network.'; case 'ledger': return 'You looked at the Ledger.'; case 'start': return 'You started the program that gives out addresses.'; case 'call': return 'You rang the company that owns the fibre.';
    case 'ip': return `You read the address of ${d}.`; case 'ping': return `You asked ${a.to} for an answer, from ${d}.`; case 'name': return `You asked for a name on ${d}.`; case 'browse': return `You opened a page on ${d}.`; case 'conf': return `You changed the settings of ${d}.`;
    default: return 'You tried something.';
  }
}
/** An observation after a change was made says so, because the setting matters as much as the result. */
function setting(f: { truth: Fault; base: Lan }, m: More, i: number): string { const n = m.did.slice(0, i).filter((a) => CHANGE.includes(a.do)).length; void f; return n ? ` This was after your ${n === 1 ? 'first change' : `${n} changes`}.` : ''; }

const rules = longCase<Lan, Do, Fault, More>({
  id: ID, data, faults: FAULTS, replay, left, telling, faultOf, bench, told, setting, extra: {},
  closing: (at, m) => (at === DESK ? { ev: [...new Set([...m.ev, 'thread'])] } : {}),
  valid: ({ pc: l }) => [l.boxes, l.bad, l.cams, l.doors].every(Array.isArray) && l.boxes.every((b) => b in BOXES) && !!l.ports && Object.entries(l.ports).every(([c, p]) => c in CABLES && (['ontin', 'dslin', 'wan', ...sockets] as string[]).includes(p)) && !!l.conf?.night && !!l.conf?.day && !!l.plan && !!l.zone && !!l.lap,
  // The first version told the same topics in another order.
  moved: (at) => { const id = ['1201-2.1', '1201-2.3', '1201-2.4', '1201-2.5', '1201-2.6', '1202-1.7', 'deed'][at] ?? 'deed'; return data.chapters.findIndex((c) => c.id === id); },
});
export const { chapters, findings, people, report, begin, gain, text, common, notes, judge, ruledOut, judgeSection, finish, openReading } = rules;
