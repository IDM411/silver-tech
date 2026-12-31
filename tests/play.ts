import { apply, newGame } from '../src/engine/engine';
import type { Action, Difficulty, GameState } from '../src/engine/types';
import { silentWorkstation as c } from '../src/case001';

/** Drives the engine the way the interface does. */
export class Player {
  s: GameState;
  messages: string[] = [];
  constructor(d: Difficulty = 'investigator') { this.s = apply(c, newGame(c, d), { type: 'accept' }).state; }
  do(a: Action) { const o = apply(c, this.s, a); this.s = o.state; if (o.message) this.messages.push(o.message.text); return o; }
  ask(who: string, ...topics: string[]) { topics.forEach((topic) => this.do({ type: 'ask', who, topic })); return this; }
  present(who: string, evidence: string) { return this.do({ type: 'present', who, evidence }); }
  sh(...lines: string[]) { return lines.map((line) => { const n = this.s.linux.lines.length; this.do({ type: 'linux', line }); return this.s.linux.lines.slice(n + 1).map((l) => l.text).join('\n'); }).join('\n'); }
  re(...lines: string[]) { return lines.map((line) => { const n = this.s.winre.lines.length; this.do({ type: 'winre', line }); return this.s.winre.lines.slice(n + 1).map((l) => l.text).join('\n'); }).join('\n'); }
  bench(...d: ('plug' | 'unplug' | 'strap' | 'open' | 'close' | 'powerOff' | 'usb')[]) { d.forEach((x) => this.do({ type: 'bench', do: x })); return this; }
  tie(from: string, to: string, rel: 'supports' | 'contradicts' = 'supports') { return this.do({ type: 'tie', from, to, rel }); }
  section(id: string, choices: string[], cites: string[]) { this.do({ type: 'draft', section: id, choices, cites }); return this; }
}

export function symptomAndFirmware(p: Player) {
  p.bench('plug'); p.do({ type: 'power', key: 'none' }); p.do({ type: 'power', key: 'setup' });
  for (const page of ['main', 'storage', 'boot', 'security', 'log']) p.do({ type: 'firmware', page });
  p.do({ type: 'firmwareExit', save: false });
}
export function openUp(p: Player) {
  p.do({ type: 'inspect', part: 'seam' }); p.do({ type: 'inspect', part: 'usbport' });
  p.bench('unplug', 'strap', 'open'); p.do({ type: 'test', part: 'battery' });
}
export function dockOriginal(p: Player, blocker = true) { p.do({ type: 'move', drive: 'original', to: 'dock', blocker }); }
export function image(p: Player) { p.sh('smartctl -a /dev/sdb', 'fdisk -l /dev/sdb', 'dd if=/dev/sdb of=orrell.img bs=4M status=progress', 'sha256sum /dev/sdb orrell.img'); }
export function readImage(p: Player) {
  p.sh('losetup -rPf --show orrell.img', 'mount -o ro /dev/loop0p1 /mnt/esp', 'mount -o ro /dev/loop0p3 /mnt/windows', 'ls -l /mnt/esp/EFI/Microsoft/Boot', 'fls -r -d -l /dev/loop0p1',
    'evtxexport /mnt/windows/Windows/System32/winevt/Logs/System.evtx', 'cat /mnt/windows/Users/torrell/Desktop/thursday.txt',
    'cat /mnt/windows/Users/torrell/Documents/Meridian/draft-7.txt', 'cat /mnt/windows/Users/torrell/Documents/Meridian/payments.csv',
    'cat "/mnt/windows/Users/torrell/Mail/2026-11-12 Vance - the draft.eml"');
}
export function cloneAndRepair(p: Player) {
  p.do({ type: 'move', drive: 'clone', to: 'dock' });
  p.sh('dd if=orrell.img of=/dev/sdc bs=4M');
  p.do({ type: 'move', drive: 'clone', to: 'bay' });
  p.bench('close', 'plug'); p.do({ type: 'power', key: 'setup' });
  p.do({ type: 'firmwareSet', set: { mode: 'uefi' } }); p.do({ type: 'firmwareExit', save: true });
  p.do({ type: 'power', key: 'none' });
  p.bench('usb'); p.do({ type: 'power', key: 'none' });
  p.re('diskpart', 'list volume', 'select volume 1', 'assign letter=S', 'exit', 'dir S:\\EFI\\Microsoft\\Boot', 'bcdboot C:\\Windows /s S: /f UEFI');
  p.bench('usb'); p.do({ type: 'power', key: 'none' });
}
export function interviews(p: Player) {
  p.ask('falk', 'working', 'untouched', 'story', 'register').ask('achterberg', 'update', 'monitor', 'thursday', 'switch').ask('okonjo', 'unplug', 'dark', 'people').ask('vance', 'left');
  for (const id of ['register', 'monitor', 'switchlog']) p.do({ type: 'exhibit', id });
}
export function confront(p: Player) { p.present('falk', 'e-fwlog'); p.present('vance', 'e-badge'); p.present('vance', 'e-fwlog'); }
export function board(p: Player) {
  p.tie('e-fwboot', 'legacy'); p.tie('e-gpt', 'legacy'); p.tie('e-esp', 'bcd'); p.tie('e-deleted', 'bcd');
  p.tie('e-clock', 'clock'); p.tie('e-fwlog', 'clock'); p.tie('e-badge', 'vance'); p.tie('e-fwlog', 'vance');
  p.tie('e-fwlog', 'hand'); p.tie('e-deleted', 'hand');
  p.tie('e-smart', 'ssd', 'contradicts'); p.tie('e-cmos', 'battery', 'contradicts'); p.tie('e-syslog', 'update', 'contradicts'); p.tie('e-syslog', 'unplug', 'contradicts'); p.tie('e-switch', 'achterberg', 'contradicts');
}
export const GOOD: Record<string, [string[], string[]]> = {
  faults: [['legacy', 'bcd'], ['e-restored', 'e-fwboot', 'e-esp']],
  nature: [['hand'], ['e-fwlog', 'e-syslog', 'e-deleted']],
  when: [['t2336'], ['e-fwlog', 'e-clock']],
  who: [['vance'], ['e-badge', 'e-fwlog', 'e-clock', 'e-switch']],
  statements: [['untouched', 'left'], ['e-badge', 'e-cycles']],
  orrell: [['planned'], ['e-plan', 'e-badge']],
  remedy: [['password', 'secure', 'preserve', 'backup'], ['e-fwnopw', 'e-fwboot', 'e-ntfs']],
};
export function writeUp(p: Player, over: Partial<typeof GOOD> = {}) { for (const [id, [ch, ci]] of Object.entries({ ...GOOD, ...over }) as [string, [string[], string[]]][]) p.section(id, ch, ci); }
export function defend(p: Player) { for (const [a, b] of [['clock', 'shift'], ['badge', 'limits'], ['integrity', 'hash'], ['altered', 'own']]) p.do({ type: 'defend', challenge: a, option: b }); }

export function investigate(p: Player) { interviews(p); symptomAndFirmware(p); openUp(p); dockOriginal(p); image(p); readImage(p); confront(p); board(p); cloneAndRepair(p); return p; }
