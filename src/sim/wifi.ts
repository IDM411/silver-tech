/** Wi-Fi in an old building, the line that leads out of it, its cables, its locks and its router. Plain values in and out. No story. */
import { compare } from './faults';

/* ---------- radio ---------- */

export type Spot = readonly [x: number, y: number, up?: number];
export type Band = '2.4' | '5';
export interface Ap { room: Room; band: Band; ch: number; width: number }
export type Room = 'cupboard' | 'kitchen' | 'office' | 'hall' | 'tower' | 'lamp';
/** Metres on the plan. The lamp room is twelve metres up. */
export const ROOMS: Record<Room, { name: string; at: Spot }> = {
  cupboard: { name: 'The cupboard', at: [5.5, 12] }, kitchen: { name: 'The kitchen', at: [5.5, 6] }, office: { name: 'The ticket office', at: [11.5, 6] },
  hall: { name: 'The exhibition hall', at: [18.5, 8] }, tower: { name: 'The foot of the tower', at: [28, 9] }, lamp: { name: 'The lamp room', at: [28, 9, 12] },
};
/** Walls as lines. Stone swallows much more than wood, and 5 GHz suffers more than 2.4 GHz. */
export const WALLS: { from: [number, number]; to: [number, number]; of: 'stone' | 'wood' }[] = ([
  [2, 3, 23, 3, 'stone'], [2, 15, 23, 15, 'stone'], [2, 3, 2, 15, 'stone'], [23, 3, 23, 7.5, 'stone'], [23, 11, 23, 15, 'stone'], [9, 3, 9, 15, 'stone'], [2, 9, 9, 9, 'wood'], [14, 3, 14, 15, 'wood'],
  [24.5, 5.5, 24.5, 7.5, 'stone'], [24.5, 11, 24.5, 12.5, 'stone'], [24.5, 5.5, 31.5, 5.5, 'stone'], [31.5, 5.5, 31.5, 12.5, 'stone'], [24.5, 12.5, 31.5, 12.5, 'stone'],
] as const).map(([a, b, c, d, of]) => ({ from: [a, b], to: [c, d], of }));
const LOSS = { stone: { '2.4': 10, '5': 18 }, wood: { '2.4': 4, '5': 5 } }, FLOORS = { '2.4': 12, '5': 20 };
const side = (a: Spot | [number, number], b: Spot | [number, number], p: Spot | [number, number]) => Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
const crosses = (a: Spot, b: Spot, w: (typeof WALLS)[number]) => side(a, b, w.from) !== side(a, b, w.to) && side(w.from, w.to, a) !== side(w.from, w.to, b);
/** Received strength in dBm. Nearer to zero is stronger. */
export function strength(from: Spot, to: Spot, band: Band): number {
  const up = Math.abs((from[2] ?? 0) - (to[2] ?? 0)), d = Math.max(1, Math.hypot(from[0] - to[0], from[1] - to[1], up));
  return Math.round(20 - (band === '5' ? 47 : 40) - 28 * Math.log10(d) - WALLS.filter((w) => crosses(from, to, w)).reduce((n, w) => n + LOSS[w.of][band], 0) - (up ? FLOORS[band] : 0));
}
/** Good enough to work with, and just loud enough to disturb. */
export const GOOD = -67, HEARD = -80;
export const CHANNELS: Record<Band, number[]> = { '2.4': [1, 3, 6, 9, 11], '5': [36, 44, 124, 149] }, WIDTHS: Record<Band, number[]> = { '2.4': [20, 40], '5': [20, 40, 80] };
/** The piece of the band that a channel really covers, in MHz. */
export function covers({ band, ch, width }: Pick<Ap, 'band' | 'ch' | 'width'>): [number, number] {
  if (band === '2.4') { const mid = 2407 + 5 * ch; return width === 20 ? [mid - 10, mid + 10] : ch > 6 ? [mid - 30, mid + 10] : [mid - 10, mid + 30]; }
  const first = ch >= 149 ? 149 : ch >= 100 ? 100 : 36, block = (width / 20) * 4, low = first + Math.floor((ch - first) / block) * block; return [5000 + 5 * low - 10, 5000 + 5 * low - 10 + width];
}
type Tuned = Pick<Ap, 'band' | 'ch' | 'width'>;
export const overlap = (a: Tuned, b: Tuned) => { const [p, q] = covers(a), [r, s] = covers(b); return a.band === b.band && p < s && r < q; };
export interface Net extends Tuned { name: string; at: Spot }
/** What the neighbours send while the ferry lies at the quay. */
export const NEIGHBOURS: Net[] = [
  { name: 'Harbour-Cafe', at: [3, 19.5], band: '2.4', ch: 6, width: 20 }, { name: 'Pilot-House', at: [14, 20], band: '2.4', ch: 6, width: 20 },
  { name: 'LINTEL-3', at: [3, 14], band: '2.4', ch: 6, width: 20 }, { name: 'Ferry-Guest', at: [22, 19.5], band: '2.4', ch: 1, width: 20 },
];
export interface Line { ok: boolean; text: string; /** Neither good nor bad. */ aside?: boolean }
export type Client = 'till' | 'phones' | 'tablet';
export const CLIENTS: Record<Client, { name: string; at: Spot; bands: Band[] }> = {
  till: { name: 'The till', at: [11.5, 12], bands: ['2.4'] }, phones: { name: 'Forty telephones', at: [18.5, 12], bands: ['2.4', '5'] }, tablet: { name: 'The keeper’s tablet', at: [28, 9, 12], bands: ['2.4', '5'] },
};
export type Aps = Record<'a' | 'b', Ap | null>;
const mine = (aps: Aps) => [aps.a, aps.b].filter((x) => !!x);
/** How one device gets on while the ferry is in. */
export function fares(aps: Aps, who: Client): Line {
  const c = CLIENTS[who], on = mine(aps).filter((p) => c.bands.includes(p.band)).map((p) => ({ p, dbm: strength(ROOMS[p.room].at, c.at, p.band) })).sort((x, y) => y.dbm - x.dbm);
  const best = on.find((x) => x.p.band === '5' && x.dbm >= GOOD) ?? on[0], bad = (text: string): Line => ({ ok: false, text: `${c.name}: ${text}` });
  if (!best) return bad('it sees no network at all. It is old, and it only knows 2.4 GHz.');
  const { p, dbm } = best;
  if (dbm < GOOD) return bad(`the signal is too weak (${dbm} dBm). It comes and goes.`);
  if (who === 'phones' && p.band === '2.4') return bad('they all joined, and now they wait for each other. 2.4 GHz has too little room for so many.');
  if (p.band === '5' && p.ch === 124) return bad('it worked for a moment. Then the access point heard the weather radar on the hill, and had to leave this channel.');
  const own = mine(aps).find((x) => x !== p && overlap(x, p) && strength(ROOMS[x.room].at, c.at, x.band) >= HEARD); if (own) return bad('your own two access points use the same piece of the air, and they wait for each other.');
  const loud = NEIGHBOURS.filter((x) => overlap(x, p) && strength(x.at, c.at, x.band) >= HEARD); if (loud.length) return bad(`the signal is strong (${dbm} dBm), but the air is shared with ${loud.map((x) => x.name).join(' and ')}. Everybody waits for everybody.`);
  return { ok: true, text: `${c.name}: quick and steady, on channel ${p.ch} (${dbm} dBm).` };
}
export const arrival = (aps: Aps) => { const lines = (Object.keys(CLIENTS) as Client[]).map((c) => fares(aps, c)); return { good: lines.every((x) => x.ok), lines }; };
/** What the analyser lists in one room, the strongest first. */
export function analyse(aps: Aps, room: Room): string {
  const at = ROOMS[room].at, all = [...mine(aps).map((p) => ({ name: 'MUSEUM', ...p, at: ROOMS[p.room].at })), ...NEIGHBOURS].map((n) => ({ ...n, dbm: strength(n.at, at, n.band) })).filter((n) => n.dbm >= -90).sort((a, b) => b.dbm - a.dbm);
  return `${ROOMS[room].name}. ${all.length ? all.map((n) => `${n.name}: ${n.band} GHz, channel ${n.ch}, ${n.dbm} dBm`).join('. ') : 'Nothing but silence'}.`;
}

