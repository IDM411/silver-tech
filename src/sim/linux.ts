/** The bench computer's Linux shell. A subset of real commands with their real output shapes. */
import type { CaseDef, FileDef, GameState, Line } from '../engine/types';
import { asText, find, list, resolve, volume, type Entry } from './fs';
import { clockAt } from './time';

export interface ShellResult { lines: Line[]; obs: string[]; minutes?: number; remark?: string; custody?: string; clear?: boolean }

export const HASH_RECEIVED = '7c1e0b5a94d2f6338ae17f0c52b9d4e66f03a81d5be27c90418d3f7ae6520b9c';
export const HASH_ALTERED = 'e29f4417c08d3ab65d7120fe8b36c95a1407de92f3a86b0c5517d9e4286ab03f';
const HASH_IMAGE_ALTERED = '1b84d07ef35a29c6480e9fd2673cb51ae0f86d3497125bc8da4e60f71c9238b5';
const SERIAL = 'HS4K22107731';
const IMG = '/cases/001/orrell.img';
const BYTES = 500107862016;

export const LINUX_COMMANDS: Record<string, string> = {
  help: 'List the commands this bench understands.',
  man: 'man COMMAND. Explain a command.',
  lsblk: 'List block devices: disks, their partitions and where they are mounted.',
  fdisk: 'fdisk -l [DEVICE]. Print the partition table of a disk. Other fdisk modes are not simulated.',
  blkid: 'Show the file system type and label of each partition.',
  smartctl: 'smartctl -a DEVICE. Read a drive\'s own health record. -H prints only the verdict.',
  dd: 'dd if=SOURCE of=DESTINATION bs=4M. Copy a device or file sector by sector. Useful for taking an image and for writing one to a spare drive.',
  sha256sum: 'sha256sum FILE_OR_DEVICE. Compute a fingerprint. Two copies with the same fingerprint are identical.',
  losetup: 'losetup -rPf --show IMAGE. Present an image file as a read-only disk with partitions, as /dev/loop0.',
  mount: 'mount -o ro PARTITION DIRECTORY. Attach a file system read-only. Without arguments, list what is mounted. Empty directories are ready at /mnt/esp, /mnt/windows and /mnt/recovery.',
  umount: 'umount DIRECTORY. Detach a file system.',
  ls: 'ls [-l] [-R] [DIRECTORY]. List files. -l adds size and modification time.',
  cd: 'cd DIRECTORY. Change directory.',
  pwd: 'Print the current directory.',
  cat: 'cat FILE. Print a file. Quote paths that contain spaces.',
  grep: 'grep [-i] TEXT FILE, or COMMAND | grep TEXT. Print matching lines.',
  find: 'find DIRECTORY [-name PATTERN]. List every file below a directory.',
  file: 'file PATH. Say what kind of file something is.',
  stat: 'stat PATH. Show size and recorded times.',
  fls: 'fls -r -d -l PARTITION. List deleted file entries that the file system still holds (from The Sleuth Kit).',
  evtxexport: 'evtxexport FILE.evtx. Print a Windows event log as text (from libevtx).',
  date: 'Show the bench clock, which is synchronised to a time server.',
  timedatectl: 'Show the bench clock, the time zone and UTC.',
  history: 'List the commands you have entered.',
  clear: 'Clear the screen.',
};

const PARTS = [
  { n: 1, start: 2048, end: 206847, size: '100M', type: 'EFI System', fs: 'vfat', label: 'SYSTEM', vol: 'esp', uuid: '5E1C-90A7' },
  { n: 2, start: 206848, end: 239615, size: '16M', type: 'Microsoft reserved', fs: '', label: '', vol: '', uuid: '' },
  { n: 3, start: 239616, end: 975290367, size: '464.9G', type: 'Microsoft basic data', fs: 'ntfs', label: 'Windows', vol: 'windows', uuid: '8A40D2B740D2A98D' },
  { n: 4, start: 975290368, end: 976771071, size: '723M', type: 'Windows recovery environment', fs: 'ntfs', label: 'Recovery', vol: 'recovery', uuid: '2C6EF1186EF0DB6A' },
];

const docked = (s: GameState, d: 'original' | 'clone') => s.machine.dock.find((x) => x.drive === d);
const dev = (d: 'original' | 'clone') => (d === 'original' ? '/dev/sdb' : '/dev/sdc');

