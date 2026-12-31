import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { parse } from 'yaml';

type Step = { id: string; title: string; target?: string; cmd?: string; button?: string; ask?: { options: { text: string; ok?: boolean }[] } };
const steps = (parse(readFileSync('content/cases/silent-workstation/guide.yaml', 'utf8')) as { steps: Step[] }[]).flatMap((c) => c.steps);
const shot = (p: Page, n: string) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : Promise.resolve());
const accessible = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('.react-flow__attribution').analyze();
  expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
};
const tie = async (p: Page, from: string, to: RegExp, rel = 'It supports') => {
  const f = p.locator('.tieform'); await f.getByLabel('Evidence').selectOption({ label: from });
  const value = await f.getByLabel('Theory or claim').locator('option', { hasText: to }).getAttribute('value');
  await f.getByLabel('Theory or claim').selectOption(value!); await f.getByRole('button', { name: rel }).click();
};
const section = async (p: Page, h: string, choices: string[], cites: string[]) => {
  const r = p.getByRole('region', { name: h, exact: true }); for (const x of choices) await r.getByLabel(x).check(); for (const x of cites) await r.getByRole('combobox').selectOption({ label: x });
};
/** Steps that need a choice as well as a click on the lit control. The choices are the ones that the guide's own words name. */
const BY_HAND: Record<string, (p: Page) => Promise<unknown>> = {
  others: async (p) => { await p.getByRole('button', { name: /Beatriz Okonjo/ }).click(); await p.getByRole('button', { name: 'Tell me about the plug.' }).click(); await p.getByRole('button', { name: /Was the computer on/ }).click(); await p.getByRole('button', { name: /Corin Vance/ }).click(); await p.getByRole('button', { name: /Where were you on Thursday/ }).click(); },
  confront: async (p) => { await p.getByRole('button', { name: /Desmond Falk/ }).click(); await p.locator('#show').selectOption({ label: 'Firmware event log' }); await p.getByRole('button', { name: 'Show it' }).click(); },
  uefi: async (p) => { for (const g of ['setup', 'page:boot', 'mode:uefi', 'save']) await p.locator(`[data-g="${g}"]`).click(); },
  events: async (p) => { await p.locator('.crumbs').getByRole('button', { name: 'Windows' }).click(); for (const g of ['Windows', 'System32', 'winevt', 'Logs', 'System.evtx']) await p.locator(`[data-g="f:${g}"]`).click(); },
  draft: async (p) => { await p.locator('.crumbs').getByRole('button', { name: 'Windows' }).first().click(); for (const g of ['Users', 'torrell', 'Documents', 'Meridian', 'draft-7.txt', 'payments.csv']) await p.locator(`[data-g="f:${g}"]`).click(); },
  tiessd: (p) => tie(p, 'Drive health is good', /drive has failed/, 'It contradicts'),
  tiefaults: async (p) => { for (const e of ['Boot mode is Legacy only', 'The disk uses GPT']) await tie(p, e, /legacy boot/); for (const e of ['The boot store is missing', 'A deleted boot store']) await tie(p, e, /configuration store is missing/); },
  tieinnocent: async (p) => { await tie(p, 'CMOS battery reads 3.02 V', /battery ran down/, 'It contradicts'); await tie(p, 'Windows log for Thursday', /firmware update broke/, 'It contradicts'); await tie(p, 'Windows log for Thursday', /strip was unplugged/, 'It contradicts'); },
  tieclock: async (p) => { for (const e of ['Firmware clock is one hour slow', 'Firmware event log']) await tie(p, e, /clock was put back/); },
  tiewho: async (p) => { for (const e of ['Courier door register', 'Firmware event log']) await tie(p, e, /^Vance was in/); for (const e of ['Firmware event log', 'A deleted boot store']) await tie(p, e, /on purpose/); },
  reportintro: (p) => section(p, 'Why it would not start', ['The firmware was set to legacy', 'The boot configuration store was missing'], ['Boot mode is Legacy only', 'The boot store is missing', 'The clone starts']),
  reportrest: async (p) => {
    await section(p, 'Accident or design', ['Somebody changed it on purpose'], ['Firmware event log', 'Windows log for Thursday']); await section(p, 'When it happened', ['Thursday, 23:36 to 23:57'], ['Firmware event log', 'Firmware clock is one hour slow']);
    await section(p, 'Who had the opportunity', ['Corin Vance'], ['Courier door register', 'Firmware event log']); await section(p, 'What the witnesses said', ['nobody has touched it since', 'I left at seven'], ['Courier door register', 'Firmware event log']);
    await section(p, 'Where Orrell is', ['planned journey'], ['Orrell planned to go', 'Courier door register']); await section(p, 'What the Courier should do', ['Set a firmware administrator password', 'Restore UEFI mode', 'Keep the original drive sealed'], ['No firmware password']);
    await p.getByRole('button', { name: 'Submit the report' }).click();
  },
  defend: async (p) => { for (const x of [/numbered in order/, /It records a badge\./, /same SHA-256/]) await p.getByRole('button', { name: x }).click(); },
};
const SCAN = ['welcome', 'plug', 'symptom', 'bootpage', 'dd', 'listesp', 'note', 'documents', 'listvol', 'tiefaults', 'reportintro'];