/* ---------- the line to the shore ---------- */

export type Kind = 'dsl' | 'fibre' | 'sat' | 'low' | 'cell' | 'cellfree' | 'wisp';
export type Mast = 'yard' | 'gallery';
export const LINES: Record<Kind, { name: string; what: string; month: number; air: boolean }> = {
  dsl: { name: 'DSL', what: 'over the old telephone wire', month: 30, air: false }, fibre: { name: 'Fibre', what: 'a new cable of glass', month: 40, air: false },
  sat: { name: 'Satellite, high up', what: 'one that stands still, 36,000 km away', month: 50, air: true }, low: { name: 'Satellites, low down', what: 'many that fly past, 550 km away', month: 85, air: true },
  cell: { name: 'Mobile network, 50 GB', what: 'with an antenna of your own', month: 25, air: true }, cellfree: { name: 'Mobile network, no limit', what: 'with an antenna of your own', month: 55, air: true },
  wisp: { name: 'Wireless from a tower (WISP)', what: 'a dish that looks at the church tower, 2 km away', month: 45, air: true },
};
/** Megabits down and up, milliseconds there and back. Nothing at all when there is no link. */
export function link({ kind, mast }: Site['line']): { down: number; up: number; ms: number } | null {
  const high = mast === 'gallery';
  return { dsl: { down: 3, up: 0.5, ms: 45 }, fibre: null, sat: { down: 80, up: 5, ms: 620 }, low: { down: 120, up: 15, ms: 35 }, cell: high ? { down: 45, up: 9, ms: 50 } : { down: 2, up: 0.3, ms: 180 }, cellfree: high ? { down: 45, up: 9, ms: 50 } : { down: 2, up: 0.3, ms: 180 }, wisp: high ? { down: 50, up: 20, ms: 14 } : null }[kind];
}
export function month(l: Site['line']): { good: boolean; lines: Line[] } {
  const k = link(l), cost = LINES[l.kind].month; if (!k) return { good: false, lines: [{ ok: false, text: l.kind === 'fibre' ? 'The glass ends at the harbour café. To dig the last 600 metres through rock would cost 41,000.' : 'There is no link. From the yard the dish looks at the museum’s own roof, and not at the church tower.' }] };
  const lines: Line[] = [
    k.down >= 5 ? { ok: true, text: 'Tickets, cards and the audio guide work, also on a Sunday.' } : { ok: false, text: 'On a Sunday the audio guide stops in the middle of a sentence. The line is too narrow for everybody.' },
    k.ms <= 300 ? { ok: true, text: `Telephone calls sound natural. An answer needs ${k.ms} milliseconds there and back.` } : { ok: false, text: `On the telephone, both people begin to speak at once, all the time. Every word needs ${k.ms} milliseconds there and back.` },
    k.up < 3 ? { ok: false, text: 'The harbour camera for the ferry company needs 3 Mb/s outward. Its picture stands still.' } : l.kind === 'cell' ? { ok: false, text: 'The harbour camera runs until the ninth of the month. Then the 50 GB are used up, and everything crawls.' } : { ok: true, text: 'The harbour camera for the ferry company runs day and night.' },
    cost <= 60 ? { ok: true, text: `It costs ${cost} a month. The museum has 60.` } : { ok: false, text: `It costs ${cost} a month. The museum has 60.` },
  ];
  return { good: lines.every((x) => x.ok), lines };
}

