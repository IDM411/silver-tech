/** The Windows Recovery Environment command prompt, as reached from a recovery stick. */
import type { CaseDef, FileDef, GameState } from '../engine/types';
import { asText, find, list, resolve, volume } from './fs';
import type { ShellResult } from './linux';
import { hasBcd } from './machine';

export const WINRE_COMMANDS: Record<string, string> = {
  help: 'List the commands this prompt understands.',
  diskpart: 'Open the disk partitioning tool. Inside it: list disk, select disk 0, list partition, list volume, select volume 1, assign letter=S, remove letter=S, exit.',
  dir: 'dir [PATH] [/a]. List a directory. /a includes hidden and system files.',
  cd: 'cd PATH. Change directory. Type a letter and colon, such as C:, to change drive.',
  type: 'type FILE. Print a text file.',
  bcdedit: 'Show the boot configuration store.',
  bcdboot: 'bcdboot SOURCE [/s VOLUME] [/f UEFI|BIOS|ALL]. Copy fresh boot files and create a new boot configuration store. SOURCE is the Windows directory, such as C:\\Windows.',
  bootrec: 'bootrec /scanos | /rebuildbcd | /fixmbr | /fixboot. Older boot repair tool, written mainly for BIOS systems.',
  chkdsk: 'chkdsk VOLUME. Check a file system. Without /f it only reads.',
  sfc: 'sfc /scannow /offbootdir=C:\\ /offwindir=C:\\Windows. Check Windows system files.',
  cls: 'Clear the screen.',
};

const PELL = 'Pell reaches past you and switches the monitor off. "That would erase the drive. Whatever you were trying to mend, that is not how."';
const letter = (v: string) => v.replace(/[:\\/]+$/, '').toUpperCase();