test('a beginner can finish the case by following the guide and nothing else', async ({ page: p }) => {
  test.setTimeout(100_000);
  const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('/'); await p.getByRole('button', { name: 'Begin the investigation' }).click(); await p.getByRole('button', { name: 'Take the case' }).click();
  const g = p.getByRole('complementary', { name: 'Your guide' });
  for (const t of steps) {
    await expect(g.getByRole('heading', { name: t.title, exact: true })).toBeVisible();
    const move = g.getByRole('button', { name: /^Go to the/ }); if (await move.count()) await move.click();
    if (SCAN.includes(t.id)) { await p.waitForTimeout(350); await accessible(p, t.id); await shot(p, `g-${t.id}`); }
    if (t.button) { await g.getByRole('button', { name: t.button.replace("'", "'") }).click(); continue; }
    if (t.cmd) await g.getByRole('button', { name: 'Run it for me' }).click();
    else if (BY_HAND[t.id]) await BY_HAND[t.id](p);
    else for (const n of t.target!.split(' ')) { const el = p.locator(`[data-g="${n}"]`).first(); if (n === 'setup' && t.target !== 'setup') continue; await el.click(); }
    if (t.ask) {
      const wrong = t.ask.options.find((o) => !o.ok)!, right = t.ask.options.find((o) => o.ok)!;
      await g.locator('.gask').getByRole('button', { name: wrong.text, exact: true }).click(); await expect(g.getByRole('button', { name: 'Next step' })).toHaveCount(0);
      if (SCAN.includes(t.id)) { await accessible(p, `${t.id} answered`); await shot(p, `g-${t.id}-ask`); }
      await g.locator('.gask').getByRole('button', { name: right.text, exact: true }).click();
    }
    await g.getByRole('button', { name: 'Next step' }).click();
  }
  await expect(g.getByRole('heading', { name: 'You have finished the guide' })).toBeVisible();
  await expect(p.getByRole('heading', { name: 'Case 001 is closed' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the guide works on a phone, explains words, keeps its place and can be turned off', async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 760 });
  await p.goto('/'); await p.getByRole('button', { name: 'Begin the investigation' }).click(); await p.getByRole('button', { name: 'Take the case' }).click();
  const g = p.getByRole('complementary', { name: 'Your guide' });
  await shot(p, 'gm-1'); await g.getByRole('button', { name: "I'm ready" }).click(); await g.getByRole('button', { name: /^Go to the/ }).click();
  for (const _ of [1, 2, 3]) {
    await g.getByRole('button', { name: 'Show me where' }).click(); await p.waitForTimeout(700);
    const lit = p.locator('.asks [data-g]:focus'); await expect(lit).toBeInViewport({ ratio: 1 });
    const [a, b] = [(await lit.boundingBox())!, (await g.boundingBox())!]; expect(a.y + a.height, 'the lit control is above the panel').toBeLessThanOrEqual(b.y + 1);
    if (_ === 1) await shot(p, 'gm-2');
    await lit.click(); const right = g.getByRole('button', { name: /something to check/ }); if (await right.count()) await right.click();
    await g.getByRole('button', { name: 'Next step' }).click();
  }
  await g.getByRole('button', { name: 'Go to the workstation bench' }).click(); await g.getByRole('button', { name: 'Got it' }).click(); await g.getByRole('button', { name: 'Show me where' }).click(); await p.waitForTimeout(700); await shot(p, 'gm-3');
  await p.locator('[data-g=plug]').click(); await g.getByRole('button', { name: 'Next step' }).click(); await p.locator('[data-g=power]').click();
  await g.locator('.term', { hasText: 'boot' }).first().click(); await expect(g.locator('.meaning')).toContainText(/start/i); await shot(p, 'gm-4');
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375); await accessible(p, 'phone guide');
  await p.reload(); await p.getByRole('button', { name: 'Continue the case' }).click(); await expect(g.getByRole('heading', { name: 'Switch it on' })).toBeVisible();
  await g.getByRole('button', { name: 'Fold' }).click(); await expect(g.getByRole('heading')).toHaveCount(0); await g.getByRole('button', { name: 'Open' }).click();
  await g.getByRole('button', { name: 'Turn the guide off' }).click(); await expect(g).toHaveCount(0); await p.getByRole('button', { name: 'Guide me' }).click(); await expect(g).toBeVisible();
});
