import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { readJobs } from '../src/booktext';

const shot = (p: Page, n: string, full = false) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png`, fullPage: full }) : Promise.resolve());
const accessible = async (p: Page, n: string) => expect((await new AxeBuilder({ page: p }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} ${v.nodes[0].target}`), n).toEqual([]);
const text = ['core1', 'core2'].map((f) => readFileSync(`content/exam/${f}.txt`, 'utf8')).join('\n'), jobs = readJobs(readFileSync('content/books/jobs-1.txt', 'utf8'), readFileSync('content/books/jobs-2.txt', 'utf8'));
/** The right answers and a wrong one, by question. */
const key = new Map(text.split('\n? ').slice(1).map((q) => { const l = q.split('\n'), a = (k: string) => l.filter((x) => x.startsWith(k)).map((x) => x.slice(2).split(' | ')[0].trim()); return [l[0].trim(), { ok: a('+ '), bad: a('- ')[0] }] as const; }));
const kept = (p: Page) => p.evaluate(() => JSON.parse(localStorage['digital-detective:profile']));
const choose = async (p: Page, right = true) => { const q = p.getByRole('region', { name: 'Situation' }), a = key.get((await q.locator('h2').innerText()).trim())!; for (const t of right ? a.ok : [a.bad, ...a.ok.slice(1)]) await q.getByRole('button', { name: t, exact: true }).click(); return q; };
const seed = (p: Page, profile: object) => p.addInitScript((x) => { if (!localStorage['digital-detective:profile']) localStorage['digital-detective:profile'] = x; }, JSON.stringify({ v: 1, proofs: {}, read: [], ...profile }));

