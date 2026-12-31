import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { parse } from 'yaml';

type Link = { from: string; rel: string; options?: { id: string; ok?: boolean; note: string }[] };
type Step = { id: string; title: string; link?: Link; target?: string; cmd?: string; button?: string; ask?: { options: { text: string; ok?: boolean }[] } };
const steps = (parse(readFileSync('content/cases/silent-workstation/guide.yaml', 'utf8')) as { steps: Step[] }[]).flatMap((c) => c.steps);
const titles = Object.fromEntries((parse(readFileSync('content/cases/silent-workstation/evidence.yaml', 'utf8')) as { id: string; title: string }[]).map((e) => [e.id, e.title]));
// Many computers are set to dark, and the board once turned black there.
test.use({ colorScheme: 'dark' });
const shot = (p: Page, n: string) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : Promise.resolve());
const accessible = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('.react-flow__attribution').analyze();
  expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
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
  reportintro: (p) => section(p, 'Why it would not start', ['The firmware was set to legacy', 'The boot configuration store was missing'], ['Boot mode is Legacy only', 'The boot store is missing', 'The clone starts']),
  repnature: (p) => section(p, 'Accident or design', ['Somebody changed it on purpose'], ['Firmware event log', 'Windows log for Thursday']), repwhen: (p) => section(p, 'When it happened', ['Thursday, 23:36 to 23:57'], ['Firmware event log', 'Firmware clock is one hour slow']),
  // A wrong name first, so that the report comes back and the guide has to help.
  repwho: (p) => section(p, 'Who had the opportunity', ['Desmond Falk'], ['Courier door register', 'Firmware event log']), repsaid: (p) => section(p, 'What the witnesses said', ['nobody has touched it since', 'I left at seven'], ['Courier door register', 'Firmware event log']),
  reporrell: (p) => section(p, 'Where Orrell is', ['planned journey'], ['Orrell planned to go', 'Courier door register']), repremedy: (p) => section(p, 'What the Courier should do', ['Set a firmware administrator password', 'Restore UEFI mode', 'Keep the original drive sealed'], ['No firmware password']),
  submitreport: async (p) => {
    const g = p.locator('.guide'), submit = p.getByRole('button', { name: 'Submit the report' }); await submit.click();
    await g.getByRole('button', { name: 'Who had the opportunity' }).click(); await expect(g).toContainText('Choose “Corin Vance”'); await accessible(p, 'sent back'); await shot(p, 'g-back');
    await section(p, 'Who had the opportunity', ['Corin Vance'], []); await submit.click();
  },
  defend: async (p) => { for (const x of [/numbered in order/, /It records a badge\./, /same SHA-256/]) await p.getByRole('button', { name: x }).click(); },
};
const SCAN = ['welcome', 'plug', 'symptom', 'bootpage', 'dd', 'listesp', 'note', 'documents', 'listvol', 'boardintro', 'tiessd', 'legacy1', 'who1', 'reportintro'];

