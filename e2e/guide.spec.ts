import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { parse } from 'yaml';

type Link = { from: string; rel: string; options?: { id: string; ok?: boolean; note: string }[] };
type Step = { id: string; title: string; link?: Link; part?: { answer: string }; target?: string; cmd?: string; button?: string; ask?: { options: { text: string; ok?: boolean }[] } };
const steps = (parse(readFileSync('content/cases/silent-workstation/guide.yaml', 'utf8')) as { steps: Step[] }[]).flatMap((c) => c.steps);
const titles = Object.fromEntries((parse(readFileSync('content/cases/silent-workstation/evidence.yaml', 'utf8')) as { id: string; title: string }[]).map((e) => [e.id, e.title]));
// Many computers are set to dark, and the board once turned black there.
test.use({ colorScheme: 'dark' });
const shot = (p: Page, n: string) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : Promise.resolve());
const accessible = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('.react-flow__attribution').analyze();
  expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
};
/** Steps that need a choice as well as a click on the lit control. The choices are the ones that the guide's own words name. */
const BY_HAND: Record<string, (p: Page) => Promise<unknown>> = {
  others: async (p) => { await p.getByRole('button', { name: /Beatriz Okonjo/ }).click(); await p.getByRole('button', { name: 'Tell me about the plug.' }).click(); await p.getByRole('button', { name: /Was the computer on/ }).click(); await p.getByRole('button', { name: /Corin Vance/ }).click(); await p.getByRole('button', { name: /Where were you on Thursday/ }).click(); },
  confront: async (p) => { await p.getByRole('button', { name: /Desmond Falk/ }).click(); await p.locator('#show').selectOption({ label: 'Firmware event log' }); await p.getByRole('button', { name: 'Show it' }).click(); },
  uefi: async (p) => { for (const g of ['setup', 'page:boot', 'mode:uefi', 'save']) await p.locator(`[data-g="${g}"]`).click(); },
  events: async (p) => { await p.locator('.crumbs').getByRole('button', { name: 'Windows' }).click(); for (const g of ['Windows', 'System32', 'winevt', 'Logs', 'System.evtx']) await p.locator(`[data-g="f:${g}"]`).click(); },
  draft: async (p) => { await p.locator('.crumbs').getByRole('button', { name: 'Windows' }).first().click(); for (const g of ['Users', 'torrell', 'Documents', 'Meridian', 'draft-7.txt', 'payments.csv']) await p.locator(`[data-g="f:${g}"]`).click(); },
  submitreport: async (p) => {
    // Changes a right answer to a wrong one, so that the report comes back and has to be put right.
    const q = p.getByRole('region', { name: 'The question' }), list = p.getByRole('region', { name: 'Your answers' }), hand = p.getByRole('button', { name: 'Hand in the report' });
    await shot(p, 'g-list'); await accessible(p, 'list'); await list.getByRole('button', { name: /^Change it: Who was/ }).click(); await q.getByLabel('Desmond Falk').check(); await p.getByRole('button', { name: 'Back to the list' }).click(); await hand.click();
    await expect(list).toContainText('One part came back.'); await expect(list.getByText('Look again', { exact: true })).toHaveCount(1); await accessible(p, 'sent back'); await shot(p, 'g-back');
    await list.getByRole('button', { name: /^Change it: Who was/ }).click(); await q.getByLabel('Corin Vance').check(); await q.getByRole('button', { name: 'Check this part' }).click(); await q.getByRole('button', { name: 'Back to the list' }).click(); await hand.click();
  },
  defend: async (p) => { await shot(p, 'g-lawyer'); for (const x of [/Every line has a number/, /It records a badge\./, /checked that the copy matches/]) await p.getByRole('button', { name: x }).click(); },
};
const SCAN = ['welcome', 'plug', 'symptom', 'bootpage', 'dd', 'listesp', 'note', 'documents', 'listvol', 'second', 'achterberg', 'confront', 'boardintro', 'tiessd', 'legacy1', 'who1', 'reportintro'];