/** Disks the bench can see, with the state of what is on each. */
function disks(s: GameState) {
  const out: { dev: string; sep: string; bcd: boolean; written: boolean; ro: boolean; drive: string; /** Its partitions have names of their own. */ parts: boolean }[] = [];
  const o = docked(s, 'original');
  if (o) out.push({ dev: '/dev/sdb', sep: '', bcd: s.machine.original.bcd, written: true, ro: o.blocker, drive: 'original', parts: true });
  if (docked(s, 'clone')) out.push({ dev: '/dev/sdc', sep: '', bcd: s.machine.clone.bcd, written: s.machine.clone.written, ro: false, drive: 'clone', parts: s.machine.clone.written });
  if (s.linux.loop) out.push({ dev: '/dev/loop0', sep: 'p', bcd: false, written: true, ro: s.linux.loop === 'ro', drive: 'image', parts: !s.linux.flat });
  return out;
}
const partition = (s: GameState, path: string) => {
  for (const d of disks(s)) {
    if (!d.parts) continue;
    for (const p of PARTS) if (path === `${d.dev}${d.sep}${p.n}`) return { disk: d, p };
  }
  return null;
};

/** Everything visible in the bench's own file tree. */
function tree(c: CaseDef, s: GameState): FileDef[] {
  const own = (c.volumes.bench ?? []).slice();
  if (s.machine.image.made) own.push({ path: IMG, size: BYTES, time: '2026-11-13 14:30', type: 'binary' });
  for (const d of ['/mnt/esp', '/mnt/windows', '/mnt/recovery']) own.push({ path: `${d}/`, size: 0, time: '2026-11-13 09:00' });
  for (const [dir, m] of Object.entries(s.linux.mounts)) {
    const bcd = m.source.startsWith('/dev/sdc') ? s.machine.clone.bcd : m.source.startsWith('/dev/sdb') ? s.machine.original.bcd : false;
    for (const f of volume(c, m.volume, bcd)) own.push({ ...f, path: dir + f.path });
  }
  return own;
}

const stamp = (t: string) => {
  const [d, h] = t.split(' ');
  const [, mo, da] = d.split('-').map(Number);
  return `${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[mo - 1]} ${String(da).padStart(2)} ${h}`;
};
const long = (e: Entry) => `${e.dir ? 'drwxr-xr-x' : '-rwxr-xr-x'} 1 root root ${String(e.size).padStart(12)} ${stamp(e.time)} ${e.name}`;