/* ---------- a cable with eight wires ---------- */

export const WIRES = { ow: 'white and orange', o: 'orange', gw: 'white and green', g: 'green', bw: 'white and blue', b: 'blue', nw: 'white and brown', n: 'brown' } as const;
export type Wire = keyof typeof WIRES;
export type End = 'top' | 'foot';
export const T568B: Wire[] = ['ow', 'o', 'gw', 'b', 'bw', 'g', 'nw', 'n'], T568A: Wire[] = ['gw', 'g', 'ow', 'b', 'bw', 'o', 'nw', 'n'];
/** Each pair side by side. It looks tidy, and it is wrong. */
export const TIDY: Wire[] = ['ow', 'o', 'gw', 'g', 'bw', 'b', 'nw', 'n'];
const PAIRS = [[0, 1], [2, 5], [3, 4], [6, 7]];
/** To which pin at the other end each pin leads. */
export const wired = (c: Site['cable']) => (c.top && c.foot ? c.top.map((w) => c.foot!.indexOf(w) + 1) : null);
export const twisted = (o: Wire[]) => PAIRS.every(([a, b]) => o[a][0] === o[b][0]);
export type State = 'loose' | 'crossed' | 'swapped' | 'split' | 'good';
export function cable(c: Site['cable']): State { const w = wired(c); if (!w) return 'loose'; if (!w.every((p, i) => p === i + 1)) return twisted(c.top!) && twisted(c.foot!) ? 'crossed' : 'swapped'; return twisted(c.top!) ? 'good' : 'split'; }
/** The grey cable among the thirty in the cupboard. */
export const GREY = 17;

/* ---------- a telephone that works over Wi-Fi ---------- */

export interface Calls { place: 'light' | 'boat'; ch: number; near: { name: string; ch: number; dbm: number }[]; far: boolean; loose: boolean; street: boolean; hog: boolean; first: boolean; key: boolean; only3: boolean; filter: boolean; pool: boolean }
export const PLACE = { light: { ssid: 'MUSEUM', router: '192.168.1.1', net: '192.168.1', own: 'Marlowe’s telephone', box: 'LS-BOX' }, boat: { ssid: 'LIFEBOAT', router: '10.20.0.1', net: '10.20.0', own: 'The station’s telephone', box: 'Old-Laptop' } } as const;
/** Why the telephone is not on the network, or null when it is. */
const shut = (c: Calls) => (!c.key ? 'key' : c.only3 ? 'mode' : c.filter ? 'filter' : c.pool ? 'pool' : null);
const jammed = (c: Calls) => c.near.some((n) => n.dbm > -70 && overlap({ band: '2.4', ch: n.ch, width: 20 }, { band: '2.4', ch: c.ch, width: 20 }));
export const calls = (c: Calls): 'none' | 'broken' | 'good' => (shut(c) ? 'none' : c.far || c.loose || !c.street || jammed(c) || (c.hog && !c.first) ? 'broken' : 'good');
/** Four answers, in milliseconds. */
export function ping(c: Calls, from: 'air' | 'wire', to: 'router' | 'out'): string {
  if (from === 'air' && shut(c)) return 'Nothing. It is not on the network.';
  const out = !c.street ? '24, 371, no answer, 290' : c.hog ? '21, 388, 45, 402' : '19, 20, 19, 21';
  if (from === 'air' && c.loose) return to === 'router' ? '3, no answer, no answer, 3' : '22, no answer, no answer, 23';
  if (from === 'air' && c.far) return to === 'router' ? '96, no answer, 210, 64' : '118, no answer, 233, 86';
  if (from === 'air' && jammed(c)) return to === 'router' ? '4, 290, 38, 177' : '23, 311, 59, 196';
  return to === 'router' ? (from === 'wire' ? '1, 1, 1, 1' : '3, 4, 3, 3') : out;
}

