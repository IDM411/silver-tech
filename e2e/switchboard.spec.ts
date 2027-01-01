import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { begin, CABINET, DEED, faultOf, findings, ID, LATER, notes, report, type More } from '../src/switchboard';
import { FAULTS, type Fault } from '../src/sim/lan';

test.use({ colorScheme: 'dark', reducedMotion: 'reduce' } as object);
const B = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' });
const shot = (p: Page, n: string, full = false) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/n-${n}.png`, fullPage: full }) : Promise.resolve());
const accessible = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
};
const narrow = async (p: Page, n: string) => { const was = p.viewportSize()!; await p.setViewportSize({ width: 375, height: 760 }); await p.waitForTimeout(150); expect(await p.evaluate(() => document.documentElement.scrollWidth), n).toBeLessThanOrEqual(375); await shot(p, `${n}-phone`, true); await p.setViewportSize(was); };
const KEY = `digital-detective:book:${ID}`, kept = (p: Page) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY) as Promise<{ at: number; stage: number; closed: boolean; more: More }>;
const enter = async (p: Page) => { await p.getByRole('button', { name: /Switchboard/ }).first().click(); await expect(p.locator('.reading.engine')).toBeVisible(); };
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

test('Case 005 from the first chapter to the last', async ({ page: p }) => {
  test.setTimeout(240_000); const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('/'); await enter(p); await accessible(p, 'story'); await B(p, 'Go to the bench').click(); await accessible(p, 'empty cabinet');
  // One: a wrong box and a wrong socket first, and then whatever is marked.
  await B(p, 'DSL modem').click(); await B(p, /^Fibre from the street/).click(); await B(p, /^Socket of the DSL modem/).click(); await expect(p.locator('.pcsay')).toContainText('glass fibre'); await B(p, 'Let go of it').click();
  let n = 0; while (await p.locator('.nowkey').count()) { expect(await p.locator('.nowkey').count()).toBe(1); await p.locator('.nowkey').click(); expect(++n).toBeLessThan(40); }
  await shot(p, '1', true); await narrow(p, '1'); await accessible(p, 'cabinet'); await B(p, 'Finish this chapter').click(); await onward(p);
  // Two: the desk without an address.
  await B(p, 'Open a page').click(); await B(p, /^What is its address/).click(); await B(p, 'The day desk').click(); await B(p, /^What is its address/).click(); await B(p, 'Read all the lamps and labels').click(); await B(p, 'See what the Ledger is doing').click(); await shot(p, '2', true); await narrow(p, '2'); await accessible(p, 'desks');
  await B(p, 'The night desk').click(); await B(p, /^Cable of the night desk/).click(); await B(p, /^Switch, port 4/).click(); await B(p, 'Open a page').click(); await expect(p.locator('.pcsay')).toContainText('mayor’s photograph'); await hand(p, 1); await shot(p, '2-found', true); await onward(p);
  // Three: the rules of the Ledger.
  await B(p, 'Read the hidden lines of the mayor’s letter').click(); await B(p, 'Let a morning go by').click(); await expect(p.locator('.outcome .bad')).toHaveCount(4); await accessible(p, 'rules');
  for (const x of ['10.4.0.199', 'Is known to the Ledger, and always gets the same one', 'mail.city.example', 'Only 203.0.113.10, the city’s mail server']) await p.getByRole('radio', { name: x, exact: true }).check();
  await B(p, 'Let a morning go by').click(); await expect(p.locator('.outcome .good')).toHaveCount(5); await shot(p, '3', true); await narrow(p, '3'); await B(p, 'Go on').click(); await B(p, 'It looked at which machine handed the letter over').click(); await B(p, 'Go on').click(); await onward(p);
  for (const x of [/^Message desk/, /^Syslog server/, /^The Ledger/, /^Sign-in server/, /^Camera at the back door/]) await B(p, x).click(); await expect(p.locator('.nightline')).toContainText('02:10'); await B(p, /^Time server/).click(); await expect(p.locator('.nightline')).toContainText('02:17'); await B(p, 'Let the camera ask the time server').click(); await shot(p, '4', true); await narrow(p, '4'); await accessible(p, 'machines');
  await B(p, 'Go on').click(); await B(p, 'At 02:03, because its clock was seven minutes slow').click(); await B(p, 'At 02:17, because its clock was seven minutes slow').click(); await B(p, 'Go on').click(); await onward(p);
  await B(p, 'Knock at all doors from outside').click(); await B(p, 'Listen on the line while the night shift signs in').click(); await expect(p.locator('.pcsay')).toContainText('password'); await shot(p, '5', true); await narrow(p, '5'); await accessible(p, 'doors');
  await B(p, /Change it to SSH/).click(); for (const x of [/^22, SSH/, /^23, Telnet/, /^445, SMB/, /^3389, RDP/]) await B(p, x).click(); await B(p, 'Let an evening go by').click(); await B(p, 'Go on').click(); await B(p, 'TCP makes sure that every piece arrives, and UDP just sends').click(); await B(p, 'Go on').click(); await onward(p);
  await B(p, 'Look from the next table').click(); await B(p, 'Read who opened the folder').click(); await B(p, 'Mark this network as public').click(); await B(p, 'Connect the VPN to the exchange').click(); await p.getByLabel('Join drive T: to this folder').fill('\\\\files\\tides'); await B(p, 'Join it').click(); await B(p, 'Open drive T:').click(); await B(p, 'Look from the next table').click(); await shot(p, '6', true); await narrow(p, '6'); await accessible(p, 'laptop');
  await B(p, 'Go on').click(); await B(p, 'It was shared with everybody, on a network that it trusted').click(); await B(p, 'Go on').click(); await onward(p);
  // Seven: people, papers and the report.
  while (await p.getByRole('button', { name: /^Read: / }).count()) await p.getByRole('button', { name: /^Read: / }).first().click();
  for (const w of [/Rosalind Tew/, /Noor Haddad/, /Emeric Vane/]) { await p.getByRole('button', { name: w }).click(); await p.locator('.talk7 button').first().click(); }
  await p.getByLabel('Show something').selectOption({ label: 'A grey thread' }); await B(p, 'Show it').click(); await expect(p.locator('.talk7')).toContainText('I let him in'); await shot(p, '7', true); await accessible(p, 'people'); await B(p, 'Case notes').click(); await expect(p.getByRole('complementary', { name: 'Case notes' })).toContainText('Mr Lintel'); await B(p, 'Close the notes').click(); await B(p, 'Write the report').click();
  for (const [i, s] of report.entries()) {
    await p.getByRole('radio', { name: s.options.find((o) => o.ok)!.text }).check(); for (const x of s.need) await p.locator('.ticks label').filter({ has: p.locator('b', { hasText: findings.find((e) => e.id === x.any[0])!.title }) }).locator('input').check();
    await B(p, 'Hand in this part').click(); await expect(p.locator('.qnote.good')).toBeVisible(); await B(p, i === 2 ? 'Sign the report' : 'Next part').click();
  }
  expect((await kept(p)).more.marks[DEED].alone).toBe(true); await B(p, 'Next chapter').click(); expect((await kept(p)).at).toBe(LATER); expect(errors).toEqual([]);
});
test('the last chapter gives another house and an unseen fault, and closes the book', async ({ page: p }) => {
  await start(p, LATER, seedFor('gateway')); await B(p, 'Go to the bench').click(); await expect(p.getByText('Give me a hint')).toHaveCount(0);
  await B(p, 'Open a page').click(); await B(p, /^What is its address/).click(); await B(p, /^the Ledger ping/).click(); await B(p, /^the city hall, by number/).click(); await B(p, 'The day desk').click(); await B(p, 'Open a page').click(); await B(p, 'The night desk').click();
  await B(p, 'Open its settings').click(); await accessible(p, 'settings'); await shot(p, '8', true); await narrow(p, '8'); await p.getByLabel('Default gateway').fill('192.168.7'); await B(p, 'Save these settings').click(); await expect(p.locator('.pcsay')).toContainText('refuses'); await p.getByLabel('Default gateway').fill('192.168.7.254'); await B(p, 'Save these settings').click(); await B(p, 'Open a page').click();
  await hand(p, LATER); await expect(p.getByRole('region', { name: 'Found' })).toContainText('Nobody helped you'); await p.getByText('What it was not').click(); await expect(p.locator('.ruled dt')).toHaveCount(3);
  const pr = await p.evaluate(() => JSON.parse(localStorage.getItem('digital-detective:profile')!)); expect(pr.closed).toContain(ID); expect(pr.elsewhere).toEqual(['job:1201-2.6']); expect(pr.clean).toEqual([ID]);
  await B(p, 'Go to another house with another fault').click(); expect(faultOf(LATER, (await kept(p)).more)!.truth).not.toBe('gateway'); expect((await kept(p)).closed).toBe(true);
});
test('cables can be dragged, clicked and moved with a finger', async ({ page: p, browser }) => {
  await start(p, LATER, seedFor('service'), 1); const cv = p.locator('.cabinet'), b = (await cv.boundingBox())!, at = (x: number, y: number) => [b.x + (x * b.width) / 1000, b.y + (y * b.height) / 700] as const, port = (n: number) => at(226 + (n - 1) * 86, 326);
  await p.mouse.move(...port(5)); await p.mouse.down(); await p.mouse.move(...port(4), { steps: 5 }); await p.mouse.up(); expect((await kept(p)).more.pc.ports.night).toBe('s4');
  await p.mouse.move(...port(4)); await p.mouse.down(); await p.mouse.move(...at(500, 480), { steps: 5 }); await p.mouse.up(); expect((await kept(p)).more.pc.ports.night).toBeUndefined();
  await p.mouse.click(...at(416, 448)); await expect(p.getByRole('group', { name: 'Cable of the night desk: where does it go?' })).toBeVisible(); await p.mouse.click(...port(5)); expect((await kept(p)).more.pc.ports.night).toBe('s5');
  const was = (await kept(p)).more; await p.reload(); await enter(p); expect((await kept(p)).more).toEqual(was);
  const c = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }), q = await c.newPage(); await start(q, CABINET, 1, 1); await q.getByRole('button', { name: 'Optical network terminal (ONT)' }).tap(); await q.getByRole('button', { name: /^Fibre from the street/ }).tap(); await q.getByRole('button', { name: 'Glass socket of the fibre box' }).tap(); await expect(q.locator('.pcsay')).toContainText('turns green'); await c.close();
});
test('an old save opens at the same topic, and says that the case is new', async ({ page: p }) => {
  await p.addInitScript(([k]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ at: 4, stage: 2, seen: [0, 1], closed: false })); }, [KEY]); await p.goto('/'); await enter(p);
  await expect(p.getByText('This case has been rebuilt.')).toBeVisible(); await expect(p.getByText('Chapter 2 of 8')).toBeVisible(); await B(p, 'Begin at chapter one').click(); await expect(p.getByText('Chapter 1 of 8')).toBeVisible();
});
test('the same machine as a lab in the test room: no story at the end, and counted', async ({ page: p }) => {
  await p.addInitScript(([x, n]) => { Math.random = () => (Number(n) + 0.5) / 9973; if (!localStorage['digital-detective:profile']) localStorage['digital-detective:profile'] = x as string; }, [JSON.stringify({ v: 1, proofs: {}, read: [], closed: [ID] }), seedFor('gateway')]);
  await p.goto('/'); await B(p, 'Test room').click(); await B(p, "Begin: Case 005's bench").click();
  await B(p, 'Open a page').click(); await B(p, /^What is its address/).click(); await B(p, /^the Ledger ping/).click(); await B(p, /^the city hall, by number/).click(); await B(p, 'The day desk').click(); await B(p, 'Open a page').click(); await B(p, 'The night desk').click();
  await B(p, 'Open its settings').click(); await p.getByLabel('Default gateway').fill('192.168.7.254'); await B(p, 'Save these settings').click(); await B(p, 'Open a page').click();
  await B(p, 'Write the report').click(); await p.getByRole('radio', { name: FAULTS.gateway.name }).check(); for (const x of await p.getByRole('checkbox').all()) await x.check(); await B(p, 'Hand in the report').click(); await B(p, 'Go on').click();
  const end = p.getByRole('region', { name: 'Found' }); await expect(end).toContainText('The lab is done'); await expect(end).toContainText('Nobody helped you'); await shot(p, 'lab-end', true); await end.getByRole('button', { name: 'Back to the test room' }).click();
  await expect(p.getByRole('region', { name: 'Labs' })).toContainText('1 done, 1 with the first report right'); expect(await p.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
});
