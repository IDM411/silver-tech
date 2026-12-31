/** The office computers' Command Prompt and web browser. A subset of real Windows commands with their real output shapes. */
import type { CaseDef, GameState, Line } from '../engine/types';
import type { ShellResult } from './linux';

export type Giver = 'router' | 'box';
export interface PcState { lease: Giver | null; /** Case minutes when the address was given. */ at: number; lines: Line[]; history: string[] }
export interface NetState { pc: string; box: boolean; pcs: Record<string, PcState> }
/** A device that gives out addresses, and for how many hours. */
export interface Host { ip: string; mac: string; hours: number }
export interface NetDef {
  /** Midnight on the day of the case. */
  epoch: string;
  domain: string;
  /** The website everybody is trying to reach, and its real address. */
  site: string; real: string;
  router: Host; box: Host;
  page: { title: string; lines: string[] };
  /** The name on the false page's certificate, and who vouches for it. */
  certificate: { name: string; by: string };
  isp: string;
  pcs: { id: string; name: string; host: string; mac: string; port: number; starts: Giver; at: number; from: Record<Giver, string> }[];
  devices: { id: string; name: string; short: string; needs?: string[]; look: string; gives?: string[]; more?: { label: string; text: string; gives: string[] } }[];
  /** What has to be recorded before the box may be unplugged. */
  record: string[]; recordText: string;
}

export const newNet = (n: NetDef): NetState => ({ pc: n.pcs[0].id, box: true, pcs: Object.fromEntries(n.pcs.map((p) => [p.id, { lease: p.starts, at: p.at, lines: [], history: [] }])) });

export const NET_COMMANDS: Record<string, string> = {
  ipconfig: 'Show this computer\'s address and gateway. /all adds the DNS and DHCP servers. /release gives the address back, and /renew asks for a new one.',
  ping: 'ping ADDRESS. Ask another computer to answer, and time it.',
  nslookup: 'nslookup NAME [SERVER]. Ask a DNS server which address belongs to a name.',
  tracert: 'tracert ADDRESS. List each stop on the way. -d leaves out the names.',
  arp: 'arp -a. List the hardware addresses of the devices nearby.',
  hostname: 'Show the name of this computer.',
  cls: 'Clear the screen.',
};