export function runWinre(c: CaseDef, s: GameState, raw: string): ShellResult {
  const res: ShellResult = { lines: [], obs: [], minutes: 1 };
  const out = (t: string) => { res.lines.push({ kind: 'out', text: t }); return res; };
  const m = s.machine;
  const drive = m.bay && (m.bay === 'original' || m.clone.written) ? m.bay : null;
  const w = s.winre;
  const files = (l: string): FileDef[] | null => {
    if (l === 'X') return [{ path: '/Sources/recovery.txt', size: 212, time: '2026-10-02 11:00', body: 'Windows Recovery Environment.' }];
    const v = w.letters[l];
    if (!v || (v !== 'usb' && !drive)) return null;
    if (v === 'usb') return [{ path: '/sources/boot.wim', size: 612368384, time: '2026-10-02 11:00', type: 'binary' }, { path: '/EFI/Boot/bootx64.efi', size: 2736112, time: '2026-10-02 11:00', type: 'binary' }];
    return volume(c, v, hasBcd(m, drive!));
  };
  const parsePath = (p: string) => {
    const mm = p.match(/^([A-Za-z]):(.*)$/s);
    const [cl, cp] = [w.cwd[0], w.cwd.slice(2).replace(/\\/g, '/') || '/'];
    if (!mm) return { l: cl, p: resolve(cp, p.replace(/\\/g, '/')) };
    return { l: mm[1].toUpperCase(), p: resolve('/', mm[2].replace(/\\/g, '/') || '/') };
  };
  const rebuilt = () => {
    if (drive === 'original') {
      m.original.bcd = true; m.original.altered = true;
      res.custody = 'Boot files written to the original drive. It no longer matches the state in which it was received.';
      res.remark = '"You have just written to the only original we have," Pell says. She does not raise her voice. "It goes in the record, and the record goes in the report."';
    } else m.clone.bcd = true;
    res.obs.push('bcd.rebuilt');
  };

  const line = raw.trim();
  if (w.pending === 'rebuildbcd') {
    w.pending = null;
    return /^[ya]/i.test(line) ? out('The requested system device cannot be found.') : out('The operation completed successfully.');
  }
  if (!line) return res;

  if (w.diskpart) {
    const dp = w.diskpart;
    const l = line.toLowerCase().replace(/\s+/g, ' ');
    const vols = [
      ...(drive ? [{ n: 0, v: 'windows', label: 'Windows', fs: 'NTFS', size: ' 464 GB', info: '' }, { n: 1, v: 'esp', label: 'SYSTEM', fs: 'FAT32', size: ' 100 MB', info: 'Hidden' }, { n: 2, v: 'recovery', label: 'Recovery', fs: 'NTFS', size: ' 723 MB', info: 'Hidden' }] : []),
      ...(m.usb ? [{ n: drive ? 3 : 0, v: 'usb', label: 'RECOVERY', fs: 'FAT32', size: '  14 GB', info: '' }] : []),
    ];
    const let_ = (v: string) => Object.entries(w.letters).find(([, x]) => x === v)?.[0] ?? ' ';
    if (l === 'exit') { w.diskpart = null; return out('\nLeaving DiskPart...'); }
    if (/^(help|\?)$/.test(l)) return out(WINRE_COMMANDS.diskpart);
    if (/^(clean|format|delete|convert|create)/.test(l)) return { ...res, remark: PELL };
    if (/^lis(t)? dis/.test(l)) {
      if (drive) res.obs.push('drive.gpt', ...(drive === 'original' ? ['drive.detected'] : []));
      return out(['', '  Disk ###  Status         Size     Free     Dyn  Gpt', '  --------  -------------  -------  -------  ---  ---', ...(m.bay ? [drive ? '  Disk 0    Online          465 GB      0 B        *' : '  Disk 0    Online          465 GB   465 GB'] : []), ...(m.usb ? [`  Disk ${m.bay ? 1 : 0}    Online           14 GB      0 B`] : [])].join('\n'));
    }
    if (/^lis(t)? vol/.test(l)) return out(['', '  Volume ###  Ltr  Label        Fs     Type        Size     Status     Info', '  ----------  ---  -----------  -----  ----------  -------  ---------  --------', ...vols.map((v) => `  Volume ${v.n}     ${let_(v.v)}   ${v.label.padEnd(11)}  ${v.fs.padEnd(5)}  ${(v.v === 'usb' ? 'Removable' : 'Partition').padEnd(10)}  ${v.size}  Healthy    ${v.info}`)].join('\n'));
    const sel = l.match(/^sel(?:ect)? dis(?:k)?[ =](\d)$/);
    if (sel) { if (+sel[1] !== 0 || !m.bay) return out('The disk you specified is not valid.'); dp.disk = true; return out('\nDisk 0 is now the selected disk.'); }
    if (/^lis(t)? par/.test(l)) {
      if (!dp.disk) return out('\nThere is no disk selected to list partitions.\nSelect a disk and try again.');
      if (!drive) return out('\nThere are no partitions on this disk to show.');
      return out('\n  Partition ###  Type              Size     Offset\n  -------------  ----------------  -------  -------\n  Partition 1    System             100 MB  1024 KB\n  Partition 2    Reserved            16 MB   101 MB\n  Partition 3    Primary            464 GB   117 MB\n  Partition 4    Recovery           723 MB   465 GB');
    }
    const sp = l.match(/^sel(?:ect)? par(?:tition)?[ =](\d)$/);
    if (sp) {
      if (!dp.disk) return out('\nThere is no disk selected.\nSelect a disk and try again.');
      const v = ({ 1: 'esp', 3: 'windows', 4: 'recovery' } as Record<string, string>)[sp[1]];
      if (!drive || !v) return out('\nThe specified partition is not valid.\nPlease select a valid partition.');
      dp.volume = v; return out(`\nPartition ${sp[1]} is now the selected partition.`);
    }
    const sv = l.match(/^sel(?:ect)? vol(?:ume)?[ =](\w)$/);
    if (sv) {
      const v = vols.find((x) => String(x.n) === sv[1] || let_(x.v).toLowerCase() === sv[1]);
      if (!v) return out('\nThe volume you selected is not valid or does not exist.');
      dp.volume = v.v; return out(`\nVolume ${v.n} is the selected volume.`);
    }
    const as = l.match(/^ass(?:ign)?(?: letter ?[= ] ?([a-z]):?)?$/);
    if (as) {
      if (!dp.volume) return out('\nThere is no volume specified.\nPlease specify a volume and try again.');
      const to = as[1]?.toUpperCase() ?? 'S';
      if (to === 'X' || (w.letters[to] && w.letters[to] !== dp.volume)) return out('\nThe specified drive letter is not free to be assigned.');
      const old = let_(dp.volume);
      if (old !== ' ') delete w.letters[old];
      w.letters[to] = dp.volume;
      return out('\nDiskPart successfully assigned the drive letter or mount point.');
    }
    if (/^rem(ove)?/.test(l)) { const o = dp.volume ? let_(dp.volume) : ' '; if (o !== ' ') delete w.letters[o]; return out('\nDiskPart successfully removed the drive letter or mount point.'); }
    if (/^(detail|rescan|online|offline|attributes|active)/.test(l)) return out('That DiskPart command is not simulated here.');
    return out(WINRE_COMMANDS.diskpart);
  }

  const args = [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((x) => x[1] ?? x[2]);
  const cmd = args[0].toLowerCase().replace(/\.exe$/, '');
  const rest = args.slice(1);
  if (/^[a-z]:$/.test(cmd)) {
    const l = cmd[0].toUpperCase();
    if (!files(l)) return out('The system cannot find the drive specified.');
    w.cwd = `${l}:\\`; return res;
  }
  switch (cmd) {
    case 'help': case '?':
      res.minutes = 0;
      return out(['This prompt simulates part of the Windows recovery command line.', '', ...Object.entries(WINRE_COMMANDS).map(([k, v]) => `${k.toUpperCase().padEnd(10)}${v}`)].join('\n'));
    case 'cls': return { ...res, clear: true, minutes: 0 };
    case 'exit': return out('Use the power button on the bench to leave the recovery environment.');
    case 'diskpart':
      w.diskpart = { disk: false, volume: null };
      return out('\nMicrosoft DiskPart\n\nOn computer: MININT-7Q2K1F');
    case 'cd': case 'chdir': {
      if (!rest[0]) return out(w.cwd);
      const { l, p } = parsePath(rest.join(' '));
      const f = files(l);
      if (!f || !list(f, p)) return out('The system cannot find the path specified.');
      w.cwd = `${l}:${p.replace(/\//g, '\\')}`; return res;
    }
    case 'dir': {
      const target = rest.find((a) => !a.startsWith('/')) ?? '.';
      const { l, p } = parsePath(target);
      const f = files(l);
      if (!f) return out('The system cannot find the path specified.');
      const items = list(f, p) ?? (find(f, p) ? [{ name: p.split('/').pop()!, dir: false, size: find(f, p)!.size, time: find(f, p)!.time }] : null);
      if (!items) return out(' File Not Found');
      if (w.letters[l] === 'esp' && p.toLowerCase() === '/efi/microsoft/boot' && !hasBcd(m, drive!)) res.obs.push('esp.listed');
      const n = items.filter((x) => !x.dir);
      return out(` Directory of ${l}:${p.replace(/\//g, '\\')}\n\n${items.map((e) => `${e.time.slice(8, 10)}/${e.time.slice(5, 7)}/${e.time.slice(0, 4)}  ${e.time.slice(11, 16)}    ${e.dir ? '<DIR>         ' : e.size.toLocaleString('en-GB').padStart(14)} ${e.name}`).join('\n')}\n${String(n.length).padStart(16)} File(s) ${n.reduce((a, x) => a + x.size, 0).toLocaleString('en-GB').padStart(14)} bytes`);
    }
    case 'type': case 'more': {
      if (!rest[0]) return out('The syntax of the command is incorrect.');
      const { l, p } = parsePath(rest.join(' '));
      const f = files(l) && find(files(l)!, p);
      if (!f) return out('The system cannot find the file specified.');
      if (f.type === 'binary' || f.type === 'events') return out('(binary data)');
      res.obs.push(...(f.gives ?? []));
      return out(asText(f));
    }
    case 'bcdedit':
      if (!drive || !hasBcd(m, drive)) return out('The boot configuration data store could not be opened.\nThe system cannot find the file specified.');
      return out('Windows Boot Manager\n--------------------\nidentifier              {bootmgr}\ndevice                  partition=\\Device\\HarddiskVolume1\npath                    \\EFI\\Microsoft\\Boot\\bootmgfw.efi\ndescription             Windows Boot Manager\ntimeout                 30\n\nWindows Boot Loader\n-------------------\nidentifier              {default}\ndevice                  partition=C:\npath                    \\Windows\\system32\\winload.efi\ndescription             Windows 11');
    case 'bcdboot': {
      if (!rest[0]) return out(WINRE_COMMANDS.bcdboot);
      const { l, p } = parsePath(rest[0]);
      const f = files(l);
      if (!f || w.letters[l] !== 'windows' || p.toLowerCase() !== '/windows') return out(`BFSVC Error: Could not open the BCD template store. Status = [c000000f]\nFailure when attempting to copy boot files.`);
      const opt = (k: string) => { const i = rest.findIndex((a) => a.toLowerCase() === k); return i < 0 ? null : (rest[i + 1] ?? ''); };
      const sv = opt('/s'); const fw = (opt('/f') ?? (m.winreMode === 'uefi' ? 'UEFI' : 'BIOS')).toUpperCase();
      if (!['UEFI', 'BIOS', 'ALL'].includes(fw)) return out(WINRE_COMMANDS.bcdboot);
      if (sv === null && opt('/f') !== null) return out('/f needs /s as well. Name the system partition with /s, for example: bcdboot C:\\Windows /s S: /f UEFI');
      if (sv !== null && w.letters[letter(sv)] !== 'esp') return out('Failure when attempting to copy boot files.');
      if (sv === null && m.winreMode === 'legacy') return out('Failure when attempting to copy boot files.');
      if (fw === 'BIOS') return out('Boot files successfully created.');
      rebuilt();
      return out('Boot files successfully created.');
    }
    case 'bootrec': {
      const f = (rest[0] ?? '').toLowerCase();
      if (f === '/fixmbr') {
        if (drive === 'original') { m.original.altered = true; res.remark = '"That wrote to the first sector of the original," Pell says. "It changed nothing useful, and we now have to declare it."'; res.custody = 'Boot code written to the first sector of the original drive.'; }
        return out('The operation completed successfully.');
      }
      if (f === '/fixboot') return out('Access is denied.');
      if (f === '/scanos') return out(`Scanning all disks for Windows installations.\n\nPlease wait, since this may take a while...\n\nSuccessfully scanned Windows installations.\nTotal identified Windows installations: ${drive ? 1 : 0}${drive ? '\n[1]  C:\\Windows' : ''}\nThe operation completed successfully.`);
      if (f === '/rebuildbcd') {
        if (!drive) return out('Total identified Windows installations: 0\nThe operation completed successfully.');
        w.pending = 'rebuildbcd';
        return out('Scanning all disks for Windows installations.\n\nPlease wait, since this may take a while...\n\nSuccessfully scanned Windows installations.\nTotal identified Windows installations: 1\n[1]  C:\\Windows\nAdd installation to boot list? Yes(Y)/No(N)/All(A):');
      }
      return out(WINRE_COMMANDS.bootrec);
    }
    case 'chkdsk': {
      const l = letter(rest.find((a) => !a.startsWith('/')) ?? w.cwd[0]);
      const v = w.letters[l];
      if (!v || v === 'usb' || !drive) return out('Cannot open volume for direct access.');
      if (rest.some((a) => /^\/[fr]$/i.test(a)) && drive === 'original') { m.original.altered = true; res.custody = 'A repairing file system check was run on the original drive.'; res.remark = '"With /f it writes," Pell says. "On the original. Make a note of it."'; }
      return out(v === 'esp' ? 'The type of the file system is FAT32.\nVolume SYSTEM\nWindows has scanned the file system and found no problems.\nNo further action is required.' : 'The type of the file system is NTFS.\nVolume label is Windows.\n\nWindows has scanned the file system and found no problems.\nNo further action is required.\n\n         0 KB in bad sectors.');
    }
    case 'sfc':
      if (!drive || !rest.some((a) => /^\/off/i.test(a))) return out('There is a system repair pending which requires reboot to complete, or no offline Windows directory was named.\nExample: sfc /scannow /offbootdir=C:\\ /offwindir=C:\\Windows');
      res.minutes = 11;
      return out('Beginning system scan.  This process will take some time.\n\nWindows Resource Protection did not find any integrity violations.');
    case 'format': case 'clean': return { ...res, remark: PELL };
    case 'del': case 'copy': case 'xcopy': case 'robocopy': case 'ren': case 'move': return out(`${cmd}: not simulated here. bcdboot copies the files that are needed.`);
    default: return out(`'${args[0]}' is not recognized as an internal or external command,\noperable program or batch file.`);
  }
}

export const winrePrompt = (s: GameState) => (s.winre.diskpart ? 'DISKPART>' : s.winre.pending ? '' : `${s.winre.cwd}>`);
