import { describe, expect, it } from 'vitest';
import { completeLinux, HASH_RECEIVED } from '../src/sim/linux';
import { bootTarget, newMachine, setFirmware } from '../src/sim/machine';
import { silentWorkstation as c } from '../src/case001';
import { cloneAndRepair, dockOriginal, image, openUp, Player } from './play';

const ready = () => { const p = new Player(); openUp(p); dockOriginal(p); return p; };
const inWinre = (mode: 'uefi' | 'legacy') => {
  const p = ready(); p.sh('dd if=/dev/sdb of=orrell.img'); p.do({ type: 'move', drive: 'clone', to: 'dock' }); p.sh('dd if=orrell.img of=/dev/sdc'); p.do({ type: 'move', drive: 'clone', to: 'bay' });
  p.bench('usb', 'plug'); p.do({ type: 'power', key: 'setup' }); p.do({ type: 'firmwareSet', set: { mode } }); p.do({ type: 'firmwareExit', save: true }); p.do({ type: 'power', key: 'none' });
  return p;
};

describe('firmware and boot', () => {
  it('needs both repairs, in every combination', () => {
    const at = (mode: 'uefi' | 'legacy', bcd: boolean) => { const m = newMachine(); m.fw.mode = mode; m.original.bcd = bcd; return bootTarget(m).screen; };
    expect([at('legacy', false), at('legacy', true), at('uefi', false), at('uefi', true)]).toEqual(['nodevice', 'nodevice', 'bcderror', 'windows']);
  });
  it('starts Windows with Secure Boot on or off, but never on in legacy mode', () => {
    const m = newMachine(); m.fw = setFirmware(m.fw, { mode: 'uefi', secureBoot: true }); m.original.bcd = true; expect(bootTarget(m).screen).toBe('windows');
    expect(setFirmware(m.fw, { mode: 'legacy' }).secureBoot).toBe(false);
  });
  it('finds nothing with an empty bay or an unwritten spare', () => { const m = newMachine(); m.fw.mode = 'uefi'; m.bay = null; expect(bootTarget(m).screen).toBe('nodevice'); m.bay = 'clone'; expect(bootTarget(m).screen).toBe('nodevice'); });
  it('keeps hands out of a live machine', () => {
    const p = new Player(); p.bench('plug', 'open'); expect(p.s.machine.open).toBe(false);
    p.bench('unplug', 'open'); p.do({ type: 'move', drive: 'original', to: 'dock', blocker: true }); expect(p.s.machine.bay).toBe('original');
    p.bench('strap'); p.do({ type: 'move', drive: 'original', to: 'dock', blocker: true }); expect(p.s.machine.bay).toBeNull();
  });
});

describe('bench shell', () => {
  it('counts every power-on of the original drive', () => {
    const p = new Player(); p.bench('plug'); p.do({ type: 'power', key: 'none' }); p.do({ type: 'power', key: 'none' }); openUp(p); dockOriginal(p);
    expect(p.sh('smartctl -A /dev/sdb | grep Cycle')).toMatch(/1192$/);
  });
  it('has partitions that fill the disk without overlap', () => {
    const rows = ready().sh('fdisk -l /dev/sdb').split('\n').filter((l) => /^\/dev\/sdb\d/.test(l)).map((l) => l.trim().split(/\s+/).slice(1, 4).map(Number));
    expect(rows).toHaveLength(4);
    rows.forEach(([s, e, n], i) => { expect(e - s + 1).toBe(n); if (i) expect(s).toBe(rows[i - 1][1] + 1); });
    expect(rows[3][1]).toBeLessThan(976773168 - 33);
  });
  it('protects the original behind the blocker and by house rule', () => {
    const p = ready(); p.sh('dd if=/dev/sdb of=orrell.img'); expect(p.sh('dd if=orrell.img of=/dev/sdb')).toContain('Operation not permitted');
    expect(p.sh('mount /dev/sdb3 /mnt/windows')).toContain('write-protected'); expect(p.s.machine.original.altered).toBe(false);
  });
  it('verifies an image, and notices when the image is later changed', () => {
    const p = ready(); image(p); expect(p.s.evidence).toContain('e-image'); expect(p.sh('sha256sum orrell.img')).toContain(HASH_RECEIVED);
    p.sh('losetup -Pf orrell.img', 'mount /dev/loop0p3 /mnt/windows'); expect(p.sh('sha256sum orrell.img')).not.toContain(HASH_RECEIVED);
    p.sh('umount /mnt/windows', 'losetup -d /dev/loop0', 'dd if=/dev/sdb of=orrell.img'); expect(p.sh('sha256sum orrell.img')).toContain(HASH_RECEIVED);
  });
  it('shows a deleted FAT short name without its first letter', () => { const o = ready().sh('fls -r -d -l /dev/sdb1'); expect(o).toContain('/_CD'); expect(o).toContain('08:52:20'); });
  it('completes commands, devices and names with spaces', () => {
    const p = ready(); p.sh('mount -o ro /dev/sdb3 /mnt/windows');
    expect(completeLinux(c, p.s, 'smar')).toBe('smartctl '); expect(completeLinux(c, p.s, 'mount -o ro /dev/sdb1')).toBe('mount -o ro /dev/sdb1 ');
    expect(completeLinux(c, p.s, 'cat /mnt/windows/Users/torrell/Mail/2026-08')).toBe('cat "/mnt/windows/Users/torrell/Mail/2026-08-21 Achterberg - ticket 2207.eml" ');
    expect(completeLinux(c, p.s, 'dd if=/dev/sd')).toBe('dd if=/dev/sdb');
  });
  it('answers nonsense without breaking', () => { const p = ready(); for (const l of ['', '   ', '|', 'ls |', 'grep', 'cat', 'cd ..', 'cd ../../..', 'ls', 'rm -rf /', 'foo', 'ls "', 'mount a', 'mount -o', 'dd', 'dd if', 'man', 'find -name', 'grep [ intake.txt', 'fls', 'sha256sum x']) expect(() => p.sh(l)).not.toThrow(); });
});