export function splitArgs(line: string): string[] {
  const out: string[] = [];
  for (const m of line.matchAll(/(?:[^\s"'\\]|\\.|"[^"]*"|'[^']*')+/g))
    out.push(m[0].replace(/"([^"]*)"|'([^']*)'|\\(.)/g, (_, a, b, d) => a ?? b ?? d));
  return out;
}

/** What a look inside a mounted volume shows, whichever command was used to look. */
function seen(s: GameState, path: string, deep: boolean): string[] {
  const obs: string[] = [];
  for (const [dir, m] of Object.entries(s.linux.mounts)) {
    const inside = path === dir || path.startsWith(dir + '/');
    if (m.volume === 'windows' && inside) obs.push('ntfs.readable');
    if (m.volume === 'esp') {
      const boot = `${dir}/EFI/Microsoft/Boot`.toLowerCase();
      const at = path.toLowerCase();
      if ((at === boot || (deep && boot.startsWith(at))) && !hasStore(s, m.source)) obs.push('esp.listed');
    }
  }
  return obs;
}
const hasStore = (s: GameState, src: string) =>
  src.startsWith('/dev/sdc') ? s.machine.clone.bcd : src.startsWith('/dev/sdb') ? s.machine.original.bcd : false;

export function runLinux(c: CaseDef, s: GameState, raw: string): ShellResult {
  const out: string[] = [];
  const res: ShellResult = { lines: [], obs: [], minutes: 1 };
  const fail = (t: string) => { res.lines.push({ kind: 'err', text: t }); return res; };
  const done = () => { if (out.length) res.lines.unshift({ kind: 'out', text: out.join('\n') }); return res; };
  if (/[<>;&`$]/.test(raw)) return fail('bench: redirection, variables and chained commands are not simulated here. Enter one command at a time.');

  const [first, ...filters] = raw.split('|').map((x) => x.trim());
  let args = splitArgs(first);
  if (args[0] === 'sudo') args = args.slice(1);
  const [cmd, ...rest] = args;
  if (!cmd) return res;
  const flags = rest.filter((a) => a.startsWith('-'));
  const plain = rest.filter((a) => !a.startsWith('-'));
  const has = (f: string) => flags.some((x) => (x.startsWith('--') ? x === `--${f}` : x.slice(1).includes(f)));
  const path = (p: string) => resolve(s.linux.cwd, p);
  const files = tree(c, s);
  const clock = clockAt(c, s.minutes);

  const readable = (p: string): FileDef | string => {
    const full = path(p);
    if (partition(s, full) || disks(s).some((d) => d.dev === full)) return `${cmd}: ${p}: raw device; mount a partition and read its files instead`;
    const f = find(files, full);
    if (f) { res.obs.push(...seen(s, full, false)); return f; }
    return list(files, full) ? `${cmd}: ${p}: Is a directory` : `${cmd}: ${p}: No such file or directory`;
  };

  switch (cmd) {
    case 'help':
      out.push('This bench simulates part of a Linux shell. Commands:', '', ...Object.entries(LINUX_COMMANDS).map(([k, v]) => `  ${k.padEnd(12)}${v.split(/(?<=\.) /)[k === 'help' ? 0 : v.startsWith(k + ' ') ? 1 : 0]}`), '', 'Type "man COMMAND" for usage. Tab completes names. Up and down recall commands.');
      res.minutes = 0;
      break;
    case 'man': {
      const t = LINUX_COMMANDS[plain[0]];
      if (!plain[0]) return fail('What manual page do you want?');
      if (!t) return fail(`No manual entry for ${plain[0]}`);
      out.push(`${plain[0]}\n    ${t}`);
      res.minutes = 0;
      break;
    }
    case 'clear': return { ...res, clear: true, minutes: 0 };
    case 'history': out.push(...s.linux.history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`)); res.minutes = 0; break;
    case 'pwd': out.push(s.linux.cwd); break;
    case 'date': out.push(`${clock.day} ${clock.date} ${clock.time}:00 +01 2026`); break;
    case 'timedatectl':
      out.push(`               Local time: ${clock.day} 2026-11-13 ${clock.time}:00 +01`, `           Universal time: ${clock.day} 2026-11-13 ${clockAt(c, s.minutes - 60).time}:00 UTC`, '                Time zone: Greywater (+01, +0100)', 'System clock synchronized: yes', '              NTP service: active');
      break;
    case 'cd': {
      const to = plain[0] ? path(plain[0]) : '/cases/001';
      if (!list(files, to)) return fail(`cd: ${plain[0]}: ${find(files, to) ? 'Not a directory' : 'No such file or directory'}`);
      s.linux.cwd = to;
      break;
    }
    case 'ls': {
      for (const target of plain.length ? plain : ['.']) {
        const full = path(target);
        const f = find(files, full);
        if (f && !f.path.endsWith('/')) { out.push(has('l') ? long({ name: target, dir: false, size: f.size, time: f.time }) : target); continue; }
        if (full === '/dev') { out.push(disks(s).map((d) => d.dev).join('  ') || 'nvme0n1'); continue; }
        const walk = (dir: string) => {
          const items = list(files, dir);
          if (!items) return false;
          if (has('R')) out.push(`${dir}:`);
          const shown = items.filter((e) => e.name);
          if (has('l')) out.push(...shown.map(long));
          else if (shown.length) out.push(shown.map((e) => (e.name.includes(' ') ? `'${e.name}'` : e.name)).join('  '));
          if (has('R')) { out.push(''); shown.filter((e) => e.dir).forEach((e) => walk(`${dir === '/' ? '' : dir}/${e.name}`)); }
          return true;
        };
        if (!walk(full)) { res.lines.push({ kind: 'err', text: `ls: cannot access '${target}': No such file or directory` }); continue; }
        res.obs.push(...seen(s, full, has('R')));
      }
      break;
    }
    case 'find': {
      const at = path(plain[0] && !rest[0].startsWith('-') ? rest[0] : '.');
      const i = rest.findIndex((a) => a === '-name' || a === '-iname');
      const pat = i >= 0 ? rest[i + 1] : undefined;
      if (i >= 0 && !pat) return fail(`find: missing argument to '${rest[i]}'`);
      if (!list(files, at)) return fail(`find: '${at}': No such file or directory`);
      const re = pat && new RegExp(`^${pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, rest[i] === '-iname' ? 'i' : '');
      const hits = files.filter((f) => f.path.startsWith(at === '/' ? '/' : at + '/') && !f.path.endsWith('/')).map((f) => f.path).filter((p) => !re || re.test(p.split('/').pop()!));
      out.push(...hits);
      if (!pat) res.obs.push(...seen(s, at, true));
      else if (/bcd/i.test(pat)) res.obs.push(...seen(s, at, true).filter((o) => o === 'esp.listed'));
      break;
    }
    case 'cat': case 'less': case 'more': case 'head': case 'tail': case 'strings': {
      if (!plain.length) return fail(`${cmd}: name a file to read`);
      for (const p of plain) {
        const f = readable(p);
        if (typeof f === 'string') { res.lines.push({ kind: 'err', text: f }); continue; }
        if (f.type === 'events') { res.lines.push({ kind: 'err', text: `${cmd}: ${p}: binary event log. Read it with evtxexport.` }); continue; }
        if (f.type === 'binary') { res.lines.push({ kind: 'err', text: `${cmd}: ${p}: binary file, nothing readable here` }); continue; }
        out.push(asText(f));
        res.obs.push(...(f.gives ?? []));
      }
      break;
    }
    case 'evtxexport': {
      if (!plain[0]) return fail('evtxexport: missing source file');
      const f = readable(plain[0]);
      if (typeof f === 'string') return fail(f);
      if (f.type !== 'events') return fail('evtxexport: unable to open: unsupported file signature');
      out.push(...f.events!.map((e) => `${e.time}  ${e.level.padEnd(11)} ${String(e.id).padStart(5)}  ${e.source.padEnd(34)} ${e.text}`));
      res.obs.push(...(f.gives ?? []));
      break;
    }
    case 'grep': {
      const [pat, ...targets] = plain;
      if (!pat || !targets.length) return fail('usage: grep [-i] TEXT FILE');
      const test = matcher(pat, has('i'));
      for (const t of targets) {
        const pool = has('r') ? files.filter((f) => f.path.startsWith(path(t) + '/')) : [readable(t)];
        for (const f of pool) {
          if (typeof f === 'string') { res.lines.push({ kind: 'err', text: f }); continue; }
          if (f.type === 'binary' || f.type === 'events') continue;
          const hits = asText(f).split('\n').filter(test);
          out.push(...hits.map((h) => (has('r') || targets.length > 1 ? `${f.path}: ${h}` : h)));
        }
      }
      break;
    }
    case 'file': {
      if (!plain[0]) return fail('usage: file PATH');
      const f = readable(plain[0]);
      if (typeof f === 'string') { out.push(f.includes('directory') && !f.includes('No such') ? `${plain[0]}: directory` : f); break; }
      const kinds = { text: 'UTF-8 Unicode text', mail: 'RFC 822 mail, ASCII text', events: 'MS Windows Vista-8.1 Event Log', binary: f.path.endsWith('.efi') ? 'PE32+ executable (EFI application) x86-64, for MS Windows' : f.path.endsWith('.img') ? 'DOS/MBR boot sector; partition 1 : ID=0xee, start-CHS (0x0,0,2), 976773167 sectors' : 'data', sheet: 'CSV text' };
      out.push(`${plain[0]}: ${kinds[f.type ?? 'text']}`);
      break;
    }
    case 'stat': {
      if (!plain[0]) return fail('stat: missing operand');
      const f = readable(plain[0]);
      if (typeof f === 'string') return fail(f);
      out.push(`  File: ${plain[0]}\n  Size: ${f.size}\nModify: ${f.time}`);
      break;
    }
    case 'lsblk': {
      out.push('NAME          SIZE RO TYPE MOUNTPOINTS', 'nvme0n1       1.8T  0 disk', '├─nvme0n1p1     1G  0 part /boot/efi', '└─nvme0n1p2   1.8T  0 part /');
      for (const d of disks(s)) {
        const n = d.dev.slice(5);
        out.push(`${n.padEnd(11)}${'465.8G'.padStart(7)}  ${d.ro ? 1 : 0} ${d.drive === 'image' ? 'loop' : 'disk'}`);
        if (d.parts) PARTS.forEach((p, i) => {
          const at = Object.entries(s.linux.mounts).find(([, m]) => m.source === `${d.dev}${d.sep}${p.n}`)?.[0] ?? '';
          out.push(`${i === 3 ? '└─' : '├─'}${(n + d.sep + p.n).padEnd(9)}${p.size.padStart(7)}  ${d.ro ? 1 : 0} part ${at}`.trimEnd());
        });
      }
      res.obs.push(...(docked(s, 'original') ? ['drive.detected'] : []));
      break;
    }
    case 'blkid':
      for (const d of disks(s)) if (d.parts) for (const p of PARTS) if (p.fs)
        out.push(`${d.dev}${d.sep}${p.n}: LABEL="${p.label}" UUID="${p.uuid}" TYPE="${p.fs}"`);
      if (!out.length) out.push('/dev/nvme0n1p1: TYPE="vfat"', '/dev/nvme0n1p2: TYPE="ext4"');
      break;
    case 'fdisk': case 'parted': case 'gdisk': {
      if (!has('l')) return fail(`${cmd}: only the listing mode is available on this bench. Try: fdisk -l /dev/sdb`);
      const want = plain[0];
      const found = disks(s).filter((d) => !want || d.dev === want);
      if (want && !found.length) return fail(`fdisk: cannot open ${want}: No such file or directory`);
      if (!found.length) out.push('Disk /dev/nvme0n1: 1.82 TiB (bench system disk)');
      for (const d of found) {
        out.push(`Disk ${d.dev}: 465.76 GiB, ${BYTES} bytes, 976773168 sectors`, ...(d.drive === 'image' ? [] : ['Disk model: Halden S4 500GB']), 'Sector size (logical/physical): 512 bytes / 4096 bytes');
        if (!d.written) { out.push(''); continue; }
        out.push('Disklabel type: gpt', 'Disk identifier: 3D0F6B52-7E1A-4C0B-9B4E-51C2A7709E16', '', `${'Device'.padEnd(13)}${'Start'.padStart(10)}${'End'.padStart(11)}${'Sectors'.padStart(11)}${'Size'.padStart(8)} Type`);
        for (const p of PARTS) out.push(`${(d.dev + d.sep + p.n).padEnd(13)}${String(p.start).padStart(10)}${String(p.end).padStart(11)}${String(p.end - p.start + 1).padStart(11)}${p.size.padStart(8)} ${p.type}`);
        out.push('');
        res.obs.push('drive.gpt');
      }
      break;
    }
    case 'smartctl': {
      const d = plain[0];
      if (!d) return fail('smartctl: please specify a device, for example: smartctl -a /dev/sdb');
      const disk = disks(s).find((x) => x.dev === d);
      if (!disk || disk.drive === 'image') return fail(`Smartctl open device: ${d} failed: No such device`);
      if (!flags.length) return fail('smartctl: say what to print, for example -H for the verdict or -a for everything');
      const orig = disk.drive === 'original';
      const cycles = orig ? 1189 + s.machine.original.powerOns : 6;
      const all = has('a') || has('x');
      if (all || has('i')) out.push('=== START OF INFORMATION SECTION ===', 'Device Model:     Halden S4 500GB', `Serial Number:    ${orig ? SERIAL : 'HS4K26190044'}`, `User Capacity:    ${BYTES.toLocaleString('en-GB')} bytes [500 GB]`, 'Rotation Rate:    Solid State Device', 'SMART support is: Enabled', '');
      if (all || has('H')) { out.push('=== START OF READ SMART DATA SECTION ===', 'SMART overall-health self-assessment test result: PASSED', ''); }
      if (all || has('A')) {
        const row = (id: number, n: string, v: number, w: number, t: number, r: number) => `${String(id).padStart(3)} ${n.padEnd(24)} ${String(v).padStart(3, '0')}   ${String(w).padStart(3, '0')}   ${String(t).padStart(3, '0')}    ${r}`;
        out.push('ID# ATTRIBUTE_NAME           VALUE WORST THRESH RAW_VALUE', row(5, 'Reallocated_Sector_Ct', 100, 100, 10, 0), row(9, 'Power_On_Hours', 98, 98, 0, orig ? 9341 : 3), row(12, 'Power_Cycle_Count', 98, 98, 0, cycles), row(177, 'Wear_Leveling_Count', 96, 96, 0, orig ? 61 : 0), row(187, 'Reported_Uncorrect', 100, 100, 0, 0), row(194, 'Temperature_Celsius', 71, 58, 0, 29), row(197, 'Current_Pending_Sector', 100, 100, 0, 0), row(199, 'UDMA_CRC_Error_Count', 100, 100, 0, 0), '', 'SMART Error Log Version: 1', 'No Errors Logged');
        if (orig) res.obs.push('smart.cycles');
      }
      if (orig && (all || has('A') || has('H'))) res.obs.push('smart.health');
      break;
    }
    case 'dd': {
      const kv = Object.fromEntries(rest.map((a) => a.split(/=(.*)/s).slice(0, 2)));
      if (!kv.if || !kv.of) return fail('dd: give a source and a destination: dd if=SOURCE of=DESTINATION bs=4M');
      const src = kv.if.startsWith('/dev') ? kv.if : path(kv.if);
      const dst = kv.of.startsWith('/dev') ? kv.of : path(kv.of);
      const o = docked(s, 'original');
      const total = `${BYTES} bytes (500 GB, 466 GiB) copied`;
      if (dst.startsWith('/dev/sdb') && o) {
        if (o.blocker) return fail(`dd: error writing '${dst}': Operation not permitted`);
        return { ...res, remark: 'Pell\'s hand comes down over the keyboard before you press Enter. "That destination is the original drive. Read the line again, slowly, from right to left."' };
      }
      if (/^\/dev\/nvme/.test(dst)) return fail('dd: that is the bench\'s own system disk. The command was not run.');
      if (src === '/dev/sdb') {
        if (!o) return fail(`dd: failed to open '${src}': No such file or directory`);
        if (dst === '/dev/sdc') return fail('dd: bench rule: take an image file first, verify it, then write the clone from the image.');
        if (dst !== IMG) return fail(`dd: bench rule: images for this case are stored as ${IMG}`);
        if (s.linux.loop) return fail(`dd: failed to open '${dst}': the image is in use by /dev/loop0. Unmount it first.`);
        s.machine.image = { made: true, altered: s.machine.original.altered };
        s.machine.hashes.image = false;
        out.push('119235+1 records in', '119235+1 records out', `${total}, 1262.9 s, 396 MB/s`);
        res.obs.push('image.made'); res.minutes = 21;
        res.custody = `Image of drive ${SERIAL} taken to orrell.img${o.blocker ? ' through the write blocker' : ' with no write blocker fitted'}.`;
        break;
      }
      if (src === IMG && s.machine.image.made) {
        if (dst !== '/dev/sdc') return fail(`dd: failed to open '${dst}': No such device. The spare drive appears as /dev/sdc when it is docked.`);
        if (!docked(s, 'clone')) return fail("dd: failed to open '/dev/sdc': No such device. Is the spare drive docked?");
        s.machine.clone = { written: true, bcd: false };
        out.push('119235+1 records in', '119235+1 records out', `${total}, 1101.6 s, 454 MB/s`);
        res.obs.push('clone.written'); res.minutes = 18; res.custody = 'Image written to a spare drive, the working clone.';
        break;
      }
      return fail(`dd: failed to open '${kv.if}': No such file or directory`);
    }
    case 'sha256sum': {
      if (!plain.length) return fail('sha256sum: name a file or device');
      for (const p of plain) {
        const full = path(p);
        if (full === '/dev/sdb' && docked(s, 'original')) {
          out.push(`${s.machine.original.altered ? HASH_ALTERED : HASH_RECEIVED}  ${p}`);
          s.machine.hashes.device = true; res.minutes = (res.minutes ?? 0) + 15;
        } else if (full === IMG && s.machine.image.made) {
          out.push(`${s.linux.loop === 'rw' && s.machine.hashes.image === false && s.machine.image.altered && !s.machine.original.altered ? HASH_IMAGE_ALTERED : s.machine.image.altered ? (s.machine.original.altered ? HASH_ALTERED : HASH_IMAGE_ALTERED) : HASH_RECEIVED}  ${p}`);
          s.machine.hashes.image = true; res.minutes = (res.minutes ?? 0) + 12;
        } else if (full === '/dev/sdc' || full.startsWith('/dev/')) res.lines.push({ kind: 'err', text: `sha256sum: ${p}: No such file, or not needed on this bench` });
        else res.lines.push({ kind: 'err', text: `sha256sum: ${p}: only the drive and its image have a recorded fingerprint in this case` });
      }
      if (s.machine.hashes.device && s.machine.hashes.image && s.machine.image.altered === s.machine.original.altered) res.obs.push('image.verified');
      break;
    }
    case 'losetup': {
      if (!plain.length && (has('a') || !flags.length)) { if (s.linux.loop) out.push(`/dev/loop0: (${IMG})`); break; }
      if (has('d') || has('D') || has('detach')) {
        if (Object.values(s.linux.mounts).some((m) => m.source.startsWith('/dev/loop0'))) return fail('losetup: /dev/loop0: detach failed: Device or resource busy');
        s.linux.loop = false; delete s.linux.flat; break;
      }
      const img = plain.find((p) => path(p) === IMG);
      if (!img || !s.machine.image.made) return fail(`losetup: ${plain[0] ?? 'image'}: failed to set up loop device: No such file or directory`);
      if (!has('f') && !plain.includes('/dev/loop0')) return fail('losetup: name a loop device, or use -f to take the first free one.');
      if (s.linux.loop) return fail('losetup: the image is already attached as /dev/loop0');
      s.linux.loop = has('r') ? 'ro' : 'rw';
      if (!has('P')) s.linux.flat = true;
      if (has('show')) out.push('/dev/loop0');
      res.remark = !has('P') ? 'The image is /dev/loop0 now, but without -P nobody looked for the partitions inside it, so there is no /dev/loop0p1. Let it go with losetup -d /dev/loop0, and attach it again with -P.' : !has('show') ? 'It says nothing, and it worked: the image is /dev/loop0 now. With --show it would have told you the name.' : undefined;
      break;
    }
    case 'mount': {
      if (!rest.length) { out.push(...Object.entries(s.linux.mounts).map(([d, m]) => `${m.source} on ${d} type ${m.volume === 'esp' ? 'vfat' : 'ntfs3'} (${m.ro ? 'ro' : 'rw'},relatime)`)); if (!out.length) out.push('/dev/nvme0n1p2 on / type ext4 (rw,relatime)'); break; }
      const oi = rest.indexOf('-o');
      const opts = oi >= 0 ? (rest[oi + 1] ?? '') : '';
      const ti = rest.indexOf('-t');
      const names = rest.filter((a, i) => !a.startsWith('-') && !(oi >= 0 && i === oi + 1) && !(ti >= 0 && i === ti + 1));
      const [src, at] = names;
      if (!src || !at) return fail('mount: give a partition and a directory: mount -o ro /dev/loop0p3 /mnt/windows');
      const dir = path(at);
      const pt = partition(s, src);
      if (!pt) return fail(disks(s).some((d) => d.dev === src) ? `mount: ${at}: wrong fs type, bad option, bad superblock on ${src}. That is a whole disk; mount one of its partitions.` : `mount: ${at}: special device ${src} does not exist.`);
      if (!/^\/mnt\/(esp|windows|recovery)$/.test(dir)) return fail(`mount: ${at}: mount point does not exist. Use /mnt/esp, /mnt/windows or /mnt/recovery.`);
      if (!pt.p.fs) return fail(`mount: ${at}: wrong fs type, bad option, bad superblock on ${src}. The Microsoft reserved partition holds no file system.`);
      if (s.linux.mounts[dir]) return fail(`mount: ${at}: ${s.linux.mounts[dir].source} already mounted on ${at}.`);
      let ro = has('r') || opts.split(',').includes('ro');
      if (!ro && pt.disk.ro) { res.lines.push({ kind: 'out', text: `mount: ${at}: WARNING: source write-protected, mounted read-only.` }); ro = true; }
      if (!ro && pt.disk.drive === 'original') s.machine.original.altered = true;
      if (!ro && pt.disk.drive === 'image') {
        s.machine.image.altered = true; s.machine.hashes.image = false;
        res.remark = 'Mounted read-write. The system updates file system records as it mounts, so the image no longer matches the drive. Unmount it, detach it with losetup -d /dev/loop0 and take a fresh image.';
      }
      s.linux.mounts[dir] = { source: src, volume: pt.p.vol, ro };
      res.obs.push(`mounted.${pt.p.vol}`);
      break;
    }
    case 'umount': {
      const dir = plain[0] && (Object.entries(s.linux.mounts).find(([, m]) => m.source === plain[0])?.[0] ?? path(plain[0]));
      if (!dir) return fail('umount: name a directory');
      if (!s.linux.mounts[dir]) return fail(`umount: ${plain[0]}: not mounted.`);
      if (s.linux.cwd === dir || s.linux.cwd.startsWith(dir + '/')) return fail(`umount: ${plain[0]}: target is busy.`);
      delete s.linux.mounts[dir];
      break;
    }
    case 'fls': {
      const pt = plain[0] && partition(s, plain[0]);
      if (!pt) return fail(plain[0] ? `Error stat(ing) image file (raw_open: image "${plain[0]}" - No such file or directory)` : 'Missing image name. Example: fls -r -d -l /dev/sdb1');
      if (!pt.p.fs) return fail('Cannot determine file system type');
      if (!has('d')) { res.lines.push({ kind: 'err', text: 'fls: only the deleted-entry listing is available on this bench. Add -d.' }); break; }
      if (pt.p.vol !== 'esp' || !has('r')) { out.push(pt.p.vol === 'esp' ? '(no deleted entries in the top directory; add -r to search below it)' : '(no deleted entries of interest)'); break; }
      out.push(has('l')
        ? 'r/r * 2182:\tEFI/Microsoft/Boot/_CD\twritten 2026-11-12 08:52:20\taccessed 2026-11-12\tcreated 2026-02-03 10:14:06\tsize 28672'
        : 'r/r * 2182:\tEFI/Microsoft/Boot/_CD');
      res.obs.push('esp.deleted');
      break;
    }
    case 'ntfsfix': case 'fsck': case 'mkfs': case 'rm': case 'mv': case 'cp': case 'wipefs': case 'fsck.vfat':
      return fail(`${cmd}: not available. This bench reads evidence and does not change it.`);
    case 'reboot': case 'shutdown': case 'exit': return fail('The bench computer stays on. Use the desk to leave.');
    default:
      return fail(`${cmd}: command not found. Type "help" to see what this bench understands.`);
  }

  // Filters after a pipe.
  let text = out.join('\n');
  for (const f of filters) {
    const [fc, ...fa] = splitArgs(f);
    const ls = text.split('\n');
    if (fc === 'grep') {
      const p = fa.find((a) => !a.startsWith('-'));
      if (!p) return fail('usage: ... | grep [-i] TEXT');
      text = ls.filter(matcher(p, fa.some((a) => a.startsWith('-') && a.includes('i')))).join('\n');
    } else if (fc === 'head' || fc === 'tail') {
      const n = Number(fa.join(' ').match(/\d+/)?.[0] ?? 10);
      text = (fc === 'head' ? ls.slice(0, n) : ls.slice(-n)).join('\n');
    } else if (fc === 'sort') text = ls.sort().join('\n');
    else if (fc === 'wc') text = String(ls.length);
    else if (fc !== 'less' && fc !== 'more' && fc !== 'cat') return fail(`${fc}: not available after a pipe on this bench`);
  }
  out.length = 0;
  if (text) out.push(text);
  return done();
}

const matcher = (p: string, i: boolean) => {
  let re: RegExp;
  try { re = new RegExp(p, i ? 'i' : ''); } catch { re = new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), i ? 'i' : ''); }
  return (l: string) => re.test(l);
};

/** Tab completion for commands, devices and paths. */
export function completeLinux(c: CaseDef, s: GameState, line: string): string {
  const m = line.match(/^(.*?)((?:"[^"]*)|\S*)$/s)!;
  const [, head, last] = m;
  const word = last.replace(/^"/, '');
  const finish = (options: string[], prefix: string, tail: (o: string) => string) => {
    const hits = options.filter((o) => o.toLowerCase().startsWith(prefix.toLowerCase()));
    if (!hits.length) return line;
    let common = hits[0];
    for (const h of hits) while (!h.toLowerCase().startsWith(common.toLowerCase())) common = common.slice(0, -1);
    return tail(hits.length === 1 ? hits[0] + '\0' : common);
  };
  if (!head.trim() || head.trim() === 'sudo') return finish(Object.keys(LINUX_COMMANDS), word, (o) => head + o.replace('\0', ' '));
  const eq = word.match(/^(if=|of=)(.*)$/);
  const pre = eq ? eq[1] : '';
  const p = eq ? eq[2] : word;
  if (p.startsWith('/dev/')) {
    const devs = disks(s).flatMap((d) => [d.dev, ...(d.written ? PARTS.map((x) => `${d.dev}${d.sep}${x.n}`) : [])]);
    return finish(devs, p, (o) => head + pre + o.replace('\0', ' '));
  }
  const cut = p.lastIndexOf('/') + 1;
  const dir = p.slice(0, cut);
  const items = list(tree(c, s), resolve(s.linux.cwd, dir || '.')) ?? [];
  return finish(items.filter((e) => e.name).map((e) => e.name + (e.dir ? '/' : '')), p.slice(cut), (o) => {
    const whole = pre + dir + o.replace('\0', '');
    const quote = whole.includes(' ');
    const end = o.endsWith('\0') && !o.includes('/');
    return head + (quote ? `"${whole}${end ? '" ' : ''}` : whole + (end ? ' ' : ''));
  });
}
export { dev as deviceName };
