import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { begin, DEED, DISCS, faultOf, findings, LATER, notes, POWER, report, SECOND, type More } from '../src/clockmaker';
import { CABLES, FAULTS, isCable, PARTS, SLOTS, type CableId, type Fault, type PartId, type SlotId } from '../src/sim/pc';

test.use({ colorScheme: 'dark', reducedMotion: 'reduce' } as object);
const B = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const shot = (p: Page, n: string, full = false) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/e-${n}.png`, fullPage: full }) : Promise.resolve());
const accessible = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
};
const narrow = async (p: Page, n: string) => { const was = p.viewportSize()!; await p.setViewportSize({ width: 375, height: 760 }); await p.waitForTimeout(150); expect(await p.evaluate(() => document.documentElement.scrollWidth), n).toBeLessThanOrEqual(375); await shot(p, `${n}-phone`, true); await p.setViewportSize(was); };
const KEY = 'digital-detective:book:book-007', kept = (p: Page) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY) as Promise<{ at: number; stage: number; closed: boolean; more: More }>;
/** Opens the case at a chapter, with a chosen fault. */
async function open(p: Page, at: number, seed = 1, stage = 0, change: (m: More) => More = (m) => m) {
  const more = change(begin(at, undefined, seed));
  await p.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify({ at, stage, seen: [], closed: false, more })]);
  await p.goto('/'); await enter(p);
}
async function enter(p: Page) { await p.getByRole('button', { name: /Clockmaker/ }).first().click(); await expect(p.locator('.reading.engine')).toBeVisible(); }
/** Does something with the buttons. */
async function press(p: Page, line: string) {
  for (const x of line.split(', ')) {
    const [k, a, b] = x.split(' '), pc = (await kept(p)).more.pc, inn = (s: SlotId) => `${PARTS[pc.in[s]!].name}${SLOTS[s].kind === 'ram' ? ` (${s.toUpperCase()})` : ''}`;
    if (k === 'power') await B(p, pc.on ? 'Switch it off' : 'Press the power button').click(); else if (k === 'mains') await B(p, pc.mains ? 'Pull out the mains plug' : 'Put the mains plug in').click();
    else if (k === 'panel') await B(p, pc.panel ? 'Take off the side panel' : 'Put the side panel on').click(); else if (k === 'strap') await B(p, `Wrist strap: ${pc.strap ? 'on' : 'off'}`).click();
    else if (k === 'chart') await B(p, 'Draw the chart, so that it works hard').click(); else if (k === 'video') await B(p, `Plug the screen into the ${a === 'card' ? 'graphics card' : 'board'}`).click(); else if (k === 'paste') await B(p, 'Thermal paste').click();
    else if (k === 'copy') await B(p, 'Copy the counting to the rescue stick (15 minutes)').click(); else if (k === 'mirror') await B(p, 'Let it copy one disc to the other (2 hours)').click();
    else if (k === 'log') await B(p, 'Read the engine’s own log').click(); else if (k === 'read') await B(p, 'Read the end of disc 2 with the small adapter').click(); else if (k === 'health') await p.getByRole('group', { name: 'Ask a disc about its health' }).getByRole('button', { name: PARTS[a as PartId].name }).click();
    else if (isCable(a)) await B(p, CABLES[a as CableId].name).click();
    else if (k === 'put') { await p.getByRole('group', { name: 'On the mat' }).getByRole('button', { name: PARTS[a as PartId].name, exact: true }).click(); await B(p, SLOTS[b as SlotId].name).click(); }
    else { await p.getByRole('group', { name: 'In the computer' }).getByRole('button', { name: inn(a as SlotId), exact: true }).click(); await B(p, { take: 'Take it out', push: 'Press it in', look: 'Look closely' }[k]!).click(); }
  }
}
const seedFor = (at: number, f: Fault) => Array.from({ length: 60 }, (_, i) => i).find((seed) => faultOf(at, { seed, round: 0 })!.truth === f)!;
/** Fills in the report on a fault from what was seen. */
async function hand(p: Page, at: number) {
  const m = (await kept(p)).more, f = faultOf(at, m)!; await B(p, 'Write the report').click(); await p.getByRole('radio', { name: FAULTS[f.truth].name }).check();
  const n = notes(at, m).length; for (let i = 0; i < n; i++) await p.getByRole('checkbox').nth(i).check(); await B(p, 'Hand in the report').click(); await expect(p.locator('.qnote.good')).toBeVisible(); await B(p, 'Go on').click(); await expect(p.getByRole('region', { name: 'Found' })).toBeVisible();
}

test('Case 007 from the first chapter to the last', async ({ page: p }) => {
  test.setTimeout(240_000); const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('/'); await enter(p); await accessible(p, 'story'); await B(p, 'Go to the bench').click();
  await accessible(p, 'bench'); await narrow(p, '007-1');
  // Chapter one: follow the marked button, after a few wrong turns.
  await B(p, 'Take off the side panel').click(); await p.getByRole('button', { name: 'Processor, LGA 1700' }).click(); await B(p, 'Processor socket').click(); await expect(p.locator('.pcsay')).toContainText('The plug is still in the wall');
  await expect(B(p, 'Finish this chapter')).toBeDisabled(); let n = 0;
  while (await p.locator('.nowkey').count()) { expect(await p.locator('.nowkey').count()).toBe(1); await p.locator('.nowkey').click(); expect(++n).toBeLessThan(40); }
  await expect(p.locator('.pcscreen')).toContainText('Starting Windows'); await shot(p, '007-1-done'); await accessible(p, 'built'); await B(p, 'Finish this chapter').click(); await B(p, 'Next chapter').click();
  // Two: look, report wrongly, report rightly.
  await B(p, 'Go to the bench').click(); await press(p, 'power, mains, panel, strap, look a2, push a2, mains, power'); await B(p, 'Write the report').click();
  await p.getByRole('radio', { name: 'The graphics card is not all the way in' }).check(); await B(p, 'Hand in the report').click(); await expect(p.locator('.qnote')).toContainText('would not fit'); await accessible(p, 'report'); await shot(p, '007-2-report', true); await B(p, 'Back to the bench').click(); await hand(p, 1); await B(p, 'Next chapter').click();
  // Three: whichever fault it is this time.
  await B(p, 'Go to the bench').click(); await press(p, 'power, mains, panel, strap, push a2, push b2, take b2, mains, power');
  if ((await kept(p)).more.pc.on && !(await p.locator('.pcscreen').innerText()).includes('Windows')) await press(p, 'mains, take a2, put ramA b2, mains, power'); else await press(p, 'mains, take a2, put ramB a2, mains, power');
  if (!(await p.locator('.pcscreen').innerText()).includes('Windows')) { const pc = (await kept(p)).more.pc; await press(p, pc.in.b2 ? 'mains, take b2, put ramB a2, mains, power' : 'mains, take a2, put ramA a2, mains, power'); }
  await hand(p, SECOND); await B(p, 'Next chapter').click();
  await B(p, 'Go to the bench').click(); await press(p, 'power, chart, mains, panel, take psu, put psu750 psu, cable atx24, cable eps8, cable pcie8, mains, power, chart'); await hand(p, POWER); await shot(p, '007-4-found', true); await B(p, 'Next chapter').click();
  await B(p, 'Go to the bench').click(); await press(p, 'log'); await expect(p.locator('.pcsay')).toContainText('has to be running'); await press(p, 'power, log, health hddA, health hddB, mains, panel, look bay2, read'); await shot(p, '007-5');
  await B(p, 'Go on').click(); await p.getByRole('button', { name: 'No, because RAID is a backup' }).click(); await expect(p.locator('.qnote')).toContainText('A backup is a second copy'); await p.getByRole('button', { name: 'No. Each disc held all of it' }).click(); await B(p, 'Go on').click(); await expect(p.getByRole('region', { name: 'Found' })).toContainText('good health'); await B(p, 'Next chapter').click();
  await B(p, 'Go to the bench').click(); await shot(p, '007-6'); await press(p, 'power, copy, mains, panel, strap, put hddN bay2, cable sata2, mains, power, mirror, mains, cable sata1, take bay1, put hddM bay1, cable sata1, mains, power, mirror');
  await B(p, 'Go on').click(); await p.getByRole('button', { name: 'A mirror copies mistakes as well' }).click(); await B(p, 'Go on').click(); await B(p, 'Next chapter').click();
  await deed(p, true);
  expect((await kept(p)).more.marks[DEED].alone).toBe(false); await B(p, 'Next chapter').click(); expect((await kept(p)).at).toBe(LATER); expect(errors).toEqual([]);
});
async function deed(p: Page, wrong: boolean) {
  await B(p, 'Talk to them').click(); await expect(p.getByText('5 papers are still unread')).toBeVisible();
  for (const b of await p.getByRole('button', { name: /^Read: / }).all()) { void b; await p.getByRole('button', { name: /^Read: / }).first().click(); }
  for (const w of ['Bryony Thorne', 'Nils Marsh', 'Caspar Dole']) { await p.getByRole('button', { name: new RegExp(w) }).click(); await p.locator('.talk7 button').first().click(); }
  await p.getByLabel('Show something').selectOption({ label: 'The health record of disc 2' }); await B(p, 'Show it').click(); await expect(p.locator('.talk7')).toContainText('I unplugged it'); await accessible(p, 'people'); await narrow(p, '007-7'); await shot(p, '007-7', true);
  await B(p, 'Case notes').click(); await expect(p.getByRole('complementary', { name: 'Case notes' })).toContainText('Repairs computers'); await accessible(p, 'notes'); await B(p, 'Close the notes').click(); await B(p, 'Write the report').click();
  const title = (id: string) => findings.find((e) => e.id === id)!.title;
  const pick = (id: string) => p.locator('.ticks label').filter({ has: p.locator('b', { hasText: new RegExp(`^${title(id)}$`) }) }).locator('input');
  for (const [i, ev] of [['healthB', 'log'], ['chart', 'building'], ['death']].entries()) {
    await p.getByRole('radio', { name: report[i].options.find((o) => o.ok)!.text }).check();
    if (wrong && !i) { await pick('log').check(); await B(p, 'Hand in this part').click(); await expect(p.locator('.qnote')).toContainText('the evidence has a gap'); await pick('log').uncheck(); }
    for (const e of ev) await pick(e).check(); await B(p, 'Hand in this part').click(); await expect(p.locator('.qnote.good')).toBeVisible(); await B(p, i === 2 ? 'Sign the report' : 'Next part').click();
  }
}
test('the last chapter gives a fault that was not seen before, and closes the book', async ({ page: p }) => {
  await open(p, LATER, seedFor(LATER, 'eps8')); await B(p, 'Go to the bench').click(); await expect(p.getByText('Give me a hint')).toHaveCount(0);
  await press(p, 'power, mains, panel, cable eps8, mains, power, chart'); await hand(p, LATER); await expect(p.getByRole('region', { name: 'Found' })).toContainText('Nobody helped you'); await accessible(p, 'closed'); await shot(p, '007-8', true);
  const pr = await p.evaluate(() => JSON.parse(localStorage.getItem('digital-detective:profile')!)); expect(pr.closed).toContain('book-007'); expect(pr.solo).toContain('job:1201-5.1'); expect(pr.elsewhere).toEqual(['job:1201-5.1']); expect(pr.clean).toEqual(['book-007']); await p.getByText('What it was not').click(); await expect(p.locator('.ruled dt')).toHaveCount(3);
  await B(p, 'Take another strange computer').click(); expect(faultOf(LATER, (await kept(p)).more)!.truth).not.toBe('eps8'); expect((await kept(p)).closed).toBe(true);
});
test('keeps the bench after a reload, and hints cost the claim to have worked alone', async ({ page: p }) => {
  await open(p, SECOND, seedFor(SECOND, 'slotA2')); await B(p, 'Go to the bench').click(); await press(p, 'power, mains, panel, take a2'); await B(p, 'I am stuck. Give me a hint').click(); await expect(p.locator('.hints7 .qnote')).toHaveCount(1);
  const was = (await kept(p)).more; await p.reload(); await enter(p); expect((await kept(p)).more).toEqual(was); await expect(p.getByRole('group', { name: 'On the mat' })).toContainText('stick 1');
  await B(p, 'Put everything back as you found it').click(); expect((await kept(p)).more.did).toEqual([]); expect(was.pc.bare).toEqual(['ramA']);
});
test('opens a save from before the case was rebuilt', async ({ page: p }) => {
  await p.addInitScript(([k]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ at: 3, stage: 2, seen: [0, 1], closed: false })); }, [KEY]); await p.goto('/'); await enter(p);
  await expect(p.getByText('This case has been rebuilt.')).toBeVisible(); await B(p, 'Begin at chapter one').click(); await expect(p.getByText('Chapter 1 of 8')).toBeVisible();
});
test('a computer can be worked by hand in the picture: click, drag and the keyboard', async ({ page: p }) => {
  await open(p, DISCS, 1, 1); const cv = p.locator('.pc3d'); await p.waitForTimeout(1500); const b = (await cv.boundingBox())!;
  // The large middle of the case is the side panel.
  await p.mouse.click(b.x + b.width * 0.42, b.y + b.height * 0.4); await expect(B(p, 'Put the side panel on')).toBeVisible();
  await p.mouse.move(b.x + 20, b.y + 60); await p.mouse.down(); await p.mouse.move(b.x + 160, b.y + 80, { steps: 4 }); await p.mouse.up(); expect((await kept(p)).more.did).toHaveLength(1);
  await B(p, 'Press the power button').focus(); await p.keyboard.press('Enter'); await expect(p.locator('.pcscreen')).toContainText('RAID 1, DEGRADED');
});
test('a phone can do it too, and so can a browser without three dimensions', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }), p = await c.newPage();
  await p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, { apply: (f, self, a: [string]) => (a[0].startsWith('webgl') ? null : Reflect.apply(f, self, a)) }); });
  await open(p, POWER, 1, 1); await expect(p.getByText('cannot show the three-dimensional picture')).toBeVisible(); await p.getByRole('button', { name: 'Press the power button' }).tap(); await p.getByRole('button', { name: 'Draw the chart, so that it works hard' }).tap(); await expect(p.locator('.pcsay')).toContainText('In the same instant'); await c.close();
});