describe('recovery console', () => {
  it('rebuilds with bcdboot, with or without a letter for the system partition', () => {
    const a = inWinre('uefi'); expect(a.re('bcdboot C:\\Windows')).toContain('successfully created'); expect(a.s.machine.clone.bcd).toBe(true);
    const n = inWinre('uefi'); expect(n.re('bcdboot C:\\Windows /f UEFI')).toContain('/f needs /s'); expect(n.s.machine.clone.bcd).toBe(false);
    const b = inWinre('uefi'); expect(b.re('bcdboot C:\\Windows /s S: /f UEFI')).toContain('Failure'); expect(b.s.machine.clone.bcd).toBe(false);
  });
  it('does not repair UEFI start-up from a legacy session unless told to', () => {
    const p = inWinre('legacy'); expect(p.re('bcdboot C:\\Windows')).toContain('Failure'); p.re('diskpart', 'sel vol 1', 'assign letter=S', 'exit', 'bcdboot C:\\Windows /s S: /f BIOS'); expect(p.s.machine.clone.bcd).toBe(false);
    p.re('bcdboot C:\\Windows /s S: /f UEFI'); expect(p.s.machine.clone.bcd).toBe(true);
  });
  it('lets the BIOS-era commands succeed uselessly', () => { const p = inWinre('uefi'); expect(p.re('bootrec /fixmbr')).toContain('successfully'); expect(p.re('bootrec /fixboot')).toBe('Access is denied.'); expect(p.re('bootrec /rebuildbcd', 'y')).toContain('cannot be found'); expect(p.s.machine.clone.bcd).toBe(false); });
  it('refuses to erase a disk', () => { const p = inWinre('uefi'); expect(p.re('diskpart', 'select disk 0', 'clean')).toContain('Pell'); });
  it('marks the original as altered when it is repaired in place', () => {
    const p = new Player(); p.bench('usb', 'plug'); p.do({ type: 'power', key: 'setup' }); p.do({ type: 'firmwareSet', set: { mode: 'uefi' } }); p.do({ type: 'firmwareExit', save: true }); p.do({ type: 'power', key: 'none' });
    p.re('bcdboot C:\\Windows'); expect(p.s.machine.original.altered).toBe(true);
  });
  it('starts Windows after the full repair', () => { const p = ready(); image(p); cloneAndRepair(p); expect(p.s.machine.screen).toBe('windows'); });
  it('answers nonsense without breaking', () => { const p = inWinre('uefi'); for (const l of ['', '"', 'cd', 'cd q', 'Z:', 'dir Z:\\', 'type', 'bcdboot', 'bcdboot x', 'diskpart', 'sel', 'list', 'assign', 'exit', 'foo']) expect(() => p.re(l)).not.toThrow(); });
});
