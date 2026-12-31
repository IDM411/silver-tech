import { describe, expect, it } from 'vitest';
import { secondDoorman as c, silentWorkstation } from '../src/cases';
import { remember } from '../src/curriculum/practice';
import { lessons, newProfile } from '../src/curriculum/curriculum';
import { apply, fromSave, newGame, theoryStatus, toSave } from '../src/engine/engine';
import type { Action, Difficulty } from '../src/engine/types';
import { validateCase } from '../src/engine/validate';
import { guideOf, isDone, type Step } from '../src/guide';
import { glossary } from '../src/ui/Words';

class P {
  s; messages: string[] = [];
  constructor(d: Difficulty = 'apprentice') { this.s = apply(c, newGame(c, d), { type: 'accept' }).state; }
  do(...as: Action[]) { for (const a of as) { const o = apply(c, this.s, a); this.s = o.state; if (o.message) this.messages.push(o.message.text); } return this; }
  on(pc: string, line: string) { const n = this.s.net!.pcs[pc].lines.length; this.do({ type: 'net', pc, line }); return this.s.net!.pcs[pc].lines.slice(n + 1).map((l) => l.text).join('\n'); }
  web(pc: string) { return this.do({ type: 'browse', pc }); }
  ask(who: string, ...ts: string[]) { return this.do(...ts.map((topic) => ({ type: 'ask' as const, who, topic }))); }
  look(device: string, more = false) { return this.do({ type: 'look', device, more }); }
}
const { steps } = guideOf(c.id);
const DO: Record<string, (p: P) => unknown> = {
  start: (p) => p.ask('idris', 'start'), closed: (p) => p.ask('idris', 'closed'), night: (p) => p.ask('idris', 'night'), warn: (p) => p.web('front'), good: (p) => p.web('back'),
  notes: (p) => p.ask('achterberg', 'printer', 'notes', 'ports'), papers: (p) => p.do({ type: 'exhibit', id: 'notes' }, { type: 'exhibit', id: 'ports' }), switch: (p) => p.look('switch'), printer: (p) => p.look('printer'),
  box: (p) => p.look('box').look('box', true), unplug: (p) => p.do({ type: 'unplugBox' }), still: (p) => p.web('front'), fixed: (p) => p.web('front'),
  confront: (p) => p.do({ type: 'present', who: 'idris', evidence: 'e-warning' }), signins: (p) => p.ask('achterberg', 'signins'), maud: (p) => p.ask('maud', 'old', 'visitors'), records: (p) => p.do({ type: 'exhibit', id: 'visitors' }, { type: 'exhibit', id: 'signins' }),
  submitreport: (p) => p.do({ type: 'submit' }), defend: (p) => p.do(...c.challenges.map((x) => ({ type: 'defend' as const, challenge: x.id, option: x.answer }))),
};
/** Follows the words of “Show me the answer”. */
function part(p: P, t: Step) {
  const quoted = [...t.part!.answer.matchAll(/“([^”]+)”/g)].map((m) => m[1]), r = c.report.find((x) => x.id === t.part!.id)!;
  const choices = r.options.filter((o) => quoted.includes(o.plain ?? o.text)).map((o) => o.id), cites = c.evidence.filter((e) => quoted.includes(e.title)).map((e) => e.id);
  expect(choices.length + cites.length, t.id).toBe(quoted.length); cites.forEach((x) => expect(t.part!.offer, t.id).toContain(x));
  p.do({ type: 'draft', section: r.id, choices, cites });
}
const play = (p: P, t: Step) => { if (t.cmd) p.on(t.shell!, t.cmd); else if (t.link) p.do({ type: 'tie', from: t.link.from, to: t.link.to, rel: t.link.rel }); else if (t.part) part(p, t); else if (t.done) DO[t.id](p); };

