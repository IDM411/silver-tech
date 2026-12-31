import { describe, expect, it } from 'vitest';
import { apply, assess, claimStatus, coincidences, fromSave, isRootCause, newGame, theoryStatus, toSave } from '../src/engine/engine';
import type { Difficulty } from '../src/engine/types';
import { validateCase } from '../src/engine/validate';
import { silentWorkstation as c } from '../src/case001';
import { TOOLS } from '../src/ui/ctx';
import { grouped } from '../src/ui/evidence';
import { tidy } from '../src/ui/layout';
import { board, cloneAndRepair, confront, defend, dockOriginal, GOOD, image, interviews, investigate, openUp, Player, readImage, symptomAndFirmware, writeUp } from './play';

const LEVELS: Difficulty[] = ['apprentice', 'investigator', 'consulting', 'master'];

describe('case pack', () => {
  it('has no broken references or unreachable evidence', () => expect(validateCase(c)).toEqual([]));
  it('is caught by the validator when it is broken', () => {
    const b = structuredClone(c); b.evidence[0].when = ['nowhere']; b.report[0].cite = []; b.theories[0].contradicts = ['ghost'];
    expect(validateCase(b)).toHaveLength(3);
  });
});

it('sorts every item of evidence into exactly one named group', () => {
  const ids = c.groups.map((g) => g.id); for (const e of c.evidence) expect(ids, e.id).toContain(e.group);
  const p = investigate(new Player()); const shown = grouped(c, p.s).flatMap((g) => g.items.map((e) => e.id)); expect([...shown].sort()).toEqual([...p.s.evidence].sort());
  for (const e of c.evidence) expect(e.group === 'said', e.id).toBe(e.kind === 'claim');
});
it('ties every statement to a person whose notes can show it', () => { for (const e of c.evidence.filter((x) => x.kind === 'claim')) expect(c.characters.map((p) => p.name), e.id).toContain(e.source); for (const p of c.characters) expect(p.who).toBeTruthy(); });
it('lays out a full board with no card on top of another', () => {
  const p = investigate(new Player('apprentice')); const on = Object.fromEntries([...c.theories.map((t) => t.id), ...p.s.evidence].map((i) => [i, { x: 0, y: 0 }]));
  const at = Object.values(tidy(c, p.s, on)); expect(at).toHaveLength(Object.keys(on).length);
  at.forEach((a, i) => at.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) >= 205 || Math.abs(a.y - b.y) >= 100).toBe(true)));
});
it('sends every hint to a tool that exists', () => c.hints.forEach((h) => expect(TOOLS.map((t) => t.id as string)).toContain(h.tool)));

describe('solving the case', () => {
  it.each(LEVELS)('can be proven at %s level', (d) => {
    const p = investigate(new Player(d));
    expect(p.s.machine.original.altered).toBe(false);
    writeUp(p); p.do({ type: 'submit' });
    expect(p.s.lastResult!.filter((r) => r.verdict !== 'proven')).toEqual([]);
    expect(p.s.phase).toBe('defence');
    defend(p);
    expect(p.s.phase).toBe('closed');
    expect([p.s.returned, p.s.stumbles]).toEqual([0, 0]);
  });
  it('can be proven by a second route: machine first, no image mounts by loop, other citations', () => {
    const p = new Player();
    openUp(p); dockOriginal(p);
    p.sh('dd if=/dev/sdb of=/cases/001/orrell.img', 'mount /dev/sdb1 /mnt/esp', 'mount /dev/sdb3 /mnt/windows', 'find /mnt/esp', 'smartctl -H /dev/sdb');
    p.do({ type: 'readFile', volume: 'windows', path: '/Users/torrell/Desktop/thursday.txt' });
    p.do({ type: 'readFile', volume: 'windows', path: '/Windows/System32/winevt/Logs/System.evtx' });
    p.do({ type: 'move', drive: 'original', to: 'shelf' });
    cloneAndRepair(p);
    p.do({ type: 'power', key: 'setup' }); for (const x of ['log', 'boot', 'security']) p.do({ type: 'firmware', page: x });
    p.ask('falk', 'register'); p.do({ type: 'exhibit', id: 'register' }); p.present('falk', 'e-fwlog');
    writeUp(p, {
      faults: [['legacy', 'bcd'], ['e-restored', 'e-bcderror', 'e-fwboot']], nature: [['hand'], ['e-fwlog', 'e-smart']], when: [['t2336'], ['e-fwlog', 'c-falk-attempt']],
      who: [['vance'], ['e-badge', 'e-fwlog']], statements: [['untouched', 'left'], ['e-badge', 'e-fwlog']], orrell: [['planned'], ['e-plan', 'e-syslog']], remedy: [['password', 'secure', 'preserve'], ['e-fwboot']],
    });
    p.do({ type: 'submit' });
    expect(p.s.lastResult!.filter((r) => r.verdict !== 'proven')).toEqual([]);
    expect(p.s.machine.original.altered).toBe(false);
  });
  it('collects every item of evidence in a thorough investigation', () => {
    const p = investigate(new Player()); p.bench('plug'); p.do({ type: 'test', part: 'psu' });
    p.bench('unplug', 'open', 'plug'); p.do({ type: 'test', part: 'psu' });
    p.ask('vance', 'account', 'consultant');
    expect(c.evidence.map((e) => e.id).filter((e) => !p.s.evidence.includes(e))).toEqual([]);
  });
});

