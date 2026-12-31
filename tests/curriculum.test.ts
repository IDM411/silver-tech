import { describe, expect, it } from 'vitest';
import { caseLessons, creditCase, lessons, matrix, newProfile, objectives, prove, reviewState } from '../src/curriculum/curriculum';
import { cases } from '../src/cases';
import { SIM_OBS } from '../src/engine/validate';

describe('curriculum', () => {
  it('lists all 63 published A+ objectives once', () => { expect(objectives.filter((o) => o.exam === '220-1201')).toHaveLength(27); expect(objectives.filter((o) => o.exam === '220-1202')).toHaveLength(36); expect(new Set(objectives.map((o) => o.id)).size).toBe(63); });
  it('refers only to things that exist', () => {
    const ids = lessons.map((l) => l.id); const gives = new Set([...SIM_OBS, ...cases.flatMap((c) => [...c.theories.map((t) => t.id), ...c.parts.flatMap((p) => [...(p.gives ?? []), ...(p.test?.gives ?? [])]), ...Object.values(c.volumes).flat().flatMap((f) => f.gives ?? []), ...(c.net?.pcs ?? []).flatMap((p) => ['config', 'released', 'renewed'].map((x) => `net.${p.id}.${x}`)), ...(c.net?.devices ?? []).flatMap((d) => d.more?.gives ?? [])])]);
    for (const l of lessons) {
      l.objectives.forEach((o) => expect(objectives.find((x) => x.id === o.id)?.items, o.id).toBeTruthy()); l.prerequisites.forEach((p) => expect(ids).toContain(p));
      [...l.unlock, ...l.proof.apply, ...l.proof.troubleshoot].forEach((o) => expect([...gives], `${l.id} ${o}`).toContain(o)); l.proof.justify.forEach((s) => expect(cases.flatMap((c) => c.report.map((r) => r.id))).toContain(s));
      expect(l.checks.map((k) => k.kind)).toEqual(['explain', 'recognise', 'retain']); l.checks.forEach((k) => expect(k.options.filter((o) => o.ok)).toHaveLength(1));
    }
    for (const c of cases) [...c.evidence, ...c.theories].forEach((x) => x.concept && expect(ids).toContain(x.concept)); cases.flatMap((c) => c.report).forEach((r) => (r.concepts ?? []).forEach((x) => expect(ids).toContain(x)));
  });
  it('claims no objective as covered yet', () => { const m = matrix(); expect(m.filter((r) => r.state === 'covered')).toHaveLength(0); expect(m.filter((r) => r.state === 'partial')).toHaveLength(24); });
  it('would mark an objective covered only with every bullet and two cases', () => {
    const l = structuredClone(lessons); const o = objectives.find((x) => x.id === '1201-3.6')!; l.find((x) => x.id === 'power')!.objectives.find((x) => x.id === o.id)!.bullets = Array.from({ length: o.items! }, (_, i) => `b${i}`);
    expect(matrix(l).find((r) => r.objective.id === o.id)!.state).toBe('partial'); expect(matrix(l, { ...caseLessons, other: ['power'] }).find((r) => r.objective.id === o.id)!.state).toBe('covered');
  });
  it('opens a review only after a day', () => { let p = newProfile(); p = prove(p, 'uefi', 'explain', 1000); expect(reviewState(p, 'uefi', 1e9)).toBe('locked'); p = prove(p, 'uefi', 'recognise', 2000); expect(reviewState(p, 'uefi', 3000)).toBe('waiting'); expect(reviewState(p, 'uefi', 2000 + 86400000)).toBe('due'); });
  it('credits justification only from accepted sections', () => { expect(creditCase(newProfile(), ['fw.boot'], [], 1).proofs.uefi).toEqual({ apply: 1 }); expect(creditCase(newProfile(), [], ['faults'], 1).proofs.uefi).toEqual({ justify: 1 }); });
});