const stamp = (n: NetDef, minutes: number) => new Date(Date.parse(n.epoch) + minutes * 60000).toLocaleString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(' at ', ' ');
const mask = '255.255.255.0';
const isIp = (x: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(x);
const local = (n: NetDef, ip: string) => ip.startsWith(n.router.ip.replace(/\d+$/, ''));

/** What a name or address leads to from one computer, as things stand. */
export function reach(c: CaseDef, s: GameState, pc: string) {
  const n = c.net!, st = s.net!, lease = st.pcs[pc].lease;
  const gateway = lease && n[lease].ip;
  const alive = lease === 'router' || (lease === 'box' && st.box);
  const resolve = (name: string, server?: string): string | null | undefined => {
    if (isIp(name)) return name;
    const by: Giver | null = server ? (server === n.box.ip && st.box ? 'box' : server === n.router.ip && lease ? 'router' : null) : alive ? lease : null;
    if (!by) return null; // nobody answers
    if (name.toLowerCase().replace(/\.$/, '') !== n.site) return undefined; // no such name
    return by === 'box' ? n.box.ip : n.real;
  };
  /** Does this address answer? */
  const answers = (ip: string) => {
    if (!lease) return false;
    const mine = n.pcs.find((p) => p.id === pc)!.from[lease];
    if (ip === mine || ip === '127.0.0.1' || ip === n.router.ip) return true;
    if (ip === n.box.ip) return st.box;
    const other = n.pcs.find((p) => p.id !== pc && st.pcs[p.id].lease && p.from[st.pcs[p.id].lease!] === ip);
    if (other) return true;
    return !local(n, ip) && (ip === n.real || ip === n.isp) && alive;
  };
  return { lease, gateway, alive, resolve, answers };
}

export type Page = 'good' | 'warning' | 'dead';
export function page(c: CaseDef, s: GameState, pc: string): Page {
  const r = reach(c, s, pc);
  const ip = r.resolve(c.net!.site);
  if (!ip || !r.answers(ip)) return 'dead';
  return ip === c.net!.real ? 'good' : 'warning';
}

export function runNet(c: CaseDef, s: GameState, pc: string, input: string): ShellResult {
  const n = c.net!, st = s.net!, me = n.pcs.find((p) => p.id === pc)!, state = st.pcs[pc];
  const lines: Line[] = []; const obs: string[] = [];
  const p = (...t: string[]) => t.forEach((text) => lines.push({ kind: 'out', text }));
  const err = (...t: string[]) => t.forEach((text) => lines.push({ kind: 'err', text }));
  const args = input.trim().split(/\s+/).filter(Boolean);
  if (!args.length) return { lines, obs };
  const cmd = args[0].toLowerCase().replace(/\.exe$/, ''), rest = args.slice(1);
  const r = reach(c, s, pc);
  const got = state.lease && me.from[state.lease];
  /** Windows fills the space after a name with dots, always in the same columns. */
  const row = (k: string, v: string) => `   ${k}${Array.from({ length: 35 - k.length }, (_, i) => ((k.length + i) % 2 ? ' ' : '.')).join('')} : ${v}`;
  const ip = () => [row('IPv4 Address', got!), row('Subnet Mask', mask), row('Default Gateway', r.gateway!)];
  let remark: string | undefined;

  switch (cmd) {
    case 'help': case '?': p('Commands on this computer:', ...Object.entries(NET_COMMANDS).map(([k, v]) => `${k.padEnd(10)}${v}`)); break;
    case 'cls': return { lines, obs, clear: true };
    case 'hostname': p(me.host); break;
    case 'ipconfig': {
      const f = (rest[0] ?? '').toLowerCase().replace(/^-/, '/');
      if (rest.length > 1 || !['', '/all', '/release', '/renew', '/flushdns'].includes(f)) { err('Error: unrecognized or incomplete command line.'); remark = 'On this computer: ipconfig, ipconfig /all, ipconfig /release, ipconfig /renew, ipconfig /flushdns.'; break; }
      p('', 'Windows IP Configuration', '');
      if (f === '/flushdns') { p('Successfully flushed the DNS Resolver Cache.'); break; }
      if (f === '/release') { state.lease = null; p('Ethernet adapter Ethernet:', '', row('Connection-specific DNS Suffix', ''), row('Default Gateway', '')); obs.push(`net.${pc}.released`); break; }
      if (f === '/renew') {
        if (state.lease === 'box' && !st.box) { err('An error occurred while renewing interface Ethernet : unable to contact your DHCP server. Request has timed out.'); remark = 'It asked the same giver as before, and that one is gone. Let go of the old address first: ipconfig /release.'; break; }
        // An address that is still held is renewed with whoever gave it. A new request goes to everybody, and the box answers first.
        state.lease ??= st.box ? 'box' : 'router';
        state.at = s.minutes;
        const now = me.from[state.lease];
        p('Ethernet adapter Ethernet:', '', row('Connection-specific DNS Suffix', n.domain), row('IPv4 Address', now), row('Subnet Mask', mask), row('Default Gateway', n[state.lease].ip));
        if (state.lease === 'router' && !st.box) obs.push(`net.${pc}.renewed`);
        break;
      }
      if (f === '/all') p(row('Host Name', me.host), row('Node Type', 'Hybrid'), row('IP Routing Enabled', 'No'), '');
      p('Ethernet adapter Ethernet:', '');
      if (!got) { p(row('Media State', 'Connected'), row('Connection-specific DNS Suffix', ''), row('Default Gateway', '')); remark = 'This computer has no address now. Ask for one with ipconfig /renew.'; break; }
      p(row('Connection-specific DNS Suffix', n.domain));
      if (f === '/all') {
        p(row('Physical Address', me.mac), row('DHCP Enabled', 'Yes'), ...ip().slice(0, 2), row('Lease Obtained', stamp(n, state.at)), row('Lease Expires', stamp(n, state.at + n[state.lease!].hours * 60)), ip()[2], row('DHCP Server', r.gateway!), row('DNS Servers', r.gateway!));
        if (state.lease === me.starts) obs.push(`net.${pc}.config`);
      } else p(...ip());
      break;
    }
    case 'ping': {
      const t = rest.filter((x) => !x.startsWith('-') && !x.startsWith('/') && !/^\d+$/.test(x))[0];
      if (!t) { err('IP address must be specified.'); break; }
      if (!state.lease && t !== '127.0.0.1') { err('PING: transmit failed. General failure.'); break; }
      const to = r.resolve(t);
      if (!to) { err(`Ping request could not find host ${t}. Please check the name and try again.`); break; }
      const ok = r.answers(to), far = !local(n, to) && to !== '127.0.0.1';
      p('', isIp(t) ? `Pinging ${to} with 32 bytes of data:` : `Pinging ${t} [${to}] with 32 bytes of data:`);
      if (ok) {
        const ms = far ? [14, 13, 15, 14] : [0, 0, 0, 0];
        ms.forEach((x) => p(`Reply from ${to}: bytes=32 time${x ? `=${x}ms` : '<1ms'} TTL=${far ? 54 : 64}`));
        p('', `Ping statistics for ${to}:`, '    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),', 'Approximate round trip times in milli-seconds:', far ? '    Minimum = 13ms, Maximum = 15ms, Average = 14ms' : '    Minimum = 0ms, Maximum = 0ms, Average = 0ms');
        if (far) obs.push('net.out');
      } else {
        const dead = far && !r.alive;
        for (let i = 0; i < 4; i++) p(dead || local(n, to) ? `Reply from ${got!}: Destination host unreachable.` : 'Request timed out.');
        p('', `Ping statistics for ${to}:`, dead || local(n, to) ? '    Packets: Sent = 4, Received = 4, Lost = 0 (0% loss),' : '    Packets: Sent = 4, Received = 0, Lost = 4 (100% loss),');
        if (dead) obs.push(`net.${pc}.stranded`);
      }
      break;
    }
    case 'nslookup': {
      const [name, server] = rest;
      if (!name) { err('Type a name after nslookup.'); break; }
      const by = server ?? r.gateway;
      const a = by ? r.resolve(name, server) : null;
      if (a === null) { p('DNS request timed out.', '    timeout was 2 seconds.', 'Server:  UnKnown', `Address:  ${by ?? '127.0.0.1'}`, ''); err('*** Request to UnKnown timed-out'); break; }
      p('Server:  UnKnown', `Address:  ${by}`, '');
      if (a === undefined) { err(`*** UnKnown can't find ${name}: Non-existent domain`); break; }
      p('Non-authoritative answer:', `Name:    ${name}`, `Address:  ${a}`);
      if (name.toLowerCase() === n.site) obs.push(a === n.real ? 'net.lookup.good' : 'net.lookup.bad');
      break;
    }
    case 'tracert': {
      const plain = rest.some((x) => x.toLowerCase() === '-d'), t = rest.filter((x) => !x.startsWith('-'))[0];
      if (!t) { err('A target name or IP address must be specified.'); break; }
      const to = state.lease ? r.resolve(t) : null;
      if (!to) { err(`Unable to resolve target system name ${t}.`); break; }
      p('', `Tracing route to ${isIp(t) ? to : `${t} [${to}]`}`, 'over a maximum of 30 hops:', '');
      const hop = (i: number, x: string, ms: number) => p(`  ${i}    ${ms ? `${ms} ms    ${ms + 1} ms    ${ms} ms` : '<1 ms    <1 ms    <1 ms'}  ${x}`);
      if (!r.answers(to)) { p(`  1  ${got!}  reports: Destination host unreachable.`, '', 'Trace complete.'); break; }
      const hops = local(n, to) ? [to] : [...(state.lease === 'box' ? [n.box.ip] : []), n.router.ip, n.isp, ...(to === n.isp ? [] : [to])];
      hops.forEach((x, i) => hop(i + 1, x, local(n, x) ? 0 : 6 + i * 3));
      p('', 'Trace complete.');
      if (!local(n, to)) obs.push(state.lease === 'box' ? 'net.trace.box' : 'net.trace.router');
      if (!plain) remark = 'With -d it leaves out the names and answers faster.';
      break;
    }
    case 'arp': {
      if ((rest[0] ?? '').toLowerCase().replace('/', '-') !== '-a') { err('Type arp -a to list the table.'); break; }
      if (!got) { err('No ARP Entries Found.'); break; }
      p('', `Interface: ${got} --- 0x5`, '  Internet Address      Physical Address      Type');
      const e = (a: string, m: string) => p(`  ${a.padEnd(22)}${m.toLowerCase().padEnd(22)}dynamic`);
      e(n.router.ip, n.router.mac);
      if (state.lease === 'box' && st.box) { e(n.box.ip, n.box.mac); obs.push('net.arp'); }
      p(`  ${'192.168.10.255'.padEnd(22)}${'ff-ff-ff-ff-ff-ff'.padEnd(22)}static`);
      break;
    }
    default: err(`'${args[0]}' is not recognized as an internal or external command,`, 'operable program or batch file.'); remark = 'Type help for the commands on this computer.';
  }
  return { lines, obs, minutes: 1, remark };
}
