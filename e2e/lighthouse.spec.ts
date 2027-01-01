import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { begin, DEED, faultOf, findings, ID, LATER, notes, report, VOICES, type More } from '../src/lighthouse';
import { FAULTS, type Fault } from '../src/sim/wifi';

test.use({ colorScheme: 'dark', reducedMotion: 'reduce' } as object);
const B = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' });
const shot = (p: Page, n: string, full = false) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/w-${n}.png`, fullPage: full }) : Promise.resolve());
const accessible = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
};
const narrow = async (p: Page, n: string) => { const was = p.viewportSize()!; await p.setViewportSize({ width: 375, height: 760 }); await p.waitForTimeout(150); expect(await p.evaluate(() => document.documentElement.scrollWidth), n).toBeLessThanOrEqual(375); await shot(p, `${n}-phone`, true); await p.setViewportSize(was); };
const KEY = `digital-detective:book:${ID}`, kept = (p: Page) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY) as Promise<{ at: number; stage: number; closed: boolean; more: More }>;
const enter = async (p: Page) => { await p.getByRole('button', { name: /Lighthouse Signal/ }).first().click(); await expect(p.locator('.reading.engine')).toBeVisible(); };
async function start(p: Page, at: number, seed = 1, stage = 0) {
  await p.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify({ at, stage, seen: [], closed: false, more: begin(at, undefined, seed) })]);
  await p.goto('/'); await enter(p);
}
const seedFor = (f: Fault) => Array.from({ length: 60 }, (_, i) => i).find((seed) => faultOf(LATER, { seed, round: 0 })!.truth === f)!;
async function hand(p: Page, at: number) {
  const m = (await kept(p)).more, f = faultOf(at, m)!; await B(p, 'Write the report').click(); await p.getByRole('radio', { name: FAULTS[f.truth].name }).check();
  const n = notes(at, m).length; for (let i = 0; i < n; i++) await p.getByRole('checkbox').nth(i).check(); await B(p, 'Hand in the report').click(); await expect(p.locator('.qnote.good')).toBeVisible(); await B(p, 'Go on').click();
}
const onward = async (p: Page) => { await expect(p.getByRole('region', { name: 'Found' })).toBeVisible(); await B(p, 'Next chapter').click(); await B(p, /Go to the bench|Talk to them/).click(); };

test('Case 004 from the first chapter to the last', async ({ page: p }) => {
  test.setTimeout(240_000); const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message)); const press = async (...list: (string | RegExp)[]) => { for (const x of list) await B(p, x).click(); }, pick = async (...list: string[]) => { for (const x of list) await p.getByRole('radio', { name: x, exact: true }).check(); };
  await p.goto('/'); await enter(p); await accessible(p, 'story'); await press('Go to the bench'); await accessible(p, 'plan'); await shot(p, '1-start', true);
  // One: whatever is marked, one thing at a time.
  let n = 0; while (await p.locator('.nowkey').count()) { expect(await p.locator('.nowkey').count()).toBe(1); await p.locator('.nowkey').click(); expect(++n).toBeLessThan(20); }
  await expect(p.locator('.outcome .good')).toHaveCount(3); await shot(p, '1', true); await narrow(p, '1'); await accessible(p, 'plan at the end'); await press('Finish this chapter'); await onward(p);
  // Two: a line that is fast and still no good, and then one that is.
  await press('Test the line', 'Let a month go by'); await expect(p.locator('.outcome .bad')).toHaveCount(1); await press(/^Fibre/); await shot(p, '2-fibre'); await press(/^Wireless from a tower/, 'Test the line'); await expect(p.locator('.pcsay')).toContainText('No link'); await press('On the gallery, 30 metres up', 'Walk round the gallery', 'Let a month go by'); await expect(p.locator('.outcome .good')).toHaveCount(4); await shot(p, '2', true); await narrow(p, '2'); await accessible(p, 'shore');
  await press('Go on', 'The way is so long that every answer comes late', 'Go on'); await onward(p);
  // Three: a tidy plug that lights the lamps and is bad, and then both ends after the card.
  const crimp = async (list: string) => { for (const x of list.split(', ')) await press(x); await press('Squeeze the crimper'); }, card = 'white and orange, orange, white and green, blue, white and blue, green, white and brown, brown';
  await crimp('white and orange, orange, white and green, green, white and blue, blue, white and brown, brown'); await press(/^Use the cable tester/); await expect(p.locator('.pcsay')).toContainText('in order: 1, 2, 3'); await press('Plug it in, and measure the speed'); await expect(p.locator('.pcsay')).toContainText('10 Mb/s'); await shot(p, '3-split', true);
  await press('Cut the plug off, and strip the cable'); await crimp(card); await press('The end at the gallery', 'Cut the plug off, and strip the cable'); await press('white and orange'); await shot(p, '3-wires', true); await accessible(p, 'wires'); await press('Take the last one out'); await crimp(card); await press('Plug it in, and measure the speed'); await expect(p.locator('.pcsay')).toContainText('1,000 Mb/s');
  await press('Probe bundle 1 to 5'); await expect(p.locator('.pcsay')).toContainText('Nobody has put a tone'); await press('Clip the tone generator to it, upstairs', 'Probe bundle 11 to 15', 'Probe bundle 16 to 20', 'Probe cable 16', 'Probe cable 17', 'Follow cable 17', 'See what hangs on the upper end of cable 17'); await shot(p, '3', true); await narrow(p, '3'); await accessible(p, 'cables');
  await press('Go on', 'The lamps show where each wire ends, and not which wires are twisted together', 'Go on'); await onward(p);
  // Four: broken voices.
  await press('Ring Pell', /^Over Wi-Fi, to the router/, /^Over Wi-Fi, to the world/, /^With a cable, to the router/, /^With a cable, to the world/, 'Who is using the line?', 'Hold the analyser beside it', 'Read its diary', 'Let voices go first (QoS)', 'Ring Pell'); await expect(p.locator('.pcsay')).toContainText('Every word is clear'); await shot(p, '4', true); await narrow(p, '4'); await accessible(p, 'calls'); await hand(p, 3); await shot(p, '4-found', true); await onward(p);
  await press('Be the stranger on the quay', 'Read the label on the box'); await expect(p.locator('.outcome .bad')).toHaveCount(3); await pick('WPA3-Personal only', 'cormorant-kettle-ninety-brass'); await press('Be the stranger on the quay', 'Join with your own two devices'); await expect(p.locator('.outcome .bad')).toContainText('before WPA3'); await pick('WPA2 and WPA3, both (AES)', 'Off'); await press('Join with your own two devices', 'Be the stranger on the quay'); await expect(p.locator('.outcome .bad')).toHaveCount(0); await shot(p, '5', true); await narrow(p, '5'); await accessible(p, 'locks');
  await press('Go on', 'When somebody leaves, only that one person’s key stops working', 'Go on'); await onward(p);
  await press('Read the router’s diary', /^37777/, 'Let a night go by'); await expect(p.locator('.outcome')).toContainText('at ten it is open again'); await shot(p, '6-start', true); await pick('A long one of your own', 'Only from inside the house', 'Off', 'Have a guest network of their own', 'Stands in a screened part (screened subnet)'); await press('Install the newest one', /^445/, /^3389/, /^8080/, 'Let a night go by'); await expect(p.locator('.outcome .bad')).toHaveCount(0); await shot(p, '6', true); await narrow(p, '6'); await accessible(p, 'router');
  await press('Go on', 'If somebody gets into it, they find nothing else there', 'Go on'); await onward(p);
  // Seven: people, papers and the report.
  while (await p.getByRole('button', { name: /^Read: / }).count()) await p.getByRole('button', { name: /^Read: / }).first().click();
  for (const w of [/Piet Marlowe/, /Casper Lund/, /Jonna Reef/]) { await p.getByRole('button', { name: w }).click(); await p.locator('.talk7 button').first().click(); }
  await p.getByLabel('Show something').selectOption({ label: 'The museum’s visitors’ book' }); await B(p, 'Show it').click(); await expect(p.locator('.talk7')).toContainText('I let him in'); await shot(p, '7', true); await accessible(p, 'people'); await B(p, 'Write the report').click();
  for (const [i, s] of report.entries()) {
    await p.getByRole('radio', { name: s.options.find((o) => o.ok)!.text }).check(); for (const x of s.need) await p.locator('.ticks label').filter({ has: p.locator('b', { hasText: findings.find((e) => e.id === x.any[0])!.title }) }).locator('input').check();
    await B(p, 'Hand in this part').click(); await expect(p.locator('.qnote.good')).toBeVisible(); await B(p, i === 2 ? 'Sign the report' : 'Next part').click();
  }
  expect((await kept(p)).more.marks[DEED].alone).toBe(true); await B(p, 'Next chapter').click(); expect((await kept(p)).at).toBe(LATER); expect(errors).toEqual([]);
});
test('the last chapter gives another house and an unseen fault, and closes the book', async ({ page: p }) => {
  await start(p, LATER, seedFor('mode')); await B(p, 'Go to the bench').click(); await expect(p.getByText('Give me a hint')).toHaveCount(0);
  for (const x of ['Ring Pell', 'Read its screen', 'Join with your own laptop', 'Read its diary']) await B(p, x).click(); await shot(p, '8', true); await narrow(p, '8'); await accessible(p, 'station'); await B(p, 'Take WPA2 and WPA3').click(); await B(p, 'Ring Pell').click();
  await hand(p, LATER); await expect(p.getByRole('region', { name: 'Found' })).toContainText('Nobody helped you'); await p.getByText('What it was not').click(); await expect(p.locator('.ruled dt')).toHaveCount(3);
  const pr = await p.evaluate(() => JSON.parse(localStorage.getItem('digital-detective:profile')!)); expect(pr.closed).toContain(ID); expect(pr.elsewhere).toEqual(['job:1201-5.5']); expect(pr.clean).toEqual([ID]);
  await B(p, 'Go to another house with another fault').click(); expect(faultOf(LATER, (await kept(p)).more)!.truth).not.toBe('mode'); expect((await kept(p)).closed).toBe(true);
});
test('an access point can be dragged into another room, and a save keeps it', async ({ page: p }) => {
  await start(p, VOICES, 1, 1); const b = (await p.locator('.cabinet').boundingBox())!, at = (x: number, y: number) => [b.x + (x * b.width) / 33, b.y + (y * b.height) / 21] as const;
  await p.mouse.move(...at(5.5, 12)); await p.mouse.down(); await p.mouse.move(...at(18, 8), { steps: 5 }); await p.mouse.up(); expect((await kept(p)).more.pc.aps.a!.room).toBe('hall'); const was = (await kept(p)).more; await p.reload(); await enter(p); expect((await kept(p)).more).toEqual(was);
});
test('an old save opens at the same topic, and says that the case is new', async ({ page: p }) => {
  await p.addInitScript(([k]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ at: 4, stage: 2, seen: [0, 1], closed: false })); }, [KEY]);
  await p.goto('/'); await enter(p); await expect(p.getByRole('heading', { name: 'An old lock' })).toBeVisible(); await expect(p.getByText('This case has been rebuilt.')).toBeVisible(); await accessible(p, 'rebuilt');
});
