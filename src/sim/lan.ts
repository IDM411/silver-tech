/** A small office network: a cabinet with boxes and cables, two desks, and the services that they need. What anybody sees depends only on how it is set. Nothing here knows the story. */
import { compare } from './faults';
export type Box = 'ont' | 'dsl' | 'router' | 'poe' | 'plain';
export type Cable = 'street' | 'line' | 'up' | 'ledger' | 'night' | 'day' | 'cam' | 'ap';
export type Port = 'ontin' | 'dslin' | 'wan' | `s${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;
export type Desk = 'night' | 'day';
export type Service = 'mail' | 'web' | 'files' | 'print' | 'syslog' | 'dhcp' | 'aaa' | 'time' | 'desk' | 'camera';
export interface Conf { auto: boolean; ip: string; mask: string; gw: string; dns: string; /** A go-between for web pages. */ proxy: string }
export interface Zone { from: number; to: number; /** Numbers 1 to 49 are never given out. */ keep: boolean; printer: 'lease' | 'reserve' | 'hand'; mx: 'old' | 'mail' | 'number'; spf: 'none' | 'ours' | 'all' }
export interface Laptop { profile: 'private' | 'public'; share: boolean; wall: boolean; vpn: boolean; drive: string }
export interface Lan {
  boxes: Box[]; ports: Partial<Record<Cable, Port>>; /** The cable that has the injector in it. */ inj: Cable | null; /** Broken inside. */ bad: Cable[];
  /** Ports of the managed switch that belong to the camera network. */ cams: Port[];
  /** The program that gives out addresses is running. */ dhcp: boolean; /** The line in the street works. */ street: boolean;
  conf: Record<Desk, Conf>; /** The addresses of this house. */ plan: { net: string; gw: string; dns: string };
  zone: Zone; doors: number[]; remote: 'telnet' | 'ssh'; lap: Laptop; /** The camera asks the time server. */ synced: boolean;
}
export const BOXES: Record<Box, { name: string; look: string }> = {
  ont: { name: 'Optical network terminal (ONT)', look: 'A small white box. One socket is for a glass fibre, and one is for a network cable. It turns light into electricity and back.' },
  dsl: { name: 'DSL modem', look: 'It has a narrow telephone socket, and one socket for a network cable. It brings the internet in over an old copper telephone line.' },
  router: { name: 'Router', look: 'It joins two networks. “WAN” leads outside, and “LAN” leads into the house. Everything that leaves the house goes through it, and its firewall decides what may come in.' },
  poe: { name: 'Managed switch, 8 ports, PoE', look: '“802.3at. Power on ports 1 to 4.” A switch joins the things inside one house. This one can also send electricity through the cable, and you can tell each port which network it belongs to.' },
  plain: { name: 'Simple switch, 8 ports', look: 'It joins the things inside one house, and that is all it does. It sends no power, and there is nothing to set.' },
};
export const CABLES: Record<Cable, { name: string; from: string }> = {
  street: { name: 'Fibre from the street', from: 'the street' }, line: { name: 'Cable from the fibre box', from: 'the white fibre box' }, up: { name: 'Cable from the router’s LAN socket', from: 'the router' },
  ledger: { name: 'Cable from the Ledger', from: 'the Ledger' }, night: { name: 'Cable of the night desk', from: 'the night desk' }, day: { name: 'Cable of the day desk', from: 'the day desk' }, cam: { name: 'Cable of the camera', from: 'the camera' }, ap: { name: 'Cable of the access point', from: 'the access point' },
};
const all = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];
export const cables = all(CABLES), sockets = (['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'] as const);
export const portName = (p: Port) => (p === 'ontin' ? 'Glass socket of the fibre box' : p === 'dslin' ? 'Socket of the DSL modem' : p === 'wan' ? 'Router, socket WAN' : `Switch, port ${p.slice(1)}`);
const low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const SW = (l: Lan) => (l.boxes.includes('poe') ? 'poe' : l.boxes.includes('plain') ? 'plain' : null);
/** Which sockets exist now. */
export const open = (l: Lan): Port[] => [...(l.boxes.includes('ont') ? ['ontin' as const] : []), ...(l.boxes.includes('dsl') ? ['dslin' as const] : []), ...(l.boxes.includes('router') ? ['wan' as const] : []), ...(SW(l) ? sockets : [])];
export const label = (l: Lan, p: Port) => (SW(l) !== 'poe' || !p.startsWith('s') ? '' : p === 's8' ? 'router, all networks' : `${l.cams.includes(p) ? 'camera network' : 'office network'}${+p[1] <= 4 ? ', with power' : ''}`);

export type Do =
  | { do: 'box'; box: Box } | { do: 'plug'; cable: Cable; to: Port | null } | { do: 'inject' | 'swap'; cable: Cable } | { do: 'net'; port: Port }
  | { do: 'lamps' | 'camera' | 'wifi' | 'ledger' | 'start' | 'call' | 'morning' | 'scan' | 'listen' | 'evening' | 'remote' | 'sync' | 'stranger' | 'work' | 'letter' | 'opened' }
  | { do: 'ip' | 'name' | 'browse'; desk: Desk } | { do: 'ping'; desk: Desk; to: string } | { do: 'conf'; desk: Desk; conf: Conf }
  | { do: 'zone'; key: keyof Zone; to: string | number | boolean } | { do: 'door'; port: number } | { do: 'lap'; key: keyof Laptop; to: string | boolean } | { do: 'ask'; host: Service };
export interface Answer { pc: Lan; no?: string; say?: string }

/* ---------- what is joined to what ---------- */

export const lit = (l: Lan, c: Cable) => { const p = l.ports[c]; return !!p && open(l).includes(p) && !l.bad.includes(c); };
/** The network that a thing sits in, or nothing. */
export function lanOf(l: Lan, c: Cable): 'office' | 'camera' | null { const p = l.ports[c]; if (!lit(l, c) || !p!.startsWith('s')) return null; return SW(l) === 'poe' && l.cams.includes(p!) && p !== 's8' ? 'camera' : 'office'; }
const powered = (l: Lan, c: Cable) => lit(l, c) && (l.inj === c || (SW(l) === 'poe' && ['s1', 's2', 's3', 's4'].includes(l.ports[c]!)));
const router = (l: Lan) => l.boxes.includes('router') && lanOf(l, 'up') === 'office';
/** The router knows both networks only through port 8. A simple switch has one network, so there every port will do. */
const bridge = (l: Lan) => router(l) && (SW(l) === 'plain' || l.ports.up === 's8');
const outside = (l: Lan) => l.street && l.ports.street === 'ontin' && lit(l, 'street') && l.ports.line === 'wan' && lit(l, 'line');
const ledger = (l: Lan) => lanOf(l, 'ledger') === 'office';
export const eye = (l: Lan): 'dark' | 'lost' | 'ok' => (!powered(l, 'cam') ? 'dark' : ledger(l) && (lanOf(l, 'cam') === 'office' || bridge(l)) ? 'ok' : 'lost');
export const wifi = (l: Lan): 'dark' | 'lost' | 'ok' => (!powered(l, 'ap') ? 'dark' : lanOf(l, 'ap') === 'office' && ledger(l) && l.dhcp && router(l) && outside(l) ? 'ok' : 'lost');

const num = (ip: string) => { const b = ip.trim().split('.'); return b.length === 4 && b.every((x) => /^\d{1,3}$/.test(x) && +x < 256) ? b.reduce((n, x) => n * 256 + +x, 0) >>> 0 : null; };
export const isIp = (ip: string) => num(ip) !== null;
const isMask = (m: string) => { const n = num(m); return n !== null && n !== 0 && ((~n >>> 0) & ((~n >>> 0) + 1)) === 0; };
const same = (a: string, b: string, m: string) => ((num(a)! & num(m)!) >>> 0) === ((num(b)! & num(m)!) >>> 0);
const LAST: Record<Desk, string> = { night: '101', day: '102' }, OWN: Record<Desk, string> = { night: '169.254.18.4', day: '169.254.77.31' };
export interface Is { media: boolean; how: 'lease' | 'own' | 'hand' | 'double'; ip: string; mask: string; gw: string; dns: string }
/** The addresses that a desk ends up with. */
export function is(l: Lan, d: Desk): Is {
  const c = l.conf[d], own = { ip: OWN[d], mask: '255.255.0.0', gw: '', dns: '' };
  if (!lit(l, d)) return { media: false, how: 'own', ip: '', mask: '', gw: '', dns: '' };
  const net = lanOf(l, d);
  if (c.auto) return net === 'office' && ledger(l) && l.dhcp ? { media: true, how: 'lease', ip: `${l.plan.net}.${LAST[d]}`, mask: '255.255.255.0', gw: l.plan.gw, dns: l.plan.dns } : { media: true, how: 'own', ...own };
  const o = d === 'night' ? 'day' : 'night', taken = net === 'office' && ((c.ip === l.plan.gw && router(l)) || (c.ip === l.plan.dns && ledger(l)) || (lanOf(l, o) === 'office' && l.conf[o].auto && l.dhcp && ledger(l) && c.ip === `${l.plan.net}.${LAST[o]}`));
  return taken ? { media: true, how: 'double', ...own, gw: c.gw, dns: c.dns } : { media: true, how: 'hand', ip: c.ip, mask: c.mask, gw: c.gw, dns: c.dns };
}
export const CITY = { name: 'www.cityhall.example', ip: '203.0.113.80' }, PUBLIC_DNS = ['1.1.1.1', '8.8.8.8', '9.9.9.9'];
type Reach = 'ok' | 'failure' | 'nobody' | 'silence' | 'noway';
/** Whether a desk gets an answer from an address, and if not, how it fails. */
export function reach(l: Lan, d: Desk, to: string): Reach {
  const me = is(l, d), net = lanOf(l, d); if (to === '127.0.0.1') return 'ok'; if (!me.media) return 'failure';
  if (to === me.ip) return 'ok';
  const there = (ip: string) => net === 'office' && ((ip === l.plan.gw && router(l)) || (ip === l.plan.dns && ledger(l)) || (['night', 'day'] as const).some((o) => o !== d && lanOf(l, o) === 'office' && is(l, o).ip === ip));
  if (same(me.ip, to, me.mask)) return there(to) ? 'ok' : 'nobody';
  if (!me.gw || !isIp(me.gw) || !same(me.ip, me.gw, me.mask)) return 'failure';
  if (!there(me.gw)) return 'nobody'; if (me.gw !== l.plan.gw) return 'silence';
  if (to.startsWith(`${l.plan.net}.`)) return 'silence';
  return !outside(l) ? 'noway' : [CITY.ip, ...PUBLIC_DNS].includes(to) ? 'ok' : 'silence';
}
type Named = 'ok' | 'silence' | 'broken';
export function named(l: Lan, d: Desk): Named {
  const at = is(l, d).dns; if (!at || !isIp(at) || reach(l, d, at) !== 'ok') return 'silence';
  if (at === l.plan.dns) return outside(l) && router(l) ? 'ok' : 'broken';
  return PUBLIC_DNS.includes(at) ? 'ok' : 'silence';
}
/** Opens a page of the city on a desk. */
export function page(l: Lan, d: Desk): { ok: boolean; say: string } {
  const bad = (why: string) => ({ ok: false, say: `The browser says: “This site can’t be reached. ${why}”` }), c = l.conf[d];
  if (!is(l, d).media) return bad('You are not connected to a network.');
  if (c.proxy) return { ok: false, say: `The browser says: “There is something wrong with the proxy server, or the address is incorrect.” In small letters it adds: “${c.proxy}”.` };
  const n = named(l, d); if (n !== 'ok') return bad(`${CITY.name}’s server IP address could not be found.`);
  return reach(l, d, CITY.ip) === 'ok' ? { ok: true, say: 'The page of the city hall opens, with the mayor’s photograph on it.' } : bad(`${CITY.name} took too long to respond.`);
}

/* ---------- actions ---------- */

const ping = (l: Lan, d: Desk, to: string) => {
  const me = is(l, d).ip, x = reach(l, d, to), line = { ok: `Reply from ${to}: bytes=32 time<1ms TTL=${to === CITY.ip ? 54 : 64}`, failure: 'PING: transmit failed. General failure.', nobody: `Reply from ${me}: Destination host unreachable.`, silence: 'Request timed out.', noway: `Reply from ${l.plan.gw}: Destination net unreachable.` }[x];
  return `${line} ${{ ok: 'An answer came back.', failure: 'The computer does not even know where to send the question.', nobody: 'It asked in its own network who has this address, and nobody spoke up.', silence: 'The question went out, and nothing came back.', noway: 'The router answered, and it says that it knows no way there.' }[x]}`;
};
const NOTPOE = 'It looks dead. No lamp is on, because it gets no power. It has no plug for the wall either: the electricity has to come through its network cable.';
const deskName = { night: 'night desk', day: 'day desk' };

export function act(l: Lan, a: Do): Answer {
  const no = (t: string): Answer => ({ pc: l, no: t }), yes = (x: Partial<Lan>, say: string): Answer => ({ pc: { ...l, ...x }, say }), tell = (say: string): Answer => ({ pc: l, say });
  switch (a.do) {
    case 'box': {
      const b = a.box, inn = l.boxes.includes(b), rival = { ont: 'dsl', dsl: 'ont', poe: 'plain', plain: 'poe', router: null }[b] as Box | null;
      if (!inn && rival && l.boxes.includes(rival)) return no(`There is only one place for this, and the ${BOXES[rival].name.replace(/^M|^S/, (x) => x.toLowerCase())} is in it. Take that out first.`);
      if (!inn) return yes({ boxes: [...l.boxes, b] }, `${BOXES[b].name}: screwed into the cabinet, and its power plug is in. ${BOXES[b].look}`);
      const gone = (p: Port) => (b === 'ont' ? p === 'ontin' : b === 'dsl' ? p === 'dslin' : b === 'router' ? p === 'wan' : p.startsWith('s'));
      return yes({ boxes: l.boxes.filter((x) => x !== b), ports: Object.fromEntries(Object.entries(l.ports).filter(([, p]) => !gone(p))) }, `${BOXES[b].name}: out, and back on the table. The cables that were in it hang loose.`);
    }
    case 'plug': {
      const { cable: c, to } = a, was = l.ports[c];
      if (!to) { if (!was) return no('It hangs loose already.'); const { [c]: _, ...ports } = l.ports; return yes({ ports }, `${CABLES[c].name}: out. The little lamp beside the socket goes dark.`); }
      if (!open(l).includes(to)) return no('That box is not in the cabinet.');
      if (cables.some((x) => x !== c && l.ports[x] === to)) return no('There is a plug in that socket already.');
      if (c === 'line' && !l.boxes.includes('ont')) return no('This cable begins at the white fibre box, and that is still on the table.');
      if (c === 'street' && to !== 'ontin') return no(to === 'dslin' ? 'It does not fit. This is a glass fibre, and it carries light. A DSL modem wants an old telephone wire.' : 'It does not fit. This is a glass fibre, and it carries light. Only a box made for fibre can turn that into electricity.');
      if (c !== 'street' && (to === 'ontin' || to === 'dslin')) return no(to === 'ontin' ? 'This socket is for glass. A network cable does not go in.' : 'This is a telephone socket. It is narrower, and a network plug does not go in.');
      const q: Lan = { ...l, ports: { ...l.ports, [c]: to } }, on = lit(q, c) && !(c === 'line' && !l.street);
      const more = !on ? 'It clicks. The little lamp beside the socket stays dark.' : c === 'street' ? (l.street ? 'It clicks, and the lamp for light turns green.' : 'It clicks. The lamp for light stays red.') : 'It clicks, and the little lamp beside the socket begins to blink.';
      const poe = to.startsWith('s') && +to[1] <= 4 && SW(l) === 'poe' && !['cam', 'ap'].includes(c) ? ' This port can send power. It asks first whether the thing at the other end wants any, so nothing is harmed.' : '';
      return { pc: q, say: `${CABLES[c].name}, into ${low(portName(to))}. ${more}${poe}` };
    }
    case 'inject': return l.inj === a.cable ? yes({ inj: null }, 'You take the injector out of the cable again.') : yes({ inj: a.cable }, `You put the injector into the ${low(CABLES[a.cable].name)}, and its own plug into the wall. It adds electricity to the cable on the way.`);
    case 'swap': return yes({ bad: l.bad.filter((x) => x !== a.cable) }, `${CABLES[a.cable].name}: you put a new one in its place, from the same socket to the same socket.`);
    case 'net': { if (SW(l) !== 'poe') return no('A simple switch has nothing to set.'); if (a.port === 's8') return no('Port 8 carries both networks, because the router is there. Leave it so.'); const cam = l.cams.includes(a.port); return yes({ cams: cam ? l.cams.filter((p) => p !== a.port) : [...l.cams, a.port] }, `${portName(a.port)} belonged to the ${cam ? 'camera' : 'office'} network. Now it belongs to the ${cam ? 'office' : 'camera'} network. No cable was moved.`); }
    case 'lamps': return tell(cabinet(l));
    case 'camera': return tell({ dark: `The camera. ${NOTPOE}`, lost: 'The camera is on, and its lens turns. But no picture arrives at the Ledger.', ok: 'The picture is there: the back door, the lamp above it, and rain.' }[eye(l)]);
    case 'wifi': return tell({ dark: `The access point. ${NOTPOE}`, lost: 'Your telephone sees the wireless network and joins it. But it says “No internet”.', ok: 'Your telephone joins the wireless network, and the page of the city hall opens.' }[wifi(l)]);
    case 'ledger': return tell(!lit(l, 'ledger') ? 'The Ledger is running, but its own network lamp is dark.' : l.dhcp ? 'Two programs are running on the Ledger. One gives out addresses (DHCP), and one knows the names (DNS).' : 'One program is running on the Ledger: the one that knows the names (DNS). The one that gives out addresses (DHCP) says “Stopped”.');
    case 'start': return l.dhcp ? no('It is running already.') : yes({ dhcp: true }, 'You start the program that gives out addresses. “Running.”');
    case 'call': return yes({ street: true }, l.street ? 'You ring the company that owns the fibre. They measure the line while you wait. “It is in perfect order, right up to your house.”' : 'You ring the company that owns the fibre. “A digger,” they say. “Give us an hour.” An hour later the lamp for light turns green.');
    case 'ip': {
      const me = is(l, a.desk), who = `On the ${deskName[a.desk]}.`;
      if (!me.media) return tell(`${who} Media State: Media disconnected. It does not notice any cable.`);
      return tell(`${who} IPv4 Address: ${me.how === 'double' ? `${l.conf[a.desk].ip} (Duplicate), so it uses ${me.ip}` : me.ip}. Subnet Mask: ${me.mask}. Default Gateway: ${me.gw || '(nothing)'}. DNS Server: ${me.dns || '(nothing)'}. DHCP Enabled: ${l.conf[a.desk].auto ? 'Yes' : 'No'}.`);
    }
    case 'ping': return tell(`From the ${deskName[a.desk]} to ${a.to}: ${ping(l, a.desk, a.to)}`);
    case 'name': return tell(`On the ${deskName[a.desk]}: ${{ ok: `“${CITY.name}” is ${CITY.ip}.`, silence: 'DNS request timed out. Nobody answered the question about the name.', broken: `The Ledger answered, but only with “Server failed”. It could not ask outside.` }[named(l, a.desk)]}`);
    case 'browse': return tell(`On the ${deskName[a.desk]}. ${page(l, a.desk).say}`);
    case 'conf': {
      const c = { ...a.conf, ip: a.conf.ip.trim(), mask: a.conf.mask.trim(), gw: a.conf.gw.trim(), dns: a.conf.dns.trim(), proxy: a.conf.proxy.trim() };
      if (!c.auto) { if (!isIp(c.ip)) return no('Windows refuses the address. It takes four numbers from 0 to 255, with dots between them.'); if (!isMask(c.mask)) return no('Windows refuses the subnet mask. For a small office it is nearly always 255.255.255.0.'); if (c.gw && !isIp(c.gw)) return no('Windows refuses the gateway. It takes an address as well.'); if (c.dns && !isIp(c.dns)) return no('Windows refuses the DNS server. It takes an address, not a name.'); }
      return yes({ conf: { ...l.conf, [a.desk]: c } }, `Saved on the ${deskName[a.desk]}. ${c.auto ? 'It asks the network for its address.' : 'It uses the numbers that were typed in.'}${c.proxy ? ' Web pages go through a proxy.' : ''}`);
    }
    case 'zone': return yes({ zone: { ...l.zone, [a.key]: a.to } }, 'You write it into the Ledger.');
    case 'morning': return tell(morning(l.zone).lines.map((x) => x.text).join(' '));
    case 'letter': return tell(l.zone.spf === 'ours' ? 'You send the forged letter to yourself once more. “SPF: fail. 198.51.100.77 is not allowed to send for city.example.” It is thrown away before anybody reads it.' : `The hidden lines of the letter: “From: mayor@city.example. Received from mail.lintel-practice.example, 198.51.100.77. SPF: ${l.zone.spf === 'all' ? 'pass' : 'none'}. DKIM: none.” The signature is a perfect copy.`);
    case 'door': { const on = l.doors.includes(a.port); return yes({ doors: on ? l.doors.filter((p) => p !== a.port) : [...l.doors, a.port].sort((x, y) => x - y) }, `Door ${a.port} is ${on ? 'shut' : 'open'} now.`); }
    case 'remote': return yes({ remote: l.remote === 'telnet' ? 'ssh' : 'telnet' }, l.remote === 'telnet' ? 'The message desk listens for SSH now. That is door 22.' : 'The message desk listens for Telnet now. That is door 23.');
    case 'scan': return tell(`From a computer outside, you knock at every door of the exchange. ${l.doors.length ? `Open: ${l.doors.map((p) => `TCP ${p} (${DOORS[p].name})`).join(', ')}.` : 'Nothing answers at all.'}`);
    case 'listen': return tell(l.remote === 'telnet' ? (l.doors.includes(23) ? 'You listen on the line while the night shift signs in from home. It reads like a letter: “login: NIGHT. password: tidewater7”.' : 'Nobody is signing in. Door 23 is shut.') : l.doors.includes(22) ? 'You listen on the line while the night shift signs in from home. “k3#Vq9~Lx2 . . .” Nobody could read this.' : 'Nobody is signing in. Door 22 is shut.');
    case 'evening': return tell(evening(l).lines.map((x) => x.text).join(' '));
    case 'ask': return tell('');
    case 'sync': return l.synced ? no('It asks the time server already.') : yes({ synced: true }, 'The camera asks the time server from now on. Its clock jumps forward by seven minutes.');
    case 'lap': return yes({ lap: { ...l.lap, [a.key]: typeof a.to === 'string' ? a.to.trim() : a.to } }, a.key === 'vpn' ? (a.to ? 'The VPN is on. From here on everything goes to the exchange through a locked tunnel.' : 'The VPN is off.') : a.key === 'drive' ? 'Windows tries to join the letter T: to that place.' : 'The laptop is set that way now.');
    case 'stranger': return tell(seenBy(l.lap).say);
    case 'work': return tell(work(l.lap).say);
    case 'opened': return tell('You read the list of who opened the shared folder.');
  }
}

/** What the lamps of the cabinet say. */
function cabinet(l: Lan) {
  const line = cables.filter((c) => l.ports[c] && c !== 'street' && c !== 'line').map((c) => { const p = l.ports[c]!, n = label(l, p); return `${p.startsWith('s') ? `Port ${p[1]}` : portName(p)}${n ? ` (${n})` : ''}: ${low(CABLES[c].name)}, lamp ${lit(l, c) ? 'lit' : 'DARK'}.`; });
  const box = l.boxes.includes('ont') ? `Fibre box: the lamp for light is ${l.ports.street === 'ontin' && l.street ? 'green' : 'RED'}. ` : '';
  return `${box}${line.sort().join(' ') || 'Nothing is plugged into the switch.'}`;
}

/* ---------- numbers and names ---------- */

export interface Line { ok: boolean; text: string }
/** One morning at the exchange with these rules. Twelve computers come in, and the printer is number 13. */
export function morning(z: Zone): { good: boolean; lines: Line[] } {
  const pool = Array.from({ length: Math.max(0, z.to - z.from + 1) }, (_, i) => z.from + i).filter((n) => !z.keep || n > 49), hits = pool.filter((n) => n === 1 || n === 5), need = 12 + (z.printer === 'lease' ? 1 : 0), clash = z.printer === 'hand' && pool.includes(20);
  const lines: Line[] = [
    pool.length >= need ? { ok: true, text: `All 12 computers get an address. ${pool.length - need >= 100 ? 'Many' : pool.length - need} are left over.` } : { ok: false, text: `${pool.length} ${pool.length === 1 ? 'address was' : 'addresses were'} there to give. The last ${need - pool.length} came too late, and they begin with 169.254 now.` },
    hits.length ? { ok: false, text: 'One computer was given the number of the router, 10.4.0.1. Two machines answer to one number, and nobody gets out.' } : { ok: true, text: 'No computer got a number that belongs to a machine in the cabinet.' },
    z.printer === 'lease' ? { ok: false, text: 'The printer has another number than yesterday, and nobody can print.' } : clash ? { ok: false, text: 'A computer was given 10.4.0.20 as well, the number that is typed into the printer. Sometimes the letters come out, and sometimes they do not.' } : { ok: true, text: 'The printer is where it was yesterday.' },
    z.mx === 'mail' ? { ok: true, text: 'A letter from the harbour school arrives.' } : z.mx === 'old' ? { ok: false, text: 'A letter from the harbour school goes to old-mail.city.example, a machine that was sold two years ago. It never arrives.' } : { ok: false, text: 'A letter from the harbour school never arrives. The record for mail must hold a name, and there is a number in it.' },
    z.spf === 'ours' ? { ok: true, text: 'A letter “from the mayor” comes from a stranger’s machine, and it is thrown out: not on the list.' } : { ok: false, text: z.spf === 'none' ? 'A letter “from the mayor” comes from a stranger’s machine. There is no list to check it against, so it is let in.' : 'A letter “from the mayor” comes from a stranger’s machine. Your list says that everybody may send for the city, so it is let in.' },
  ];
  return { good: lines.every((x) => x.ok), lines };
}

/* ---------- doors ---------- */

export const DOORS: Record<number, { name: string; does: string }> = {
  22: { name: 'SSH', does: 'Work on a machine from far away. Everything is encrypted.' }, 23: { name: 'Telnet', does: 'Work on a machine from far away. Everything can be read on the way.' },
  25: { name: 'SMTP', does: 'Mail servers hand letters to each other here.' }, 80: { name: 'HTTP', does: 'Web pages, readable on the way. Here it only sends people on to 443.' },
  443: { name: 'HTTPS', does: 'Web pages, encrypted.' }, 445: { name: 'SMB', does: 'Shared folders and printers of Windows.' }, 3389: { name: 'RDP', does: 'The whole screen of a Windows computer, from far away.' },
};
/** One evening with these doors. */
export function evening(l: Lan): { good: boolean; lines: Line[] } {
  const on = (p: number) => l.doors.includes(p), way = l.remote === 'telnet' ? 23 : 22;
  const lines: Line[] = [
    on(25) ? { ok: true, text: 'Letters from other cities come in.' } : { ok: false, text: 'Letters from other cities stay outside. Their servers knock at door 25.' },
    on(443) ? { ok: true, text: 'People read the notices of the exchange.' } : { ok: false, text: on(80) ? 'People are sent on to door 443, and that is shut.' : 'Nobody can open the notices of the exchange.' },
    !on(way) ? { ok: false, text: `The night shift cannot sign in from home. The message desk listens at door ${way}, and that is shut.` } : l.remote === 'telnet' ? { ok: false, text: 'The night shift signs in from home, and the password can be read by anybody on the way.' } : { ok: true, text: 'The night shift signs in from home, and nobody can read along.' },
    ...[23, 22, 445, 3389].filter((p) => on(p) && p !== way).map((p) => ({ ok: false, text: { 23: 'Door 23 stands open with nobody behind it. Shut what you do not use.', 22: 'Door 22 stands open with nobody behind it. Shut what you do not use.', 445: 'Strangers rattle at door 445 and ask for the shared folders. That door is for inside the house only.', 3389: 'Somebody far away tries four hundred passwords at door 3389. No one in the house can say who ever needed it.' }[p as 23] })),
  ];
  return { good: lines.every((x) => x.ok), lines };
}

/* ---------- the laptop in the café ---------- */

export const FOLDER = '\\\\files\\tides';
export function seenBy(p: Laptop): { hidden: boolean; say: string } {
  if (!p.wall) return { hidden: false, say: 'From your own laptop at the next table you see hers at once. Its firewall is off, so every door that Windows has is open to the whole café.' };
  if (p.profile === 'private' && p.share) return { hidden: false, say: 'From your own laptop at the next table you see “HADDAD-LAPTOP” in the list of the network, and a folder with it: “Tides and warnings”. You could copy it now.' };
  return { hidden: true, say: 'From your own laptop at the next table you see the café’s printer and nothing else. Hers does not answer.' };
}
export function work(p: Laptop): { ok: boolean; say: string } {
  const d = p.drive.toLowerCase().replace(/\\+$/, '');
  if (!d) return { ok: false, say: `There is no drive T: on this laptop. ${p.vpn ? 'The way to the exchange is open, but nothing is joined to it yet.' : 'And from the café there is no way to the exchange yet.'}` };
  if (/^[a-z]:/.test(d)) return { ok: false, say: 'That is a folder on her own laptop, and it is empty. A path to another computer begins with two backslashes and its name.' };
  if (/^(\/\/|https?:)/.test(d)) return { ok: false, say: 'Windows does not know what to do with that. A network path leans the other way: two backslashes, the computer, one backslash, the folder.' };
  if (!/^\\\\[^\\]+\\[^\\]+$/.test(d)) return { ok: false, say: 'Windows cannot read that path. It goes: two backslashes, the computer, one backslash, the folder.' };
  if (!p.vpn) return { ok: false, say: `“Windows cannot access ${p.drive}.” From the café the exchange cannot be seen. That is as it should be.` };
  return d === FOLDER ? { ok: true, say: 'Drive T: opens, and there are the tide tables, as if she sat in the exchange.' } : { ok: false, say: `“Windows cannot access ${p.drive}. Check the spelling of the name.” The way to the exchange is open, but nothing there has that name.` };
}

/* ---------- networks to begin with ---------- */

const auto: Conf = { auto: true, ip: '', mask: '', gw: '', dns: '', proxy: '' };
export const empty: Lan = {
  boxes: ['router'], ports: {}, inj: null, bad: [], cams: ['s1', 's2'], dhcp: true, street: true, conf: { night: auto, day: auto }, plan: { net: '10.4.0', gw: '10.4.0.1', dns: '10.4.0.5' },
  zone: { from: 100, to: 107, keep: false, printer: 'lease', mx: 'old', spf: 'none' }, doors: [23, 25, 80, 443, 445, 3389], remote: 'telnet', lap: { profile: 'private', share: true, wall: true, vpn: false, drive: '' }, synced: false,
};
export const whole: Lan = { ...empty, boxes: ['router', 'ont', 'poe'], ports: { street: 'ontin', line: 'wan', up: 's8', ledger: 's7', night: 's5', day: 's6', cam: 's1', ap: 's3' } };
/** Another house, with other numbers. */
export const other: Lan = { ...whole, plan: { net: '192.168.7', gw: '192.168.7.254', dns: '192.168.7.10' } };
export const mended = (l: Lan) => page(l, 'night').ok && page(l, 'day').ok && eye(l) === 'ok' && wifi(l) === 'ok';

export type Fault = 'camport' | 'cable' | 'service' | 'clash' | 'gateway' | 'names' | 'street' | 'proxy';
const hand = (l: Lan, x: Partial<Conf>): Lan => ({ ...l, conf: { ...l.conf, night: { auto: false, ip: `${l.plan.net}.60`, mask: '255.255.255.0', gw: l.plan.gw, dns: l.plan.dns, proxy: '', ...x } } });
export const FAULTS: Record<Fault, { name: string; make: (l: Lan) => Lan; was: string }> = {
  camport: { name: 'The desk is plugged into the wrong port of the switch', make: (l) => ({ ...l, ports: { ...l.ports, night: 's2' } }), was: 'The night desk was plugged into port 2, which belongs to the cameras. The lamp was lit and the cable was good, but in that network nobody gives out addresses.' },
  cable: { name: 'The cable of the desk is broken', make: (l) => ({ ...l, bad: ['night'] }), was: 'The cable of the night desk was broken inside. Both plugs sat tight, and the lamp was still dark.' },
  service: { name: 'Nobody is giving out addresses', make: (l) => ({ ...l, dhcp: false }), was: 'The program that gives out addresses had stopped. Every computer that asked got silence, and made up a number of its own.' },
  clash: { name: 'Somebody typed in an address that is taken', make: (l) => hand(l, { ip: l.plan.dns }), was: 'Somebody had typed an address into the night desk, and it belongs to the Ledger. Windows noticed that two machines wanted the same number, and gave it up.' },
  gateway: { name: 'The desk has the wrong gateway', make: (l) => hand(l, { gw: `${l.plan.net}.2` }), was: 'Somebody had typed the wrong gateway into the night desk. It could talk to everybody in the house, but it knocked at the wrong number for the way out.' },
  names: { name: 'The desk asks the wrong DNS server', make: (l) => hand(l, { dns: `${l.plan.net}.99` }), was: 'Somebody had typed the wrong DNS server into the night desk. The way out was open the whole time, but nobody told it which number belongs to a name.' },
  street: { name: 'The line outside the house is dead', make: (l) => ({ ...l, street: false }), was: 'Everything in the house was in order. The fibre in the street was cut.' },
  proxy: { name: 'The browser is sent through a machine that is gone', make: (l) => ({ ...l, conf: { ...l.conf, night: { ...l.conf.night, proxy: 'old-proxy:8080' } } }), was: 'An old proxy was still set on the night desk. It is a go-between for web pages, and the machine behind it is long gone. Everything except web pages worked.' },
};
/** Causes that look alike at first. In one group the desk has no proper address, and in the other it has one and still gets no page. */
export const GROUPS = { noaddress: ['camport', 'cable', 'service', 'clash'], nopage: ['gateway', 'names', 'street', 'proxy'] } as const satisfies Record<string, Fault[]>;
export const seen = (_: Do, r: Answer) => r.no ?? r.say ?? '';
export const { replay, left, telling } = compare<Lan, Do, Fault>(act, seen, FAULTS);