describe('case 002', () => {
  it('is consistent', () => expect(validateCase(c)).toEqual([]));
  it('is led by its guide from the first question to a closed case, one action at a time', () => {
    const p = new P();
    for (const t of steps) {
      if (t.done) expect(isDone(c, p.s, t), `${t.id} before`).toBe(false);
      for (const id of [...(t.link?.options ?? []).map((o) => o.id), ...(t.part?.offer ?? [])]) expect(p.s.evidence, `${t.id} offers ${id}`).toContain(id);
      if (t.link) expect(t.link.options.filter((o) => o.ok).map((o) => o.id), t.id).toEqual([t.link.from]);
      if (t.ask) expect(t.ask.options.filter((o) => o.ok), t.id).toHaveLength(1);
      if (t.parts) t.parts.forEach((x) => expect(x, t.id).toHaveLength(2));
      if (t.lesson) expect(lessons.map((l) => l.id)).toContain(t.lesson);
      play(p, t);
      if (t.done) { expect(isDone(c, p.s, t), `${t.id} after`).toBe(true); expect(t.see, t.id).toBeTruthy(); }
    }
    expect([p.s.phase, p.s.returned, p.s.misties, p.s.stumbles]).toEqual(['closed', 0, 0, 0]);
    expect(new Set(steps.map((t) => t.id)).size).toBe(steps.length);
    for (const t of c.theories) expect(theoryStatus(c, p.s, t.id), t.id).not.toBe(t.truth ? 'ruledout' : 'established');
    expect(c.evidence.filter((e) => !p.s.evidence.includes(e.id)).map((e) => e.id)).toEqual([]);
  });
  it('speaks plainly wherever a beginner reads', () => {
    const jargon = /DHCP|DNS|gateway|subnet|lease|certificate|rogue|MAC\b/i;
    for (const x of [...c.theories.flatMap((t) => [t.ask, t.answer]), ...c.evidence.map((e) => e.plain ?? ''), ...c.report.flatMap((r) => [r.ask, ...r.options.map((o) => o.plain ?? o.text)]), ...c.challenges.flatMap((x) => [x.plain, ...x.options.map((o) => o.plain)])]) expect(x).not.toMatch(jargon);
    for (const t of c.theories) expect(t.answer.startsWith(t.truth ? 'Yes.' : 'No.'), t.id).toBe(true);
    for (const e of c.evidence.filter((x) => x.kind !== 'claim')) expect(e.plain, e.id).toBeTruthy();
    const known = new Set(glossary.flatMap((g) => g.word.split(/[\s-]/)));
    for (const t of steps) for (const w of [t.do ?? '', t.link?.q ?? '', t.why, t.see ?? ''].join(' ').match(/\b[A-Z]{2,}\b/g) ?? []) expect(known.has(w), `${t.id}: ${w}`).toBe(true);
  });
  it('will not let the box be unplugged before it is recorded', () => {
    const p = new P().look('box'); expect(p.s.obs).not.toContain('look.box');
    p.look('switch').look('box', true).do({ type: 'unplugBox' }); expect(p.s.net!.box).toBe(true); expect(p.messages.at(-1)).toContain('Not yet');
  });
  it('cannot be closed at Master level on a guess', () => {
    const p = new P('master'); for (const r of c.report) p.do({ type: 'draft', section: r.id, choices: r.answer, cites: c.evidence.map((e) => e.id) });
    p.do({ type: 'submit' }); expect(p.s.phase).toBe('active');
  });
});
describe('the office network', () => {
  const record = (p: P) => { p.web('front'); for (const l of ['ipconfig /all', 'nslookup records.greywater.example', 'arp -a']) p.on('front', l); return p.look('switch').look('box', true); };
  it('tells the two computers different things', () => {
    const p = new P(), f = p.on('front', 'ipconfig /all'), b = p.on('back', 'ipconfig /all');
    for (const k of ['Default Gateway', 'DHCP Server', 'DNS Servers']) { expect(f).toMatch(new RegExp(`${k}[ .]+: 192\\.168\\.10\\.2(\\n|$)`)); expect(b).toMatch(new RegExp(`${k}[ .]+: 192\\.168\\.10\\.1(\\n|$)`)); }
    expect(f).toContain('Lease Obtained'); expect(f).toContain('20 November 2026 08:31:00'); expect(f).toContain('21 November 2026 08:31:00');
    expect(p.on('front', 'ping records.greywater.example')).toContain('[192.168.10.2]'); expect(p.on('back', 'ping records.greywater.example')).toContain('[203.0.113.40]');
    expect(p.on('front', 'nslookup records.greywater.example 192.168.10.1')).toContain('203.0.113.40');
  });
  it('gives the box\'s address again for as long as the box is there', () => {
    const p = new P(); p.on('back', 'ipconfig /renew'); expect(p.s.net!.pcs.back.lease).toBe('router');
    p.on('back', 'ipconfig /release'); expect(p.on('back', 'ipconfig')).not.toContain('192.168'); p.on('back', 'ipconfig /renew'); expect(p.s.net!.pcs.back.lease).toBe('box');
    expect(p.web('back').s.obs).toContain('net.page.warning');
  });
  it('needs a new address once the box is gone, and not only a renewal', () => {
    const p = record(new P()).do({ type: 'unplugBox' }); expect(p.s.net!.box).toBe(false);
    expect(p.on('front', 'ping 203.0.113.40')).toContain('unreachable'); expect(p.web('front').s.obs).toContain('net.page.dead');
    expect(p.on('front', 'ipconfig /renew')).toContain('unable to contact your DHCP server');
    p.on('front', 'ipconfig /release'); expect(p.on('front', 'ipconfig /renew')).toContain('192.168.10.121'); expect(p.web('front').s.evidence).toContain('e-fixed');
    expect(p.on('front', 'tracert -d 203.0.113.40')).toMatch(/1 .*192\.168\.10\.1\n/); expect(p.on('front', 'arp -a')).not.toContain('53-c7');
  });
  it('answers mistakes like Windows does', () => {
    const p = new P(); expect(p.on('front', 'ls')).toContain('not recognized'); expect(p.on('front', 'IPCONFIG /ALL')).toContain('DHCP Server'); expect(p.on('front', 'ping')).toContain('must be specified'); expect(p.on('front', 'nslookup nowhere.example')).toContain('Non-existent domain');
    expect(p.on('front', '')).toBe(''); p.on('front', 'cls'); expect(p.s.net!.pcs.front.lines).toEqual([]);
  });
});
describe('more than one case', () => {
  it('reads a save from before there were networks, and never one from another case', () => {
    const g = newGame(silentWorkstation, 'apprentice'), old = JSON.parse(toSave(g)); delete old.net;
    expect(fromSave(silentWorkstation, JSON.stringify(old))).toEqual(g); expect(fromSave(c, JSON.stringify(old))).toBeNull(); expect(fromSave(c, toSave(new P().s))).not.toBeNull();
  });
  it('keeps what one case taught when another begins', () => {
    const p = remember(newProfile(), ['smart.health', 'nothing.special'], 'silent-workstation'); expect(p.met).toEqual(['smart.health']); expect(p.closed).toEqual(['silent-workstation']); expect(remember(p, ['smart.health'], 'silent-workstation')).toBe(p);
  });
});
