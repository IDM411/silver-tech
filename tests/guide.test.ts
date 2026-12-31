import { describe, expect, it } from 'vitest';
import { silentWorkstation as c } from '../src/case001';
import { lessons } from '../src/curriculum/curriculum';
import { fromSave, toSave } from '../src/engine/engine';
import { ahead, chapters, current, isDone, newGuide, readGuide, steps, type Step } from '../src/guide';
import { TOOLS } from '../src/ui/ctx';
import { glossary, split } from '../src/ui/Words';
import { defend, Player, writeUp } from './play';

/** What a player does at each step that has no command to run. */
const DO: Record<string, (p: Player) => void> = {
  working: (p) => p.ask('falk', 'working'), untouched: (p) => p.ask('falk', 'untouched'), register: (p) => p.ask('falk', 'register'),
  plug: (p) => p.bench('plug'), symptom: (p) => p.do({ type: 'power', key: 'none' }), setup: (p) => p.do({ type: 'power', key: 'setup' }),
  storage: (p) => p.do({ type: 'firmware', page: 'storage' }), bootpage: (p) => p.do({ type: 'firmware', page: 'boot' }), mainpage: (p) => p.do({ type: 'firmware', page: 'main' }),
  logpage: (p) => p.do({ type: 'firmware', page: 'log' }), securitypage: (p) => p.do({ type: 'firmware', page: 'security' }), leave: (p) => p.do({ type: 'firmwareExit', save: false }),
  unplug: (p) => p.bench('unplug'), strap: (p) => p.bench('strap'), open: (p) => p.bench('open'),
  battery: (p) => { p.do({ type: 'inspect', part: 'battery' }); p.do({ type: 'test', part: 'battery' }); }, dock: (p) => p.do({ type: 'move', drive: 'original', to: 'dock', blocker: true }),
  note: (p) => p.do({ type: 'readFile', volume: 'windows', path: '/Users/torrell/Desktop/thursday.txt' }), events: (p) => p.do({ type: 'readFile', volume: 'windows', path: '/Windows/System32/winevt/Logs/System.evtx' }),
  draft: (p) => { for (const f of ['draft-7.txt', 'payments.csv']) p.do({ type: 'readFile', volume: 'windows', path: `/Users/torrell/Documents/Meridian/${f}` }); },
  achterberg: (p) => p.ask('achterberg', 'update', 'monitor', 'thursday', 'switch'), others: (p) => p.ask('okonjo', 'unplug', 'dark').ask('vance', 'left'),
  documents: (p) => ['register', 'monitor', 'switchlog'].forEach((id) => p.do({ type: 'exhibit', id })), confront: (p) => p.present('falk', 'e-fwlog'),
  dockclone: (p) => p.do({ type: 'move', drive: 'clone', to: 'dock' }), fit: (p) => { p.do({ type: 'move', drive: 'clone', to: 'bay' }); p.bench('plug'); },
  uefi: (p) => { p.do({ type: 'power', key: 'setup' }); p.do({ type: 'firmwareSet', set: { mode: 'uefi' } }); p.do({ type: 'firmwareExit', save: true }); }, second: (p) => p.do({ type: 'power', key: 'none' }),
  stick: (p) => { p.bench('usb'); p.do({ type: 'power', key: 'none' }); }, restored: (p) => { p.bench('usb'); p.do({ type: 'power', key: 'none' }); },
  tiessd: (p) => p.tie('e-smart', 'ssd', 'contradicts'), tiefaults: (p) => { p.tie('e-fwboot', 'legacy'); p.tie('e-gpt', 'legacy'); p.tie('e-esp', 'bcd'); p.tie('e-deleted', 'bcd'); },
  tieinnocent: (p) => { p.tie('e-cmos', 'battery', 'contradicts'); p.tie('e-syslog', 'update', 'contradicts'); p.tie('e-syslog', 'unplug', 'contradicts'); },
  tieclock: (p) => { p.tie('e-clock', 'clock'); p.tie('e-fwlog', 'clock'); }, tiewho: (p) => { p.tie('e-badge', 'vance'); p.tie('e-fwlog', 'vance'); p.tie('e-fwlog', 'hand'); p.tie('e-deleted', 'hand'); },
  reportintro: (p) => p.section('faults', ['legacy', 'bcd'], ['e-fwboot', 'e-esp', 'e-restored']),
  // Exactly the citations that the last hint names.
  reportrest: (p) => { writeUp(p, { faults: [['legacy', 'bcd'], ['e-fwboot', 'e-esp', 'e-restored']], nature: [['hand'], ['e-fwlog', 'e-syslog']], when: [['t2336'], ['e-fwlog', 'e-clock']], who: [['vance'], ['e-badge', 'e-fwlog']], statements: [['untouched', 'left'], ['e-badge', 'e-fwlog']], orrell: [['planned'], ['e-plan', 'e-badge']], remedy: [['password', 'secure', 'preserve'], ['e-fwnopw']] }); p.do({ type: 'submit' }); },
  defend,
};
const play = (p: Player, t: Step) => { if (t.cmd) p.do({ type: t.shell ?? 'linux', line: t.cmd }); else DO[t.id]?.(p); };

