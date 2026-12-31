import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readJobs, readStories } from '../src/booktext';
import { readFileSync } from 'node:fs';

const shot = (p: Page, n: string, full = false) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png`, fullPage: full }) : Promise.resolve());
const accessible = async (p: Page, n: string) => expect((await new AxeBuilder({ page: p }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} ${v.nodes[0].target}`), n).toEqual([]);
const jobs = readJobs(readFileSync('content/books/jobs-1.txt', 'utf8'), readFileSync('content/books/jobs-2.txt', 'utf8'));
const seed = (p: Page, profile: object) => p.addInitScript((x) => { if (!localStorage['digital-detective:profile']) localStorage['digital-detective:profile'] = x; }, JSON.stringify({ v: 1, proofs: {}, read: [], ...profile }));

test('a skill done without help lights its leaf, and a wrong idea is kept to look at again', async ({ page: p }) => {
  const four = jobs.slice(-4).map((j) => `job:${j.id}`), first = '1201-1.1', job = jobs.find((j) => j.id === first)!;
  await seed(p, { solo: four, met: four }); await p.goto('/'); await expect(p.locator('.myrank')).toContainText('Recruit'); await expect(p.locator('.myrank')).toContainText('For Constable: close 1 more case.');
  await p.getByRole('button', { name: /The Courier's Satchel/ }).click(); for (let i = 0; i < 3; i++) await p.locator('.clues li > button').first().click(); await p.getByRole('button', { name: 'Go to the workbench' }).click();
  const bench = p.getByRole('region', { name: 'Workbench' });
  if (job.parts.length) { for (const [i, x] of job.parts.entries()) await bench.locator('.part').nth(i).getByRole('button', { name: x.options.find((o) => o.ok)!.text, exact: true }).click(); await bench.getByRole('button', { name: 'Try it' }).click(); }
  else if (job.steps.length) for (const s of job.steps) await bench.getByRole('button', { name: s.text, exact: true }).click();
  else for (const t of job.tasks) { await bench.getByRole('textbox').fill(t.show); await bench.getByRole('textbox').press('Enter'); }
  await expect(bench).toContainText('You did it without help'); await bench.getByRole('button', { name: 'Back to the case' }).click();
  const scene = readStories(readFileSync('content/books/stories-1.txt', 'utf8'))[0].scenes[0], bad = scene.options.find((o) => !o.ok)!; await p.getByRole('button', { name: bad.text, exact: true }).click();
  await p.getByRole('button', { name: 'Back to the shelf' }).click(); await p.locator('.myrank').click();
  const tree = p.getByRole('region', { name: 'Skill tree' }), leaf = tree.locator('.crown').getByRole('button', { name: new RegExp(`^${job.title.replace(/[?.]/g, '\\$&')}. Done without help`) });
  await expect(tree.locator('.crown button')).toHaveCount(85); await expect(tree).toContainText('5 of 85 skills are lit.'); await leaf.click(); await expect(tree.locator('.leafcard')).toContainText('It comes back in practice on');
  await accessible(p, 'tree'); await shot(p, 'r-tree', true); await tree.getByText('All ranks').click(); await accessible(p, 'ranks');
  const box = p.locator('.slipsbox'); await expect(box).toContainText(`You said: ${bad.text}`); await expect(box).toContainText(bad.note);
  // A leaf that is still dark leads to its case.
  await tree.locator('.crown').getByRole('button', { name: /^Which Windows\?\. Not met yet/ }).click(); await tree.getByRole('button', { name: 'Find Case 010' }).click(); await expect(p.locator('#teaser')).toContainText('010.');
});
test('closing a case brings a rank', async ({ page: p }) => {
  await seed(p, { rank: 0 }); const last = readStories(readFileSync('content/books/stories-1.txt', 'utf8'))[0], end = last.scenes.length - 1, s = last.scenes[end];
  await p.addInitScript(([id, at]) => { if (!localStorage[`digital-detective:book:${id}`]) localStorage[`digital-detective:book:${id}`] = JSON.stringify({ at, stage: 3, seen: [0, 1, 2], closed: false }); }, [last.id, end] as const);
  await p.goto('/'); await p.getByRole('button', { name: /The Courier's Satchel/ }).click(); await p.getByRole('region', { name: 'Proof' }).getByRole('button').filter({ hasText: s.clues[s.proof].text }).click();
  await expect(p.getByText('You are now a Constable')).toBeVisible(); await accessible(p, 'promotion'); await p.getByRole('button', { name: 'Close this message' }).click();
});
test('a closed case leaves its object on the trophy shelf, and the others stay secret', async ({ page: p }) => {
  await seed(p, { closed: ['book-004'] }); await p.goto('/'); const shelf = p.getByRole('group', { name: 'Trophies' });
  await expect(shelf.getByRole('button')).toHaveCount(1); await shelf.getByRole('button', { name: 'The long lens' }).click(); await expect(p.locator('#teaser')).toContainText('every Tuesday'); await expect(shelf).not.toContainText('sand'); await accessible(p, 'trophies');
  await p.setViewportSize({ width: 375, height: 760 }); expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375); await p.locator('.myrank').click(); expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375); await accessible(p, 'tree on a phone');
});
test('a damaged practice record goes back to the last good copy and says so', async ({ page: p }) => {
  await p.goto('/'); await p.evaluate(() => { localStorage['digital-detective:profile'] = JSON.stringify({ v: 1, proofs: {}, read: [], met: [], solo: ['smart'] }); }); await p.goto('about:blank'); await p.goto('/');
  await p.evaluate(() => { localStorage['digital-detective:profile'] = '{"v":1,"pro'; }); await p.goto('about:blank'); await p.goto('/');
  await expect(p.getByRole('alert')).toContainText('went back to the copy'); const s = await p.evaluate(() => ({ now: localStorage['digital-detective:profile'], bad: localStorage['digital-detective:profile-damaged'] }));
  expect(JSON.parse(s.now).solo).toEqual(['smart']); expect(s.bad).toBe('{"v":1,"pro');
  await p.getByRole('button', { name: 'Close this message' }).click(); await expect(p.getByRole('alert')).toHaveCount(0); await p.reload(); await expect(p.getByRole('alert')).toHaveCount(0);
});