describe('guessing does not work', () => {
  const p = investigate(new Player());
  it.each(c.report.map((r) => r.id))('%s: the right answer is returned without citations or with irrelevant ones', (id) => {
    writeUp(p, { [id]: [GOOD[id][0], []] }); expect(assess(c, p.s).find((r) => r.id === id)!.verdict).toBe('returned');
    writeUp(p, { [id]: [GOOD[id][0], ['e-dust', 'c-okonjo-unplug', 'c-falk-working', 'e-vmail', 'e-symptom']] }); expect(assess(c, p.s).find((r) => r.id === id)!.verdict).toBe('returned');
  });
  it('rejects every wrong choice even with the best citations', () => {
    for (const r of c.report) {
      const ids = r.options.map((o) => o.id);
      const sets = r.multi ? Array.from({ length: 2 ** ids.length - 1 }, (_, n) => ids.filter((_, i) => ((n + 1) >> i) & 1)) : ids.map((i) => [i]);
      const ok = sets.filter((x) => { writeUp(p, { [r.id]: [x, GOOD[r.id][1]] }); return assess(c, p.s).find((v) => v.id === r.id)!.verdict === 'proven'; });
      for (const x of ok) { expect(r.answer.every((a) => x.includes(a))).toBe(true); expect(x.every((a) => r.answer.includes(a) || r.allowed?.includes(a))).toBe(true); }
      expect(ok).toHaveLength(2 ** (r.allowed?.length ?? 0));
    }
  });
  it('gives the same verdict to an unsupported right answer and an unsupported wrong one', () => {
    const verdict = (ch: string[]) => { writeUp(p, { who: [ch, ['e-symptom']] }); return assess(c, p.s).find((r) => r.id === 'who')!.verdict; };
    expect(verdict(['vance'])).toBe(verdict(['falk']));
  });
  it('will not cite what has not been found', () => { const q = new Player(); q.section('who', ['vance'], ['e-badge', 'e-fwlog']); expect(q.s.report.cites.who).toEqual([]); });
  it('caps citations so that citing everything fails', () => { const q = investigate(new Player()); q.section('who', ['vance'], q.s.evidence); expect(q.s.report.cites.who).toHaveLength(5); });
  it('asks for more at the harder levels', () => {
    const q = investigate(new Player('consulting')); writeUp(q, { who: [['vance'], ['e-badge', 'e-fwlog']] });
    expect(assess(c, q.s).find((r) => r.id === 'who')!.verdict).toBe('returned');
  });
});