/* ---------- locks ---------- */

export type Sec = 'open' | 'wep' | 'tkip' | 'wpa2' | 'mixed' | 'wpa3' | 'radius';
export const SECS: Record<Sec, string> = { open: 'None (open)', wep: 'WEP', tkip: 'WPA with TKIP', wpa2: 'WPA2-Personal with AES', mixed: 'WPA2 and WPA3, both (AES)', wpa3: 'WPA3-Personal only', radius: 'WPA3-Enterprise (asks a RADIUS server)' };
export type Pass = 'name' | 'word' | 'long';
export const PASSES: Record<Pass, string> = { name: 'lighthouse', word: 'seagull7', long: 'cormorant-kettle-ninety-brass' };
export interface Lock { hidden: boolean; sec: Sec; pass: Pass; wps: boolean }
const PIN: Sec[] = ['tkip', 'wpa2', 'mixed'];
/** A stranger on the quay with a laptop and an afternoon. */
export function stranger({ hidden, sec, pass, wps }: Lock): { out: boolean; lines: Line[] } {
  const lines: Line[] = [hidden ? { ok: true, aside: true, text: 'The name is not in the list. But your own tablet calls it out while it looks for the network, and the laptop hears that within a minute. Hiding helps nobody.' } : { ok: true, aside: true, text: 'The name is in the list. That does no harm.' }];
  if (sec === 'open') lines.push({ ok: false, text: 'There is no lock. The stranger is in, and can read along with everything that is not encrypted by itself.' });
  else if (sec === 'wep') lines.push({ ok: false, text: 'WEP repeats itself. After a few minutes of listening the laptop has worked out the key, however long it is.' });
  else if (sec === 'radius') lines.push({ ok: true, text: 'Nobody gets in without a name and a password of their own.' });
  else {
    if (pass === 'name') lines.push({ ok: false, text: 'The stranger looks up at the building and types “lighthouse”. It works.' });
    else if (sec === 'wpa3') lines.push({ ok: true, text: 'The laptop records how your telephone signs in, but nothing in it helps with guessing. Every guess has to be made here, at the network, one after the other.' });
    else if (pass === 'word') lines.push({ ok: false, text: 'The laptop records how your tablet signs in, and goes home with it. There it tries millions of words a second. “seagull7” is found before supper.' });
    else lines.push({ ok: true, text: 'The laptop records how your tablet signs in, and tries words all week. Four words in a row that nobody has ever said are too many to guess.' });
    if (sec === 'tkip') lines.push({ ok: false, text: 'TKIP was a stopgap for old machines. It has known holes, and has been retired for many years.' });
    if (wps && PIN.includes(sec)) lines.push({ ok: false, text: 'WPS is on. It lets people in with a PIN of eight digits, checks it in two halves, and this router never stops a guesser. By evening the stranger is in, whatever the password is.' });
  }
  return { out: lines.every((x) => x.ok), lines };
}
/** The tablet of 2016 and the telephone of last year. */
export function joins({ sec }: Lock): { good: boolean; lines: Line[] } {
  const tablet = ['open', 'wep', 'tkip', 'wpa2', 'mixed'].includes(sec), phone = !['wep', 'radius'].includes(sec), none = 'There is no RADIUS server in this house that could check a name.';
  const lines: Line[] = [{ ok: tablet, text: tablet ? 'The old tablet joins.' : sec === 'radius' ? `The old tablet does not join. ${none}` : 'The old tablet does not join. It was made before WPA3.' }, { ok: phone, text: phone ? `The new telephone joins${sec === 'open' || sec === 'tkip' ? ', and warns: weak security' : ''}.` : sec === 'radius' ? `The new telephone does not join. ${none}` : 'The new telephone does not join. It no longer accepts WEP.' }];
  return { good: tablet && phone, lines };
}

/* ---------- the router ---------- */