describe('the guide', () => {
  it('leads from the first question to a closed case, each step finished by its own action and not before', () => {
    const p = new Player('apprentice');
    for (const t of steps) {
      if (t.done) expect(isDone(c, p.s, t), `${t.id} before`).toBe(false);
      play(p, t);
      if (t.done) expect(isDone(c, p.s, t), `${t.id} after`).toBe(true);
    }
    expect(p.s.phase).toBe('closed'); expect(p.s.machine.original.altered).toBe(false); expect([p.s.returned, p.s.misties, p.s.stumbles]).toEqual([0, 0, 0]);
  });
  it('points at real tools and lessons, explains every result and has one right answer per question', () => {
    expect(new Set(steps.map((t) => t.id)).size).toBe(steps.length);
    for (const t of steps) {
      if (t.tool) expect(TOOLS.map((x) => x.id as string)).toContain(t.tool);
      if (t.lesson) expect(lessons.map((l) => l.id)).toContain(t.lesson);
      expect(!!t.done, t.id).toBe(!t.button); if (t.done) expect(t.see, t.id).toBeTruthy();
      if (t.cmd) { expect(t.parts?.length, t.id).toBeGreaterThan(0); for (const x of t.parts!) expect(x, `${t.id}: a comma split this in two`).toHaveLength(2); }
      if (t.ask) expect(t.ask.options.filter((o) => o.ok), t.id).toHaveLength(1);
    }
  });
  it('explains every abbreviation it uses', () => {
    const known = new Set(glossary.flatMap((g) => g.word.split(/[\s-]/)));
    const ok = new Set(['LINTEL', 'MB', 'GB', 'PASSED', 'DISKPART', 'SYSTEM', 'LOG', 'CD', 'S', 'F2']);
    for (const t of steps) for (const w of [t.do, t.why, t.see ?? ''].join(' ').match(/\b[A-Z]{2,}\b/g) ?? []) expect(known.has(w) || ok.has(w), `${t.id}: ${w}`).toBe(true);
  });
  it('keeps its place in a save, and switches on for beginners with an older save', () => {
    const p = new Player('apprentice'); const g = { on: true, seen: ['welcome'] };
    expect(current(readGuide(JSON.parse(JSON.stringify(g)), p.s))!.id).toBe('working');
    expect(fromSave(c, toSave(p.s))).toEqual(p.s); expect(readGuide(undefined, p.s)).toEqual({ on: true, seen: [] });
    expect(newGuide(new Player('master').s).on).toBe(false);
  });
  it('offers to skip what has already been done, and never past something new', () => {
    const p = new Player('apprentice'); for (const t of steps.slice(0, 7)) play(p, t);
    expect(ahead(c, p.s, newGuide(p.s))).toEqual(steps.slice(0, 7).map((t) => t.id));
  });
  it('gives less help as it goes on', () => { const n = (i: number) => chapters[i].steps.filter((t) => t.stuck).length; expect(n(1) + n(2) + n(3)).toBe(0); expect(n(8)).toBeGreaterThan(3); });
});
describe('plain words', () => {
  it('marks the longest match once, and leaves paths and commands alone', () => {
    expect(split('The firmware event log is firmware.').filter((b) => b.g).map((b) => b.t)).toEqual(['firmware event log', 'firmware']);
    expect(split('BCD and BCD, /EFI/Microsoft/Boot, bootmgfw.efi, BCD.LOG').filter((b) => b.g).map((b) => b.t)).toEqual(['BCD']);
    expect(split('a b').map((b) => b.t).join('')).toBe('a b');
  });
});