describe('deduction', () => {
  it('needs the clock settled before the timeline names anybody', () => {
    const p = investigate(new Player()); p.s.ties = [];
    p.tie('e-badge', 'vance'); expect(p.tie('e-fwlog', 'vance').message!.text).toContain('22:56'); expect(theoryStatus(c, p.s, 'vance')).toBe('open');
    p.tie('e-switch', 'achterberg', 'contradicts'); expect(theoryStatus(c, p.s, 'achterberg')).toBe('open');
    p.tie('e-clock', 'clock'); expect(theoryStatus(c, p.s, 'clock')).toBe('open');
    p.tie('c-falk-attempt', 'clock');
    for (const t of ['clock', 'vance']) expect(theoryStatus(c, p.s, t)).toBe('established');
    expect(theoryStatus(c, p.s, 'achterberg')).toBe('ruledout');
  });
  it('separates coincidence, root cause and tested claims', () => {
    const p = new Player(); interviews(p); symptomAndFirmware(p); openUp(p); dockOriginal(p); image(p); readImage(p); board(p);
    const legacy = c.theories.find((t) => t.id === 'legacy')!;
    expect(isRootCause(c, p.s, legacy)).toBe(false);
    cloneAndRepair(p); expect(isRootCause(c, p.s, legacy)).toBe(true);
    expect(coincidences(c, p.s).sort()).toEqual(['c-achter-update', 'c-okonjo-unplug']);
    p.tie('e-syslog', 'c-falk-working'); p.tie('e-badge', 'c-vance-left', 'contradicts');
    expect(claimStatus(c, p.s, 'c-falk-working')).toBe('corroborated'); expect(claimStatus(c, p.s, 'c-vance-left')).toBe('contradicted');
  });
  it('never accepts a wrong thread, and never names the culprit in reply', () => {
    const p = investigate(new Player('apprentice')); p.s.ties = [];
    for (const e of p.s.evidence) for (const t of c.theories) for (const rel of ['supports', 'contradicts'] as const) {
      const before = p.s; const o = p.do({ type: 'tie', from: e, to: t.id, rel }); const added = o.state.ties.find((x) => x.from === e && x.to === t.id);
      const legit = rel === 'supports' ? [...(t.supports ?? []).flat(), ...(t.fits ?? [])] : (t.contradicts ?? []);
      expect(!!added).toBe(legit.includes(e));
      if (!added) expect(o.message!.text).not.toMatch(/Vance|23:36|23:56|an hour slow/);
      p.s = before;
    }
  });
  it('lets Vance confess only once the timeline holds', () => {
    const p = new Player(); interviews(p); symptomAndFirmware(p); p.ask('vance', 'account'); expect(p.s.evidence).not.toContain('c-vance-admission');
    confront(p); p.tie('e-clock', 'clock'); p.tie('e-fwlog', 'clock'); p.tie('e-badge', 'vance'); p.tie('e-fwlog', 'vance'); p.ask('vance', 'account');
    expect(p.s.evidence).toContain('c-vance-admission');
  });
});

describe('consequences and saves', () => {
  it('records an altered original, and the player has to answer for it', () => {
    const p = new Player(); interviews(p); symptomAndFirmware(p); openUp(p); dockOriginal(p, false);
    expect(p.s.machine.original.altered).toBe(true); expect(p.s.custody.at(-1)!.text).toContain('no write blocker');
    image(p); readImage(p); confront(p); board(p); cloneAndRepair(p); writeUp(p); p.do({ type: 'submit' });
    p.do({ type: 'defend', challenge: 'integrity', option: 'hash' }); expect(p.s.defended.integrity).toBeUndefined();
    p.do({ type: 'defend', challenge: 'altered', option: 'hide' }); expect(p.s.stumbles).toBe(1);
    defend(p); expect(p.s.phase).toBe('closed');
  });
  it('is deterministic and does not change the state it was given', () => {
    const a = investigate(new Player()), b = investigate(new Player()); expect(a.s).toEqual(b.s);
    const s = newGame(c, 'master'); const copy = structuredClone(s); apply(c, s, { type: 'accept' }); expect(s).toEqual(copy);
  });
  it('restores a save exactly and refuses a damaged one', () => {
    const p = investigate(new Player()); expect(fromSave(c, toSave(p.s))).toEqual(p.s);
    for (const t of ['', '{}', 'null', '{"v":2}', toSave(p.s).slice(0, -40), toSave({ ...p.s, caseId: 'other' })]) expect(fromSave(c, t)).toBeNull();
  });
});
