import { describe, expect, it } from 'vitest';
import { silentWorkstation as c } from '../src/cases';
import { lessons } from '../src/curriculum/curriculum';
import { fromSave, toSave } from '../src/engine/engine';
import { ahead, current as now, guideOf, isDone, newGuide, readGuide, type GuideState, type Step } from '../src/guide';
import { TOOLS } from '../src/ui/ctx';
import { glossary, split } from '../src/ui/Words';
import { defend, Player } from './play';

const { steps } = guideOf(c.id);
const current = (g: GuideState) => now(c.id, g);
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
  reportintro: (p) => p.section('faults', ['legacy', 'bcd'], ['e-fwboot', 'e-esp', 'e-restored']),
  // Exactly what the last hint in each step names.
  repnature: (p) => p.section('nature', ['hand'], ['e-fwlog', 'e-syslog']), repwhen: (p) => p.section('when', ['t2336'], ['e-fwlog', 'e-clock']), repwho: (p) => p.section('who', ['vance'], ['e-badge', 'e-fwlog']),
  repsaid: (p) => p.section('statements', ['untouched', 'left'], ['e-badge', 'e-fwlog']), reporrell: (p) => p.section('orrell', ['planned'], ['e-plan', 'e-badge']), repremedy: (p) => p.section('remedy', ['password', 'secure', 'preserve'], ['e-fwnopw']),
  submitreport: (p) => p.do({ type: 'submit' }),
  defend,
};
const play = (p: Player, t: Step) => { if (t.cmd) p.do({ type: t.shell === 'winre' ? 'winre' : 'linux', line: t.cmd }); else if (t.link) p.tie(t.link.from, t.link.to, t.link.rel); else DO[t.id]?.(p); };

describe('the guide', () => {
  it('has an everyday question and answer for every theory, and plain words for every finding', () => {
    for (const t of c.theories) { expect(t.ask, t.id).toMatch(/\?$/); expect(t.answer.startsWith(t.truth ? 'Yes.' : 'No.'), t.id).toBe(true); }
    for (const e of c.evidence.filter((x) => x.kind !== 'claim')) expect(e.plain, e.id).toBeTruthy();
    const jargon = /firmware|partition|GPT|EFI|legacy|boot|CMOS|SHA/i; for (const x of [...c.theories.flatMap((t) => [t.ask, t.answer]), ...c.evidence.map((e) => e.plain ?? ''), ...c.report.flatMap((r) => [r.ask, ...r.options.map((o) => o.plain ?? o.text)]), ...c.challenges.flatMap((x) => [x.plain, ...x.options.map((o) => o.plain)]), ...steps.flatMap((t) => (t.part ? [t.part.choose, t.part.proof, t.part.wrong, t.see!] : []))]) expect(x).not.toMatch(jargon);
  });
  it('leads from the first question to a closed case, each step finished by its own action and not before', () => {
    const p = new Player('apprentice');
    for (const t of steps) {
      if (t.done) expect(isDone(c, p.s, t), `${t.id} before`).toBe(false);
      for (const id of [...(t.link?.options ?? []).map((o) => o.id), ...(t.part?.offer ?? [])]) expect(p.s.evidence, `${t.id} offers evidence that has been found`).toContain(id);
      if (t.part) { const r = c.report.find((x) => x.id === t.part!.id)!; for (const g of r.cite) expect(g.some((x) => t.part!.offer.includes(x)), t.id).toBe(true); }
      play(p, t);
      if (t.done) expect(isDone(c, p.s, t), `${t.id} after`).toBe(true);
    }
    expect(p.s.phase).toBe('closed'); expect(p.s.machine.original.altered).toBe(false); expect([p.s.returned, p.s.misties, p.s.stumbles]).toEqual([0, 0, 0]);
  });
  it('points at real tools and lessons, explains every result and has one right answer per question', () => {
    expect(new Set(steps.map((t) => t.id)).size).toBe(steps.length);
    for (const t of steps) {
      expect(t.do ?? t.link ?? t.part, t.id).toBeTruthy(); if (t.tool) expect(TOOLS.map((x) => x.id as string)).toContain(t.tool);
      if (t.lesson) expect(lessons.map((l) => l.id)).toContain(t.lesson);
      expect(!!t.done, t.id).toBe(!t.button); if (t.done) expect(t.see, t.id).toBeTruthy();
      if (t.cmd) { expect(t.parts?.length, t.id).toBeGreaterThan(0); for (const x of t.parts!) expect(x, `${t.id}: a comma split this in two`).toHaveLength(2); }
      if (t.ask) expect(t.ask.options.filter((o) => o.ok), t.id).toHaveLength(1);
    }
  });
  it('explains every abbreviation it uses', () => {
    const known = new Set(glossary.flatMap((g) => g.word.split(/[\s-]/)));
    const ok = new Set(['LINTEL', 'MB', 'GB', 'PASSED', 'DISKPART', 'SYSTEM', 'LOG', 'CD', 'S', 'F2']);
    for (const t of steps) for (const w of [t.do ?? '', t.link?.q ?? '', t.why, t.see ?? ''].join(' ').match(/\b[A-Z]{2,}\b/g) ?? []) expect(known.has(w) || ok.has(w), `${t.id}: ${w}`).toBe(true);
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
  it('asks for one link at a time on the board, and quotes the report and the evidence in their own words', () => {
    const board = steps.filter((t) => t.tool === 'board' && t.done); expect(board).toHaveLength(14);
    for (const t of board) { expect(t.link, t.id).toBeTruthy(); if (t.link!.options) expect(t.link!.options.filter((o) => o.ok).map((o) => o.id), t.id).toEqual([t.link!.from]); }
    const words = new Set([...c.evidence.map((e) => e.title), ...c.report.flatMap((r) => r.options.map((o) => o.plain ?? o.text)), 'Case notes']);
    const parts = steps.filter((x) => x.part); expect(parts.map((t) => t.part!.id)).toEqual(c.report.map((r) => r.id));
    for (const t of parts) for (const m of t.part!.answer.matchAll(/“([^”]+)”/g)) expect(words.has(m[1]), `${t.id}: ${m[1]}`).toBe(true);
  });
  it('keeps the place of a player who was part of the way through the old board steps', () => {
    const p = new Player('apprentice'); const upTo = (id: string) => steps.slice(0, steps.findIndex((t) => t.id === id)).map((t) => t.id);
    expect(current(readGuide({ on: true, seen: upTo('legacy1') }, p.s))!.id).toBe('legacy1');
    expect(current(readGuide({ on: true, seen: [...upTo('legacy1'), 'tiefaults'] }, p.s))!.id).toBe('clearbattery');
    // Part of the way through the old report, and saved twice.
    const once = readGuide({ on: true, seen: [...upTo('repstart'), 'reportintro', 'repnature'] }, p.s); expect(current(once)!.id).toBe('repwhen'); expect(readGuide(once, p.s)).toEqual(once);
  });
});
describe('plain words', () => {
  it('marks the longest match once, and leaves paths and commands alone', () => {
    expect(split('The firmware event log is firmware.').filter((b) => b.g).map((b) => b.t)).toEqual(['firmware event log', 'firmware']);
    expect(split('BCD and BCD, /EFI/Microsoft/Boot, bootmgfw.efi, BCD.LOG').filter((b) => b.g).map((b) => b.t)).toEqual(['BCD']);
    expect(split('a b').map((b) => b.t).join('')).toBe('a b');
  });
});