export interface Gate { own: boolean; fresh: boolean; far: boolean; upnp: boolean; guest: boolean; page: 'inside' | 'screened'; doors: number[] }
export const PORTS: Record<number, { name: string; does: string }> = {
  443: { name: 'Tide page', does: 'The museum’s page with the tides. The whole harbour reads it.' }, 445: { name: 'Shared folders', does: 'Opened by a program on the till.' }, 3389: { name: 'Screen of the till', does: 'Opened by a program on the till.' },
  8080: { name: 'Old picture frame', does: 'Opened by a picture frame that broke last year.' }, 37777: { name: 'LS-BOX', does: 'Opened by the box behind the paint tins.' },
};
/** One night with these settings. Strangers try every router in the world, all the time. */
export function night(g: Gate): { good: boolean; lines: Line[] } {
  const back = g.upnp, open = [...new Set([...g.doors, ...(back ? [37777] : [])])].sort((a, b) => a - b), lines: Line[] = [
    g.doors.includes(443) ? { ok: true, text: 'The pilots read the tide page.' } : { ok: false, text: 'The pilots cannot open the tide page. It stands behind port 443, and that is shut.' },
    g.own ? { ok: true, text: 'A program tries the user “admin” with the password “admin”. The router says no.' } : g.far ? { ok: false, text: 'A program far away tries the user “admin” with the password “admin”. It is in, and changes what it likes.' } : { ok: false, text: 'A visitor types the address of the router, then “admin” and “admin”, and is in. This password is printed in every manual.' },
    ...(g.own && g.far ? [{ ok: false, text: 'The sign-in page of the router can be reached from the whole world. Guessers knock on it all night, and nobody here needs it from outside.' }] : []),
    g.fresh ? { ok: true, text: 'A program tries a hole that was mended last spring. It is mended here too.' } : { ok: false, text: 'A program tries a hole that was mended last spring. The router still has it, because nobody installed the new firmware.' },
    ...open.filter((p) => p !== 443).map((p) => ({ ok: false, text: p === 37777 && !g.doors.includes(37777) ? 'Port 37777 was shut, and at ten it is open again. The box asked for it by UPnP, and the router did not ask anybody.' : `Port ${p} stands open to the world (${PORTS[p].name}). Strangers knock there, and nobody can say who needs it.` })),
    g.guest ? { ok: true, text: 'The visitors have a network of their own. It leads to the internet and to nothing else.' } : { ok: false, text: 'A visitor’s telephone looks around in the Wi-Fi and finds the till. Visitors and money share one network.' },
    ...(g.doors.includes(443) ? [g.page === 'screened' ? { ok: true, text: 'Somebody gets into the old machine with the tide page. It stands alone between two doors, and there is nothing else to find.' } : { ok: false, text: 'Somebody gets into the old machine with the tide page, and from there walks straight on to the till.' }] : []),
  ];
  return { good: lines.every((x) => x.ok), lines };
}

/* ---------- everything together ---------- */

export interface Site { aps: Aps; line: { kind: Kind; mast: Mast }; cable: { top: Wire[] | null; foot: Wire[] | null; tone: boolean; found: boolean }; calls: Calls; lock: Lock; gate: Gate }
export type Do =
  | { do: 'ferry' | 'try' | 'month' | 'roof' | 'lamps' | 'plugin' | 'tone' | 'lens' | 'call' | 'look' | 'join' | 'speed' | 'air' | 'list' | 'diary' | 'pages' | 'nearer' | 'recable' | 'unplug' | 'first' | 'street' | 'key' | 'mode' | 'allow' | 'pool' | 'label' | 'stranger' | 'joins' | 'log' | 'night' }
  | { do: 'walk'; room: Room } | { do: 'ap'; id: 'a' | 'b'; set: Partial<Ap> } | { do: 'line'; kind: Kind } | { do: 'mast'; to: Mast }
  | { do: 'cut'; end: End } | { do: 'crimp'; end: End; order: Wire[] } | { do: 'probe'; from: number; to: number } | { do: 'follow'; n: number }
  | { do: 'ping'; from: 'air' | 'wire'; to: 'router' | 'out' } | { do: 'channel'; to: number }
  | { do: 'lock'; set: Partial<Lock> } | { do: 'gate'; set: Partial<Gate> } | { do: 'door'; port: number };
export interface Answer { pc: Site; no?: string; say?: string }
export const ENDS: Record<End, string> = { top: 'the end at the gallery', foot: 'the end in the cupboard' };

