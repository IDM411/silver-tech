import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readJobs, readStories } from '../src/booktext';

const file = (n: string) => readFileSync(`content/books/${n}.txt`, 'utf8');
const books = readStories(file('stories-1'), file('stories-2')), jobs = readJobs(file('jobs-1'), file('jobs-2'));
test.use({ colorScheme: 'dark' });
const shot = (p: Page, n: string, full = false) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png`, fullPage: full }) : Promise.resolve());
const accessible = async (p: Page, where: string) => {
  await p.waitForTimeout(300);
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
};
const narrow = async (p: Page, n: string) => { const was = p.viewportSize()!; await p.setViewportSize({ width: 375, height: 760 }); await p.waitForTimeout(200); expect(await p.evaluate(() => document.documentElement.scrollWidth), n).toBeLessThanOrEqual(375); await shot(p, `${n}-phone`, true); await p.setViewportSize(was); };
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });

/** Does the job on the bench, with a mistake first where asked. */
async function work(p: Page, id: string, slip = false) {
  const j = jobs.find((x) => x.id === id)!, bench = p.getByRole('region', { name: 'Workbench' });
  if (j.parts.length) {
    const box = bench.locator('fieldset');
    if (slip) { for (const [i, x] of j.parts.entries()) await box.nth(i).getByRole('button', { name: x.options.find((o) => !o.ok)!.text, exact: true }).click(); await button(p, 'Try it').click(); await expect(bench.locator('.part.bad')).toHaveCount(j.parts.length); await expect(bench.getByText(/^0 of/)).toBeVisible(); await accessible(p, `${id} wrong`); await shot(p, `b-${id}-wrong`); }
    for (const [i, x] of j.parts.entries()) await box.nth(i).getByRole('button', { name: x.options.find((o) => o.ok)!.text, exact: true }).click();
    await button(p, 'Try it').click();
  } else if (j.steps.length) {
    if (slip) { const late = j.steps.findLast((x) => x.needs.length)!; await bench.getByRole('button', { name: late.text, exact: true }).click(); await expect(bench.getByText(late.early)).toBeVisible(); await accessible(p, `${id} early`); await shot(p, `b-${id}-early`); }
    for (const s of j.steps) await bench.getByRole('button', { name: s.text, exact: true }).click();
  } else for (const [i, t] of j.tasks.entries()) {
    const line = p.locator('#bench');
    if (slip && !i) { for (const bad of ['help me', 'what now']) { await line.fill(bad); await line.press('Enter'); } await button(p, 'Show me').click(); await expect(line).toHaveValue(t.show); await accessible(p, `${id} typing`); await shot(p, `b-${id}-typing`); await narrow(p, `b-${id}`); }
    else await line.fill(t.show);
    await line.press('Enter');
  }
  await expect(bench.getByText('It works.', { exact: true })).toBeVisible();
}

// Cases 004, 005 and 007 have tests of their own, in lighthouse.spec.ts, switchboard.spec.ts and clockmaker.spec.ts.
for (const [k, b] of books.filter((x) => !['004', '005', '007'].includes(x.number)).entries()) test(`Book ${b.number} can be read from the first page to the last`, async ({ page: p }) => {
  test.setTimeout(90000);
  const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('/'); await p.getByRole('button', { name: new RegExp(b.title) }).click();
  for (const [i, s] of b.scenes.entries()) {
    await expect(p.getByRole('heading', { level: 1, name: s.title })).toBeFocused();
    const on = p.getByRole('button', { name: s.id === 'end' ? 'Go on' : 'Go to the workbench' }); await expect(on).toBeDisabled();
    if (!k && !i) { await accessible(p, 'chapter'); await shot(p, 'b-chapter'); await narrow(p, 'b-chapter'); }
    while (await p.locator('.clues button:not(.term)').count()) await p.locator('.clues button:not(.term)').first().click();
    await on.click();
    if (s.id !== 'end') { await work(p, s.id, (!k && !i) || ['1201-2.8', '1202-1.5'].includes(s.id)); if (!k && !i) { await accessible(p, 'job done'); await narrow(p, 'b-job'); } await button(p, 'Back to the case').click(); }
    await p.getByRole('button', { name: s.options.find((o) => !o.ok)!.text, exact: true }).click(); await expect(p.getByRole('region', { name: 'Question' }).getByText(s.options.find((o) => !o.ok)!.note)).toBeVisible(); await expect(button(p, 'Prove it')).toHaveCount(0);
    await p.getByRole('button', { name: s.options.find((o) => o.ok)!.text, exact: true }).click(); if (!k && !i) { await accessible(p, 'question'); await shot(p, 'b-question'); } await button(p, 'Prove it').click();
    const proofs = p.getByRole('region', { name: 'Proof' }).locator('.qpicks button'); await proofs.filter({ hasText: s.clues[(s.proof + 1) % 3].text }).click(); await expect(p.getByText('That is true, but')).toBeVisible(); if (!k && !i) { await accessible(p, 'proof'); await shot(p, 'b-proof'); }
    await proofs.filter({ hasText: s.clues[s.proof].text }).click(); await expect(p.getByText(s.found)).toBeVisible();
    if (!k && !i) { await p.reload(); await expect(p.locator('#teaser')).toContainText(b.title); await button(p, 'Continue the case').click(); await expect(p.getByText(s.found)).toBeVisible(); }
    if (i < b.scenes.length - 1) await p.getByRole('button', { name: /Next chapter|Turn to the last page/ }).click();
  }
  await button(p, 'Put the book back on the shelf').click(); await expect(p.getByRole('button', { name: new RegExp(b.title) })).toContainText('Closed');
  expect(errors).toEqual([]);
});

test('the shelf holds sixteen books, and practice and the handbook open from it', async ({ page: p }) => {
  await p.goto('/'); await expect(p.locator('.shelf button')).toHaveCount(16); await accessible(p, 'shelf'); await shot(p, 'b-shelf'); await narrow(p, 'b-shelf');
  await button(p, 'Handbook').click(); await p.getByLabel('Topic').selectOption('1201-3.4'); await p.getByText('Several drives as one (RAID)').click(); await expect(p.getByText('RAID 0', { exact: true })).toBeVisible(); await accessible(p, 'handbook'); await shot(p, 'b-handbook'); await narrow(p, 'b-handbook');
  await button(p, 'A+ objectives').click(); await expect(p.getByRole('heading', { name: 'All 63 A+ topics have a chapter' })).toBeVisible(); await expect(p.locator('.matrix tbody tr')).toHaveCount(63); await accessible(p, 'topics');
  for (const v of ['Books', 'Plain words', 'Your competence', 'Your path']) { await button(p, v).click(); await accessible(p, v); }
  await shot(p, 'b-path', true); await button(p, 'Back to the shelf').click();
  // A book that was begun can be begun again.
  await p.getByRole('button', { name: /The Last Lamp/ }).click(); await p.locator('.clues button:not(.term)').first().click(); await button(p, 'Handbook').click(); await expect(p.getByRole('complementary', { name: 'Handbook' })).toBeVisible(); await accessible(p, 'handbook in book'); await button(p, 'Back to the shelf').click();
  await p.getByText('Start a book again').click(); await p.getByLabel('Which one?').selectOption({ label: '016. The Last Lamp' }); await accessible(p, 'shelf open'); await button(p, 'Begin it again').click(); await expect(p.locator('.clues button:not(.term)')).toHaveCount(3);
  // A day later the job is back, as a job and not as a question to recite.
  await p.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.endsWith(':profile'))!, o = JSON.parse(localStorage[k]); o.met = ['job:1201-3.4']; o.drills = { 'job:1201-3.4': { level: 1, due: 1 } }; sessionStorage.o = JSON.stringify([k, o]); });
  await p.addInitScript(() => { const [k, o] = JSON.parse(sessionStorage.o ?? '[]'); if (k) { localStorage[k] = JSON.stringify(o); delete sessionStorage.o; } });
  await p.goto('/'); await button(p, 'Practice').click(); await shot(p, 'b-practice'); await button(p, 'Start a round').click(); await accessible(p, 'practice job'); await shot(p, 'b-practicejob'); await work(p, '1201-3.4'); await button(p, 'Next').click();
  await expect(p.getByText('Round finished.')).toBeVisible(); await expect(p.getByText('Done from memory', { exact: true })).toBeVisible();
});
test('the lamp follows the mouse along the shelf, and a book stays under it', async ({ page: p }) => {
  await p.goto('/'); const shelf = p.locator('.shelf'), at = () => shelf.evaluate((e) => [e.style.getPropertyValue('--lx'), e.style.getPropertyValue('--ly')].map(parseFloat));
  const first = await at(); expect(first[0]).toBeGreaterThan(0);
  const b = p.getByRole('button', { name: /The Fever Ward/ }); await b.scrollIntoViewIfNeeded(); await p.waitForTimeout(100); const r = (await b.boundingBox())!, s = (await shelf.boundingBox())!;
  for (const y of [4, r.height - 4]) { await p.mouse.move(r.x + r.width / 2, r.y + y); await p.waitForTimeout(400); expect(await b.evaluate((e) => e.matches(':hover'))).toBe(true); const l = await at(); expect(Math.abs(l[0] - (r.x + r.width / 2 - s.x))).toBeLessThan(2); expect(Math.abs(l[1] - (r.y + y - s.y))).toBeLessThan(2); }
  await expect(p.locator('#teaser')).toContainText('The Fever Ward');
  // Every title fits on its spine.
  expect(await p.locator('.row3d .vol b').evaluateAll((all) => all.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.getBoundingClientRect().width > 62).map((e) => e.textContent))).toEqual([]);
  await shot(p, 'b-lamp');
  await p.getByRole('button', { name: /The Silent Workstation/ }).focus(); await p.mouse.move(1, 1); await expect(p.locator('#teaser')).toContainText('001');
});
test('a case can be put back before it is taken, and leaves no trace', async ({ page: p }) => {
  await p.goto('/'); await p.getByRole('button', { name: /The Second Doorman/ }).click(); await expect(button(p, 'Take the case')).toBeVisible(); await accessible(p, 'letter'); await shot(p, 'b-letter'); await narrow(p, 'b-letter');
  await button(p, 'Back to the shelf').click(); await expect(p.getByRole('button', { name: /The Second Doorman/ })).toContainText('New'); expect(await p.evaluate(() => localStorage.getItem('digital-detective:save:second-doorman'))).toBeNull();
  await p.reload(); await expect(p.getByRole('button', { name: /The Second Doorman/ })).toContainText('New'); await p.getByRole('button', { name: /The Second Doorman/ }).click(); await button(p, 'Take the case').click(); await button(p, 'Leave').click(); await expect(p.getByRole('button', { name: /The Second Doorman/ })).toContainText('Open');
});
