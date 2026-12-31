import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { parse } from 'yaml';

type Step = { id: string; title: string; link?: { rel: string; options: { id: string; ok?: boolean }[] }; part?: { answer: string }; target?: string; cmd?: string; recall?: string; button?: string; ask?: { options: { text: string; ok?: boolean }[] } };
const read = (f: string) => parse(readFileSync(`content/cases/second-doorman/${f}.yaml`, 'utf8'));
const steps = (read('guide') as { steps: Step[] }[]).flatMap((c) => c.steps);
const titles = Object.fromEntries((read('evidence') as { id: string; title: string }[]).map((e) => [e.id, e.title]));
test.use({ colorScheme: 'dark' });
const shot = (p: Page, n: string) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : Promise.resolve());
const accessible = async (p: Page, where: string) => {
  await p.waitForTimeout(350);
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('.react-flow__attribution').analyze();
  expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
};
const begin = async (p: Page) => { await p.goto('/'); await p.getByRole('button', { name: /The Second Doorman/ }).click(); await p.getByRole('button', { name: 'Begin the investigation' }).click(); await p.getByRole('button', { name: 'Take the case' }).click(); };
const phone = async (p: Page, n: string) => { const was = p.viewportSize()!; await p.setViewportSize({ width: 375, height: 760 }); await p.waitForTimeout(250); await shot(p, n); expect(await p.evaluate(() => document.documentElement.scrollWidth), n).toBeLessThanOrEqual(375); await p.setViewportSize(was); };
const SCAN = ['welcome', 'warn', 'frontcfg', 'backcfg', 'arp', 'switch', 'box', 'still', 'fixed', 'papers', 'confront', 't-rogue1'];

test('a beginner can finish Case 002 by following the guide and nothing else', async ({ page: p }) => {
  test.setTimeout(150_000);
  const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('/'); await shot(p, 'd-title'); await accessible(p, 'title'); await phone(p, 'd-title-phone');
  await begin(p); await shot(p, 'd-desk'); await accessible(p, 'desk');
  const g = p.getByRole('complementary', { name: 'Your guide' }), q = p.getByRole('region', { name: 'The question' });
  for (const t of steps) {
    await expect(g.getByRole('heading', { name: t.link ? 'Answer the question on the board' : t.title, exact: true })).toBeVisible();
    const move = g.getByRole('button', { name: /^Go to the/ }); if (await move.count()) await move.click();
    if (t.button) { await g.getByRole('button', { name: t.button }).click(); continue; }
    if (t.part) {
      const [say, proof] = t.part.answer.split('For proof').map((x) => [...x.matchAll(/“([^”]+)”/g)].map((m) => m[1]));
      for (const x of say) await q.getByLabel(x, { exact: true }).check();
      for (const x of proof) await q.locator('.qpicks button').filter({ has: p.locator('b', { hasText: x }) }).click();
      await q.getByRole('button', { name: 'Check this part' }).click(); await q.getByRole('button', { name: 'Next', exact: true }).click(); continue;
    }
    if (t.link) {
      if (SCAN.includes(t.id)) { await accessible(p, t.id); await shot(p, `d-${t.id}`); }
      await q.locator('.qpicks button').filter({ has: p.locator('b', { hasText: titles[t.link.options.find((o) => o.ok)!.id] }) }).click();
      await q.getByRole('button', { name: t.link.rel === 'supports' ? 'Yes' : 'No', exact: true }).click(); await q.getByRole('button', { name: 'Next', exact: true }).click(); continue;
    }
    if (t.cmd) {
      const pc = p.locator(`[data-g="${t.target!.split(' ')[0]}"]`); await pc.click();
      if (t.recall) { await expect(g.getByText(t.cmd, { exact: true })).toHaveCount(0); await shot(p, `d-recall-${t.id}`); if (t.id === 'backcfg') { await p.getByLabel(/command$/).fill(t.cmd); await p.keyboard.press('Enter'); } else { await g.getByRole('button', { name: 'Show me the line' }).click(); await g.getByRole('button', { name: 'Run it for me' }).click(); } }
      else await g.getByRole('button', { name: 'Run it for me' }).click();
    } else if (t.id === 'confront') { await p.getByRole('button', { name: /Idris Cole/ }).click(); await p.locator('#show').selectOption({ label: titles['e-warning'] }); await p.getByRole('button', { name: 'Show it' }).click(); }
    else if (t.id === 'defend') for (const x of [/is never switched off/, /wrote down the number/, /do not know who he really is/]) await p.getByRole('button', { name: x }).click();
    else for (const n of t.target!.split(' ')) await p.locator(`[data-g="${n}"]`).first().click();
    if (SCAN.includes(t.id)) { await accessible(p, t.id); await shot(p, `d-${t.id}`); }
    if (['box', 'backcfg'].includes(t.id)) await phone(p, `d-${t.id}-phone`);
    if (t.ask) await g.locator('.gask').getByRole('button', { name: t.ask.options.find((o) => o.ok)!.text, exact: true }).click();
    await g.getByRole('button', { name: 'Next step' }).click();
  }
  await expect(p.getByText('Maud Ferrier did not buy a new computer.')).toBeVisible(); await accessible(p, 'closed'); await shot(p, 'd-closed');
  await p.getByRole('button', { name: /your path/i }).first().click(); await accessible(p, 'path'); await shot(p, 'd-path');
  expect(errors).toEqual([]);
});

test('each case keeps its own save, and the old single save becomes Case 001', async ({ page: p }) => {
  await begin(p); await p.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Interview room' }).click(); await p.getByRole('button', { name: 'When did the trouble begin?' }).click();
  await p.goto('/'); await expect(p.getByRole('button', { name: /The Second Doorman/ })).toContainText('In progress'); await expect(p.getByRole('button', { name: /The Silent Workstation/ })).toContainText('New');
  await p.getByRole('button', { name: /The Silent Workstation/ }).click(); await p.getByRole('button', { name: 'Begin the investigation' }).click(); await p.getByRole('button', { name: 'Take the case' }).click();
  await p.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Interview room' }).click(); await expect(p.getByRole('button', { name: /Desmond Falk/ })).toBeVisible();
  // Put the save back where the older version kept it, without the parts it did not have.
  await p.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('save:silent-workstation'))!, o = JSON.parse(localStorage[k]); delete o.game.net; o.game.phase = 'closed'; o.game.obs.push('smart.health');
    const at = k.replace('save:silent-workstation', 'save'); localStorage.clear(); localStorage.setItem(at, JSON.stringify(o));
  });
  await p.goto('/'); await expect(p.getByRole('button', { name: /The Silent Workstation/ })).toContainText('Closed'); await expect(p.getByRole('button', { name: /The Second Doorman/ })).toContainText('New');
  // Case 002 is next, and practice from Case 001 is still there.
  await expect(p.getByRole('button', { name: /The Second Doorman/ })).toHaveAttribute('aria-pressed', 'true'); await p.getByRole('button', { name: 'Begin the investigation' }).click(); await p.getByRole('button', { name: 'Take the case' }).click();
  await p.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name: 'Library' }).click(); await p.getByRole('button', { name: 'Practice', exact: true }).click(); await expect(p.getByText('Ask a drive about its health')).toBeVisible();
  await p.getByRole('button', { name: 'Leave' }).click(); await p.getByRole('button', { name: /The Silent Workstation/ }).click(); await p.getByRole('button', { name: 'Continue the case' }).click(); await expect(p.getByRole('complementary', { name: 'Your guide' })).toBeVisible();
});