for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) test(`six situations at ${size.width}: sure, guessing and wrong are told apart and kept`, async ({ page: p }) => {
  await p.setViewportSize(size); await p.goto('/'); await p.getByRole('button', { name: 'Test room' }).click(); const room = p.getByRole('region', { name: 'Are you ready?' }); await expect(room).toContainText('Not yet.'); await accessible(p, 'room'); await shot(p, `x-room-${size.width}`, true);
  await p.getByRole('region', { name: 'Six situations' }).getByRole('button', { name: 'Begin' }).click(); await expect(p.getByRole('button', { name: 'I am sure' })).toBeDisabled();
  let q = await choose(p); await shot(p, `x-ask-${size.width}`); await q.getByRole('button', { name: 'I am sure' }).click(); await expect(q).toContainText('You knew it.'); await q.getByRole('button', { name: 'Next' }).click();
  q = await choose(p); await q.getByRole('button', { name: 'I am guessing' }).click(); await expect(q).toContainText('But you were guessing'); await q.getByRole('button', { name: 'Next' }).click();
  q = await choose(p, false); await q.getByRole('button', { name: 'I am sure' }).click(); await expect(q).toContainText('You were sure'); await accessible(p, 'wrong'); await shot(p, `x-wrong-${size.width}`, true); await q.getByText(/^Look it up/).click(); await expect(q).toContainText('You work on this in Case'); await q.getByRole('button', { name: 'Next' }).click();
  for (let i = 0; i < 3; i++) { q = await choose(p); await q.getByRole('button', { name: 'I am sure' }).click(); await q.getByRole('button', { name: 'Next' }).click(); }
  await expect(p.getByRole('region', { name: 'Result' })).toContainText('4 of 6 right and sure'); await p.getByRole('button', { name: 'Back to the test room' }).click(); await expect(room).toContainText('right once'); await expect(room).toContainText('to go over again');
  const k = await kept(p); expect(Object.keys(k.answers)).toHaveLength(6); expect(k.slips).toHaveLength(1); expect(k.solo ?? []).toEqual([]);
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
test('a rehearsal runs to the end, tells nothing before it, and is kept', async ({ page: p }) => {
  await p.goto('/'); await p.getByRole('button', { name: 'Test room' }).click(); await p.getByRole('button', { name: 'Core 2 (220-1202)' }).click(); await p.getByRole('button', { name: 'Begin the clock' }).click();
  await expect(p.getByRole('timer')).toHaveText(/^(30:00|29:5\d)$/); const bench = p.getByRole('region', { name: 'Workbench' }); await shot(p, 'x-lab');
  const title = (await bench.locator('h2').innerText()).trim(), j = jobs.find((x) => x.title === title)!;
  if (j.parts.length) { for (const [i, x] of j.parts.entries()) await bench.locator('.part').nth(i).getByRole('button', { name: x.options.find((o) => o.ok)!.text, exact: true }).click(); await bench.getByRole('button', { name: 'Try it' }).click(); }
  else if (j.steps.length) for (const s of j.steps) await bench.getByRole('button', { name: s.text, exact: true }).click();
  else for (const t of j.tasks) { await bench.getByRole('textbox').fill(t.show); await bench.getByRole('textbox').press('Enter'); }
  await bench.getByRole('button', { name: 'Go on', exact: true }).click(); for (let i = 0; i < 2; i++) await p.getByRole('button', { name: 'Leave this lab' }).click();
  for (let i = 0; i < 27; i++) { const q = await choose(p, i > 1); if (i === 3) { await shot(p, 'x-quiet'); await accessible(p, 'quiet'); } await q.getByRole('button', { name: i === 5 ? 'I am guessing' : 'I am sure' }).click(); if (i < 26) await expect(p.locator('.testbar')).toContainText(`${i + 5} of 30`); }
  const end = p.getByRole('region', { name: 'Result' }); await expect(end).toContainText('26 of 30 right'); await expect(end).toContainText('1 of them by guessing'); await expect(end).toContainText('Labs to do again'); await expect(end.locator('details')).toHaveCount(2); await accessible(p, 'result'); await shot(p, 'x-result', true);
  const k = await kept(p); expect(k.trials).toHaveLength(1); expect(k.trials[0]).toMatchObject({ exam: '220-1202', right: 26, of: 30 }); await end.getByRole('button', { name: 'Back to the test room' }).click(); await expect(p.getByRole('region', { name: 'Rehearsal' })).toContainText('26 of 30');
});
test('time runs out, and what was not reached is not held against a topic', async ({ page: p }) => {
  await p.clock.install(); await p.goto('/'); await p.getByRole('button', { name: 'Test room' }).click(); await p.getByRole('button', { name: 'Begin the clock' }).click(); for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Leave this lab' }).click();
  await (await choose(p)).getByRole('button', { name: 'I am sure' }).click(); await p.clock.runFor(30 * 60000 + 2000); await expect(p.getByRole('region', { name: 'Result' })).toContainText('1 of 30 right'); const k = await kept(p); expect(Object.keys(k.answers)).toHaveLength(1); expect(k.trials).toHaveLength(1);
});
test('a lab gives a strange machine without the story, and only after its case', async ({ page: p }) => {
  await seed(p, { closed: ['book-007'], met: [] }); await p.goto('/'); await p.getByRole('button', { name: 'Test room' }).click(); const labs = p.getByRole('region', { name: 'Labs' }); await expect(labs.getByRole('button', { name: 'Find Case 005' })).toBeVisible();
  await labs.getByRole('button', { name: "Begin: Case 007's bench" }).click(); await expect(p.getByText('A lab. Nobody helps you')).toBeVisible(); await expect(p.getByRole('button', { name: 'I am stuck. Give me a hint' })).toHaveCount(0); await expect(p.getByRole('button', { name: 'Write the report' })).toBeDisabled(); await shot(p, 'x-machine');
  await p.getByRole('button', { name: 'Back to the test room' }).click(); await expect(labs).toBeVisible(); expect(await p.evaluate(() => localStorage['digital-detective:book:book-007'])).toBeUndefined();
});
