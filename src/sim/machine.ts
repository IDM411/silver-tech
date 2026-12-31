/**
 * The workstation on the bench: power, panels, drives, firmware and what happens at power-on.
 * Pure functions. Behaviour follows real PC firmware; see docs/simulation-notes.md.
 */
export type DriveId = 'original' | 'clone';
export type Screen = 'off' | 'setup' | 'nodevice' | 'bcderror' | 'windows' | 'winre';

export interface MachineState {
  plugged: boolean;
  open: boolean;
  strap: boolean;
  usb: boolean;
  bay: DriveId | null;
  dock: { drive: DriveId; blocker: boolean }[];
  screen: Screen;
  /** Firmware settings in force, and the unsaved copy while Setup is open. */
  fw: Firmware;
  edit: Firmware | null;
  /** How the recovery environment was started. bcdboot behaves differently in each. */
  winreMode: 'uefi' | 'legacy';
  original: { powerOns: number; altered: boolean; bcd: boolean };
  clone: { written: boolean; bcd: boolean };
  image: { made: boolean; altered: boolean };
  hashes: { device: boolean; image: boolean };
  log: { minutes: number; text: string }[];
}
export interface Firmware {
  mode: 'uefi' | 'legacy';
  secureBoot: boolean;
  first: 'usb' | 'sata';
  adminPassword: boolean;
}

export const newMachine = (): MachineState => ({
  plugged: false, open: false, strap: false, usb: false,
  bay: 'original', dock: [], screen: 'off',
  fw: { mode: 'legacy', secureBoot: false, first: 'usb', adminPassword: false },
  edit: null, winreMode: 'uefi',
  original: { powerOns: 0, altered: false, bcd: false },
  clone: { written: false, bcd: false },
  image: { made: false, altered: false },
  hashes: { device: false, image: false },
  log: [],
});

export const hasBcd = (m: MachineState, d: DriveId) => (d === 'original' ? m.original.bcd : m.clone.bcd);

/** What the firmware finds when it works through its boot order. */
export function bootTarget(m: MachineState): { screen: Screen; log: string } {
  const sata = (): { screen: Screen; log: string } | null => {
    if (!m.bay) return null;
    if (m.bay === 'clone' && !m.clone.written) return null;
    // Legacy firmware runs code from the disk's first sector. On this GPT disk that sector
    // is only a protective MBR with no boot code, so there is nothing to start.
    if (m.fw.mode === 'legacy') return null;
    return hasBcd(m, m.bay)
      ? { screen: 'windows', log: 'Boot: Windows Boot Manager (Halden S4 500GB)' }
      : { screen: 'bcderror', log: 'Boot: Windows Boot Manager (Halden S4 500GB)' };
  };
  // The recovery stick carries both kinds of loader and Microsoft's signature,
  // so it starts in either mode and with Secure Boot on.
  const usb = () => (m.usb ? { screen: 'winre' as Screen, log: 'Boot: USB storage "RECOVERY"' } : null);
  const order = m.fw.first === 'usb' ? [usb, sata] : [sata, usb];
  for (const step of order) {
    const r = step();
    if (r) return r;
  }
  return { screen: 'nodevice', log: 'No bootable device found' };
}

/** The firmware does not allow Secure Boot in legacy mode, as on real boards. */
export function setFirmware(cur: Firmware, set: Partial<Firmware>): Firmware {
  const next = { ...cur, ...set };
  if (next.mode === 'legacy') next.secureBoot = false;
  return next;
}