/** One action. Only what was asked for changes. */
export function act(s: Site, a: Do): Answer {
  const no = (why: string): Answer => ({ pc: s, no: why }), tell = (say: string): Answer => ({ pc: s, say }), c = s.calls, P = PLACE[c.place], call = (x: Partial<Calls>, say: string): Answer => ({ pc: { ...s, calls: { ...c, ...x } }, say });
  switch (a.do) {
    case 'walk': return tell(analyse(s.aps, a.room));
    case 'ferry': return tell(arrival(s.aps).lines.map((x) => x.text).join(' '));
    case 'ap': {
      const was = s.aps[a.id], x: Ap = { ...(was ?? { room: 'cupboard', band: '5', ch: 36, width: 80 }), ...a.set };
      if (a.set.band && a.set.band !== was?.band) { x.ch = a.set.band === '5' ? 36 : 6; x.width = a.set.band === '5' ? 80 : 20; }
      const name = `Access point ${a.id === 'a' ? 'one' : 'two'}`;
      return { pc: { ...s, aps: { ...s.aps, [a.id]: x } }, say: a.set.room ? `${name} hangs here now: ${ROOMS[x.room].name.toLowerCase()}.` : `${name} sends on ${x.band} GHz, channel ${x.ch}, ${x.width} MHz wide.${x.band === '2.4' && ![1, 6, 11].includes(x.ch) ? ' This channel lies between two others, and disturbs both.' : x.band === '2.4' && x.width === 40 ? ' That is half of the whole band.' : ''}` };
    }
    case 'line': { if (a.kind === s.line.kind) return no('That is the line you have.'); return { pc: { ...s, line: { ...s.line, kind: a.kind } }, say: a.kind === 'dsl' ? 'Six kilometres of copper lead to the telephone exchange. You scrape the paint off the old socket, and the modem blinks.' : a.kind === 'fibre' ? 'You ask for an offer. Nothing is built yet.' : `You borrow the equipment for a day and set it up in the ${s.line.mast}.`.replace('in the gallery', 'on the gallery') }; }
    case 'mast': if (a.to === s.line.mast) return no('It stands there already.'); return { pc: { ...s, line: { ...s.line, mast: a.to } }, say: a.to === 'gallery' ? 'You carry it up 196 steps and fix it to the rail. From here you see the church tower, the town and the whole sky.' : 'You set it up in the yard. The sky is free, but the museum’s roof hides the town.' };
    case 'try': { const k = link(s.line); return tell(k ? `Down ${k.down} Mb/s, up ${k.up} Mb/s. An answer takes ${k.ms} milliseconds there and back.` : s.line.kind === 'fibre' ? 'There is nothing to test. The glass ends 600 metres away.' : 'No link. The dish does not see the tower.'); }
    case 'month': return tell(month(s.line).lines.map((x) => x.text).join(' '));
    case 'roof': return tell('You walk once round the gallery.');
    case 'cut': if (!s.cable[a.end]) return no('This end is bare already. The eight wires stand out of it.'); return { pc: { ...s, cable: { ...s.cable, [a.end]: null } }, say: `You cut the plug off at ${ENDS[a.end]} and strip two centimetres of the grey skin. Eight thin wires come out, twisted in pairs.` };
    case 'crimp': if (s.cable[a.end]) return no('There is a plug on this end already. Cut it off first.'); if (new Set(a.order).size !== 8) return no('The plug has eight places, and there are eight wires. Each goes in once.'); return { pc: { ...s, cable: { ...s.cable, [a.end]: a.order } }, say: `You push the eight wires into the plug at ${ENDS[a.end]} and squeeze the crimper. It clicks.` };
    case 'lamps': { const w = wired(s.cable); return tell(!w ? 'The tester has two halves, one for each end. One end of the cable has no plug.' : w.every((p, i) => p === i + 1) ? 'At your end the lamps light up in order: 1, 2, 3, 4, 5, 6, 7, 8. At the other end they do the same.' : `At your end the lamps light up in order. At the other end they come like this: ${w.join(', ')}.`); }
    case 'plugin': return tell({ loose: 'One end has no plug.', crossed: 'It works, at 1,000 Mb/s. Modern machines notice a crossed cable and sort it out by themselves. But the next person with a tester will be puzzled.', swapped: 'The lamp of the router stays dark. The wires do not end where they should.', split: 'The lamp of the router lights up! But the connection runs at 10 Mb/s instead of 1,000, and one piece in three has to be sent again.', good: 'The lamp lights up. The connection runs at 1,000 Mb/s, and nothing is lost.' }[cable(s.cable)]);
    case 'tone': return { pc: { ...s, cable: { ...s.cable, tone: true } }, say: 'In the lamp room you pull the grey cable out of the wall box and clip the tone generator to it. It sends a warbling note down the wire.' };
    case 'probe': { if (!s.cable.tone) return no('You hold the probe to the bundle. Silence. Nobody has put a tone on the cable upstairs.'); const d = GREY < a.from ? a.from - GREY : GREY > a.to ? GREY - a.to : 0, one = a.from === a.to; return tell(`${one ? `Cable ${a.from}` : `Cables ${a.from} to ${a.to}`}: ${d === 0 ? 'the probe warbles loudly.' : d <= 2 ? 'a faint warble. The tone leaks over from a cable close by.' : 'silence.'}`); }
    case 'follow': if (a.n !== GREY) return no(`You follow cable ${a.n} through the dust. It ends at ${['the doorbell', 'a smoke alarm', 'a lamp in the hall', 'a loudspeaker', 'the old fog horn'][a.n % 5]}.`); return { pc: { ...s, cable: { ...s.cable, found: true } }, say: 'You follow cable 17 along the shelf and behind the paint tins.' };
    case 'lens': return s.cable.found ? tell('You climb up again and follow the grey cable the other way. A small camera hangs on it.') : no('You do not know yet where this cable goes. Find its other end first.');
    case 'call': return tell({ none: `${P.own}: “No connection.” There is not even a tone.`, broken: 'You ring Pell. You hear every second word, and then three at once.', good: 'You ring Pell. Every word is clear. “You sound as if you were in the next room.”' }[calls(c)]);
    case 'look': return tell(`${P.own}. ${{ key: 'It sees the network and tries to join. “Could not connect.”', mode: 'It sees the network and tries to join. “Could not connect.”', filter: 'It sees the network and tries to join. “Could not connect.”', pool: 'Joined. Address 169.254.7.12. “No internet.”', ok: `Joined. Address ${P.net}.23. Signal ${c.far ? '-84' : '-55'} dBm.` }[shut(c) ?? 'ok']}`);
    case 'join': return tell(`You type the password from the label into your own new laptop. ${c.filter ? '“Could not connect.”' : c.pool ? 'It joins. Address 169.254.90.3. “No internet.”' : `It joins. Address ${P.net}.31.`}`);
    case 'ping': return tell(`${a.from === 'air' ? 'Over Wi-Fi, from where the telephone is' : 'With a cable, from a laptop at the router'}, to ${a.to === 'router' ? 'the router' : 'a server far outside'}. Milliseconds: ${ping(c, a.from, a.to)}.`);
    case 'speed': return tell(`With a cable at the router: ${!c.street ? '9 Mb/s down, 2 up' : c.hog ? '46 Mb/s down, 0.4 up' : '48 Mb/s down, 19 up'}.`);
    case 'pages': return tell('With a cable at the router: the newspaper opens at once. The page of the ferry company needs nine seconds. So that one page is slow, and not the line.');
    case 'air': return tell(`The analyser, beside the telephone. ${P.ssid}: channel ${c.ch}, ${c.far ? '-84' : '-55'} dBm.${c.near.map((n) => ` ${n.name}: channel ${n.ch}, ${n.dbm} dBm.`).join('')}`);
    case 'list': return tell(`The router’s list. ${c.hog ? `${P.box}: sending 19 Mb/s without a pause. ` : 'Nobody is sending much. '}${c.pool ? 'Addresses given out: 20 of 20.' : 'Addresses given out: 9 of 150.'}`);
    case 'diary': return tell(`The router’s diary of the last hour. ${!c.key ? '14 times: telephone refused, wrong password.' : c.only3 ? '14 times: telephone refused, it knows WPA2 and this network takes only WPA3.' : c.filter ? '14 times: telephone refused, not on the list of allowed devices.' : c.pool ? '14 times: no free address left to give.' : c.loose ? '31 times: port 2 (access point) down, port 2 up.' : 'Nothing unusual.'}`);
    case 'channel': return a.to === c.ch ? no('It uses this channel already.') : call({ ch: a.to }, `The access point sends on channel ${a.to} now.`);
    case 'nearer': return call({ far: false }, c.far ? 'You find the access point in the cellar, behind two stone walls, where somebody put it to have it out of the way. You hang it up in the same room as the telephone.' : 'The access point already hangs in the same room as the telephone.');
    case 'recable': return call({ loose: false }, c.loose ? 'You put a new cable between the access point and the router. The old plug had lost its little catch, and slid out with every draught.' : 'You put a new cable between the access point and the router. The old one was tight and whole.');
    case 'unplug': return c.hog ? call({ hog: false }, `You pull the plug of ${P.box}. Its lamp goes out.`) : no('Nothing in the list sends so much that it would be worth it.');
    case 'first': return call({ first: !c.first }, c.first ? 'The router treats everything alike again.' : 'You set quality of service (QoS) on the router. Voices go first now, and everything else waits behind them.');
    case 'street': return call({ street: true }, c.street ? 'You ring the internet company. They measure the line. “It is perfect, right up to your router.”' : 'You ring the internet company and read your numbers to them. “You are right. That is our side.” An hour later they have changed a card in the exchange.');
    case 'key': return call({ key: true }, `You type the password from the router’s label into the telephone again, letter by letter.`);
    case 'mode': return call({ only3: !c.only3 }, c.only3 ? 'The router takes WPA2 and WPA3 now.' : 'The router takes only WPA3 now.');
    case 'allow': return call({ filter: !c.filter }, c.filter ? 'You switch off the list of allowed devices. The password still keeps strangers out.' : 'You switch the list of allowed devices on. The telephone is not on it.');
    case 'pool': return call({ pool: false }, c.pool ? 'You let the router give out 150 addresses instead of 20.' : 'The router already has 150 addresses to give out, and most are free.');
    case 'label': return tell('You read the label on the box behind the paint tins.');
    case 'lock': return { pc: { ...s, lock: { ...s.lock, ...a.set } }, say: 'You save it on the practice network.' };
    case 'stranger': return tell(stranger(s.lock).lines.map((x) => x.text).join(' '));
    case 'joins': return tell(joins(s.lock).lines.map((x) => x.text).join(' '));
    case 'log': return tell('You open the diary of the router.');
    case 'gate': return { pc: { ...s, gate: { ...s.gate, ...a.set } }, say: a.set.fresh ? 'The router installs its new firmware and starts again. That takes four minutes.' : 'Saved. The router does it that way now.' };
    case 'door': { const on = s.gate.doors.includes(a.port); return { pc: { ...s, gate: { ...s.gate, doors: on ? s.gate.doors.filter((p) => p !== a.port) : [...s.gate.doors, a.port].sort((x, y) => x - y) } }, say: `Port ${a.port} is ${on ? 'shut' : 'open'} now.` }; }
    case 'night': return tell(night(s.gate).lines.map((x) => x.text).join(' '));
  }
}