test('a beginner can finish the case by following the guide and nothing else', async ({ page: p }) => {
  test.setTimeout(100_000);
  const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('/'); await p.getByRole('button', { name: 'Begin the investigation' }).click(); await p.getByRole('button', { name: 'Take the case' }).click();
  const g = p.getByRole('complementary', { name: 'Your guide' });
  for (const t of steps) {
    await expect(g.getByRole('heading', { name: t.link ? 'Answer the question on the board' : t.title, exact: true })).toBeVisible();
    const move = g.getByRole('button', { name: /^Go to the/ }); if (await move.count()) await move.click();
    if (t.id === 'boardintro') { await p.getByRole('button', { name: 'Show the full cork board' }).click(); expect(await p.locator('.react-flow').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)'); await p.getByRole('button', { name: 'Show one question at a time' }).click(); }
    if (t.id === 'reportintro') { await shot(p, 'g-done'); }
    if (SCAN.includes(t.id)) { await p.waitForTimeout(350); await accessible(p, t.id); await shot(p, `g-${t.id}`); }
    if (t.button) { await g.getByRole('button', { name: t.button.replace("'", "'") }).click(); continue; }
    if (t.cmd) await g.getByRole('button', { name: 'Run it for me' }).click();
    else if (t.link) {
      const q = p.getByRole('region', { name: 'The question' }), good = t.link.options!.find((o) => o.ok)!, bad = t.link.options!.find((o) => !o.ok)!;
      const pick = (id: string) => q.locator('.qpicks button').filter({ has: p.locator('b', { hasText: titles[id] }) }).click();
      if (t.id === 'bcd2') { await p.setViewportSize({ width: 375, height: 760 }); await p.waitForTimeout(300); await shot(p, 'g-phone'); expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375); await p.setViewportSize({ width: 1280, height: 800 }); }
      if (t.id === 'hand2') { await p.getByRole('button', { name: 'Show the full cork board' }).click(); await expect(g).toContainText('The cork board is open instead'); await p.getByRole('button', { name: 'Tidy the board' }).click(); await p.waitForTimeout(600); await accessible(p, 'cork'); await shot(p, 'g-cork'); await g.getByRole('button', { name: 'Show me the question' }).click(); await p.locator('.qlist summary').first().click(); await p.locator('.qlist').scrollIntoViewIfNeeded(); await shot(p, 'g-worked'); }
      await expect(q.locator('h2')).toBeVisible(); await expect(p.locator('.react-flow')).toHaveCount(0);
      await pick(bad.id); await expect(q).toContainText(bad.note); await expect(q.getByRole('button', { name: 'Yes', exact: true })).toHaveCount(0); await pick(good.id);
      const [yes, no] = t.link.rel === 'supports' ? ['Yes', 'No'] : ['No', 'Yes'];
      if (t.id === 'legacy1') { await q.getByRole('button', { name: no, exact: true }).click(); await expect(q).toContainText('That points to yes'); await accessible(p, 'question'); await shot(p, 'g-question'); }
      await q.getByRole('button', { name: yes, exact: true }).click(); await expect(p.locator('.slip')).toHaveCount(0);
      if (['legacy1', 'legacy2', 'clock2'].includes(t.id)) { await accessible(p, 'answer'); await shot(p, `g-answer-${t.id}`); }
      if (t.ask) for (const ok of [false, true]) await q.locator('.gask').getByRole('button', { name: t.ask.options.find((o) => !!o.ok === ok)!.text, exact: true }).click();
      await q.getByRole('button', { name: 'Next', exact: true }).click(); continue;
    } else if (BY_HAND[t.id]) await BY_HAND[t.id](p);
    else for (const n of t.target!.split(' ')) { const el = p.locator(`[data-g="${n}"]`).first(); if (n === 'setup' && t.target !== 'setup') continue; await el.click(); }
    if (t.ask) {
      const wrong = t.ask.options.find((o) => !o.ok)!, right = t.ask.options.find((o) => o.ok)!;
      await g.locator('.gask').getByRole('button', { name: wrong.text, exact: true }).click(); await expect(g.getByRole('button', { name: 'Next step' })).toHaveCount(0);
      if (SCAN.includes(t.id)) { await accessible(p, `${t.id} answered`); await shot(p, `g-${t.id}-ask`); }
      await g.locator('.gask').getByRole('button', { name: right.text, exact: true }).click();
    }
    await g.getByRole('button', { name: 'Next step' }).click();
  }
  expect(await p.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)).toBe(true);
  await expect(g.getByRole('heading', { name: 'You have finished the guide' })).toBeVisible();
  await expect(p.getByRole('heading', { name: 'Case 001 is closed' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('case notes open over any screen, with who people are, what they said and what was found', async ({ page: p }) => {
  await p.goto('/'); await p.getByRole('button', { name: 'Begin the investigation' }).click(); await p.getByRole('button', { name: 'Take the case' }).click();
  const n = p.getByRole('dialog', { name: 'Case notes' }), open = p.getByRole('button', { name: 'Case notes', exact: true });
  await p.getByRole('button', { name: 'Interview room' }).first().click(); await open.click();
  await expect(n.locator('.who')).toHaveCount(6); await expect(n).toContainText("Orrell's boss"); await expect(n).not.toContainText('Lintel'); await expect(n.getByText('You have not questioned them yet.')).toHaveCount(4);
  // It stays open, and keeps up, while the player works.
  await p.locator('.asks button', { hasText: 'Who has touched it since?' }).click({ position: { x: 12, y: 12 } }); await expect(n).toContainText('Falk says nobody touched the workstation'); await n.getByText('Everything they said').click(); await expect(n).toContainText('this morning it was dead');
  await accessible(p, 'case notes'); await shot(p, 'cn-people');
  await p.getByRole('button', { name: 'Workstation bench' }).first().click(); await expect(n).toBeVisible(); await n.getByRole('button', { name: /^Evidence/ }).click(); await expect(n.getByRole('heading', { name: 'What witnesses said' })).toBeVisible();
  await n.getByText('Falk: “Nobody has touched it since”').click(); await expect(n).toContainText('Found: Desmond Falk'); await accessible(p, 'case notes evidence'); await shot(p, 'cn-evidence');
  await p.keyboard.press('Escape'); await expect(n).toHaveCount(0); await expect(open).toBeFocused();
  await p.setViewportSize({ width: 375, height: 760 }); await open.click(); await p.waitForTimeout(200); await shot(p, 'cn-phone'); expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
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
