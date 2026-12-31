import { expect, it } from 'vitest';
import { objectives } from '../src/curriculum/curriculum';
import { ASSESSED, page, plans, rows, VALIDATED } from '../tools/matrix';

it('has one row for each objective, with a real page reference', () => {
  expect(plans.map((p) => p.id)).toEqual(objectives.map((o) => o.id));
  for (const p of plans) {
    expect(p.points, p.id).toBeGreaterThan(0);
    for (const x of [p.concepts, p.misconception, p.target]) expect(x, p.id).toBeTruthy();
    expect(p.book.length, p.id).toBeGreaterThan(0);
    for (const b of p.book) { const m = /^([12]):(\d+):(\d+)-(\d+)$/.exec(b); expect(m, `${p.id} ${b}`).toBeTruthy(); expect(m![1]).toBe(p.id.startsWith('1201') ? '1' : '2'); expect(+m![4]).toBeGreaterThanOrEqual(+m![3]); }
  }
});
it('has prerequisites that exist and never run in a circle', () => {
  const needs = new Map(plans.map((p) => [p.id, p.needs]));
  const walk = (id: string, path: string[]) => { expect(path, `circle at ${id}`).not.toContain(id); expect(needs.has(id), id).toBe(true); needs.get(id)!.forEach((n) => walk(n, [...path, id])); };
  plans.forEach((p) => walk(p.id, []));
});
it('claims only what the game can show', () => {
  expect(Object.keys(ASSESSED)).toEqual([]); expect(Object.keys(VALIDATED)).toEqual([]);
  for (const r of rows()) { expect(r.practised, r.plan.id).toBeLessThanOrEqual(r.plan.points); if (r.state === 'Practised in part') expect(r.long.length).toBeGreaterThan(0); }
});
it('matches the page in docs', async () => { await expect(page()).toMatchFileSnapshot('../docs/curriculum-matrix.md'); });