const sound: Calls = { place: 'light', ch: 11, near: [{ name: 'Harbour-Cafe', ch: 6, dbm: -62 }], far: false, loose: false, street: true, hog: false, first: false, key: true, only3: false, filter: false, pool: false };
export const empty: Site = {
  aps: { a: { room: 'cupboard', band: '2.4', ch: 6, width: 40 }, b: null }, line: { kind: 'sat', mast: 'yard' }, cable: { top: TIDY, foot: null, tone: false, found: false }, calls: sound,
  lock: { hidden: true, sec: 'tkip', pass: 'name', wps: true }, gate: { own: false, fresh: false, far: true, upnp: true, guest: false, page: 'inside', doors: [443, 445, 3389, 8080, 37777] },
};
/** Another house by the water. */
export const other: Site = { ...empty, calls: { ...sound, place: 'boat', ch: 6, near: [{ name: 'Boatyard', ch: 1, dbm: -60 }] } };

export type Fault = 'hog' | 'crowded' | 'flap' | 'weak' | 'street' | 'key' | 'mode' | 'filter' | 'pool';
const on = (x: (c: Calls) => Partial<Calls>) => (s: Site): Site => ({ ...s, calls: { ...s.calls, ...x(s.calls) } });
export const FAULTS: Record<Fault, { name: string; make: (s: Site) => Site; was: string }> = {
  hog: { name: 'Something in the house fills the line', make: on(() => ({ hog: true })), was: 'One machine was sending without a pause, and it filled the whole way out. Every spoken word had to queue behind it, some for 20 milliseconds and some for 400. That is called jitter.' },
  crowded: { name: 'A neighbour’s Wi-Fi uses the same channel', make: on((c) => ({ near: [...c.near, { name: 'Holiday-Flat', ch: c.ch, dbm: -51 }] })), was: 'A new network next door used the same channel, and it was loud. The signal was strong the whole time, but both had to take turns.' },
  flap: { name: 'The access point keeps losing its cable', make: on(() => ({ loose: true })), was: 'The plug of the access point had lost its catch. The connection went down and came back, over and over. That is called port flapping.' },
  weak: { name: 'The telephone is too far from the access point', make: on(() => ({ far: true })), was: 'Somebody had put the access point in the cellar. Two stone walls lay between it and the telephone, and little was left of the signal.' },
  street: { name: 'The line outside the house is faulty', make: on(() => ({ street: false })), was: 'Everything in the house was in order. The line was bad on the internet company’s side, and the test with the cable proved it.' },
  key: { name: 'The telephone has the wrong password', make: on(() => ({ key: false })), was: 'The telephone still had an old password in its memory. It saw the network, knocked, and was turned away.' },
  mode: { name: 'The network only takes a lock that the telephone does not know', make: on(() => ({ only3: true })), was: 'Somebody had set the network to WPA3 only. That is the better lock, but the telephone is older than it.' },
  filter: { name: 'The router has a list of allowed devices', make: on(() => ({ filter: true })), was: 'Somebody had switched on a list of allowed devices (MAC filtering) and forgotten the telephone. Such a list is a nuisance for friends and hardly one for thieves, because these addresses can be copied.' },
  pool: { name: 'The router has no address left to give', make: on(() => ({ pool: true })), was: 'The router could give out 20 addresses, and all 20 were taken. The telephone joined, got none, and made one up.' },
};
/** Causes that look alike at first: the words break up, or the telephone has no connection at all. */
export const GROUPS = { voice: ['hog', 'crowded', 'flap', 'weak', 'street'], none: ['key', 'mode', 'filter', 'pool'] } as const satisfies Record<string, Fault[]>;
export const seen = (_: Do, r: Answer) => r.no ?? r.say ?? '';
export const { replay, left, telling } = compare<Site, Do, Fault>(act, seen, FAULTS);