test('a beginner can finish the case by following the guide and nothing else', async ({ page: p }) => {
  test.setTimeout(150_000);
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
    if (t.part) {
      // Everything it needs is in the words of “Show me the answer”.
      const q = p.getByRole('region', { name: 'The question' }), check = q.getByRole('button', { name: 'Check this part' });
      await expect(q.locator('h2')).toBeInViewport(); await q.getByRole('button', { name: 'Show me the answer' }).click();
      const [say, proof] = t.part.answer.split('For proof').map((x) => [...x.matchAll(/“([^”]+)”/g)].map((m) => m[1]));
      const pick = (x: string) => q.locator('.qpicks button').filter({ has: p.locator('b', { hasText: x }) }).click();
      if (t.id === 'reportintro') { await q.getByLabel('The drive had broken').check(); await pick('Drive health is good'); await check.click(); await expect(q).toContainText('Your answer is not right yet.'); await accessible(p, 'part'); await shot(p, 'g-part'); await q.getByLabel('The drive had broken').uncheck(); }
      for (const x of say) await q.getByLabel(x, { exact: true }).check();
      if (t.id === 'reportintro') { await check.click(); await expect(q).toContainText('needs different proof'); }
      for (const x of proof) await pick(x);
      await check.click(); await expect(q.locator('h2')).toBeInViewport(); if (t.id === 'reportintro' || t.id === 'repremedy') { await accessible(p, 'part done'); await shot(p, `g-part-${t.id}`); }
      if (t.id === 'repsaid') { await p.setViewportSize({ width: 375, height: 760 }); await p.waitForTimeout(200); await shot(p, 'g-part-phone'); expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375); await p.setViewportSize({ width: 1440, height: 900 }); }
      await q.getByRole('button', { name: 'Next', exact: true }).click(); continue;
    }
    if (t.cmd) await g.getByRole('button', { name: 'Run it for me' }).click();
    else if (t.link) {
      const q = p.getByRole('region', { name: 'The question' }), good = t.link.options!.find((o) => o.ok)!, bad = t.link.options!.find((o) => !o.ok)!;
      const pick = (id: string) => q.locator('.qpicks button').filter({ has: p.locator('b', { hasText: titles[id] }) }).click();
      if (t.id === 'bcd2') { await p.setViewportSize({ width: 375, height: 760 }); await p.waitForTimeout(300); await shot(p, 'g-phone'); expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375); await p.setViewportSize({ width: 1280, height: 800 }); }
      if (t.id === 'hand2') { await p.getByRole('button', { name: 'Show the full cork board' }).click(); await expect(g).toContainText('cork board is open instead'); await p.getByRole('button', { name: 'Tidy the board' }).click(); await p.waitForTimeout(600); await accessible(p, 'cork'); await shot(p, 'g-cork'); await g.getByRole('button', { name: 'Show me the question' }).click(); await p.locator('.qlist summary').first().click(); await p.locator('.qlist').scrollIntoViewIfNeeded(); await shot(p, 'g-worked'); await p.evaluate(() => scrollTo(0, 0)); }
      await expect(q.locator('h2')).toBeInViewport(); await expect(p.locator('.react-flow')).toHaveCount(0);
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
    if (['second', 'confront'].includes(t.id)) { await accessible(p, `${t.id} done`); await shot(p, `g-${t.id}-done`); }
    await g.getByRole('button', { name: 'Next step' }).click();
  }
  expect(await p.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)).toBe(true);
  await expect(g.getByRole('heading', { name: 'You have finished the guide' })).toBeVisible();
  await expect(p.getByRole('heading', { name: 'Case 001 is closed' })).toBeVisible();
  // On to practice: the line is shown, then partly hidden, then gone.
  await g.getByRole('button', { name: 'Go to practice' }).click(); await accessible(p, 'practice'); await shot(p, 'p-start'); await p.getByRole('button', { name: 'Start a round' }).click();
  const job = p.getByRole('region', { name: 'Practice job' }), drills = parse(readFileSync('content/curriculum/drills.yaml', 'utf8')) as { job: string; show?: string }[];
  const type = async (line: string) => { await job.getByRole('textbox').fill(line); await job.getByRole('button', { name: 'Check' }).click(); };
  await accessible(p, 'practice job'); await shot(p, 'p-job'); await type('smartctl'); await expect(job).toContainText('Not yet.'); await type('smartctl -a /dev/sdc'); await expect(job).toContainText('That works.'); await shot(p, 'p-right'); await job.getByRole('button', { name: 'Next' }).click();
  for (let i = 0; i < 30 && await job.count(); i++) {
    const text = await job.locator('h2').textContent(), x = drills.find((y) => y.job === text)!;
    if (i === 6) await shot(p, 'p-gap'); await type(x.show!); await expect(job).toContainText('That works.'); await job.getByRole('button', { name: 'Next' }).click();
  }
  await expect(p.getByText('Round finished.')).toBeVisible(); await expect(p.getByText('Done from memory')).toHaveCount(4); await accessible(p, 'round finished'); await shot(p, 'p-end');
  await p.getByRole('button', { name: 'Your path' }).click(); await expect(p.getByText('4 of 13 skills done from memory.')).toBeVisible(); await accessible(p, 'path'); await shot(p, 'p-path');
  await p.getByRole('button', { name: 'Plain words' }).click(); await accessible(p, 'words'); await shot(p, 'p-words');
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
