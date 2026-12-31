import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const shot = (p: Page, n: string) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : Promise.resolve());
const tool = (p: Page, name: string) => p.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name, exact: true }).click();
const press = (p: Page, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' }).first().click();
const accessible = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).exclude('.react-flow__attribution').analyze();
  expect.soft(r.violations.map((v) => `${where}: ${v.id} ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
};
async function begin(p: Page, level = 'Investigator') {
  await p.goto('/'); await p.getByText('How much help do you want?').click(); await p.getByText(level, { exact: true }).click(); await p.getByRole('button', { name: /The Silent Workstation/ }).click(); await press(p, 'Take the case');
}
async function sh(p: Page, ...lines: string[]) { for (const l of lines) { await p.locator('.shell input').fill(l); await p.locator('.shell input').press('Enter'); } }
async function tie(p: Page, from: string, to: string, rel = 'It supports') {
  const f = p.locator('.tieform'); await f.getByLabel('Evidence').selectOption({ label: from }); await f.getByLabel('Theory or claim').selectOption({ label: to }); await f.getByRole('button', { name: rel }).click();
}

test.beforeEach(({ page }) => { page.on('pageerror', (e) => { throw e; }); });

test('the case can be played from the briefing to the epilogue', async ({ page: p }) => {
  const errors: string[] = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await p.goto('/'); await shot(p, '01-title'); await accessible(p, 'title');
  await begin(p); await shot(p, '02-desk'); await accessible(p, 'desk');

  await tool(p, 'Interview room');
  for (const q of ['When did the workstation last work?', 'Who has touched it since?', 'Who can get into the building at night?']) await press(p, q);
  await shot(p, '03-people'); await accessible(p, 'people');
  await press(p, /Ruben Achterberg/); for (const q of ['When did you last work on that machine?', 'Do you monitor the workstations?', 'What brought you in on Thursday night?', 'Can anyone confirm you were in the basement?']) await press(p, q);
  await press(p, /Beatriz Okonjo/); await press(p, 'Tell me about the plug.');
  await press(p, /Corin Vance/); await press(p, 'Where were you on Thursday evening?');

  await tool(p, 'Case file'); for (const d of ['Halyard monitoring report', 'Network switch session log', 'Courier door register']) await press(p, d);
  await shot(p, '04-case'); await accessible(p, 'case');

  await tool(p, 'Workstation bench'); await press(p, 'Connect power lead'); await press(p, 'Power on'); await expect(p.getByText('No bootable device found.')).toBeVisible();
  await press(p, 'Power on into Setup (F2)'); for (const x of ['Main', 'Storage', 'Boot', 'Security', 'Event log']) await press(p, x);
  await shot(p, '05-setup'); await accessible(p, 'setup'); await press(p, 'Discard and power off');
  await press(p, 'Disconnect power lead'); await press(p, 'Remove side panel'); await press(p, 'Wear wrist strap'); await press(p, 'CMOS battery'); await press(p, 'Measure its voltage');
  await shot(p, '06-bench'); await accessible(p, 'bench');
  await press(p, 'Dock through write blocker');

  await tool(p, 'Bench terminal'); await sh(p, 'smartctl -a /dev/sdb', 'fdisk -l /dev/sdb', 'dd if=/dev/sdb of=orrell.img bs=4M', 'sha256sum /dev/sdb orrell.img', 'losetup -rPf --show orrell.img', 'mount -o ro /dev/loop0p1 /mnt/esp', 'mount -o ro /dev/loop0p3 /mnt/windows', 'ls -l /mnt/esp/EFI/Microsoft/Boot', 'fls -r -d -l /dev/loop0p1');
  await expect(p.getByText('_CD', { exact: false }).first()).toBeVisible(); await shot(p, '07-terminal'); await accessible(p, 'terminal');

  await tool(p, 'File explorer'); for (const x of [/^Users/, /^torrell/, /^Desktop/, /^thursday/]) await press(p, x);
  await shot(p, '08-files'); await accessible(p, 'files');
  await p.locator('.crumbs').getByRole('button', { name: 'Windows' }).click(); for (const x of ['Windows', 'System32', 'winevt', 'Logs']) await p.locator('.listing').getByRole('button', { name: new RegExp(`^${x}`) }).click(); await press(p, /^System\.evtx/); await expect(p.getByRole('heading', { name: 'System event log' })).toBeVisible();

  await tool(p, 'Workstation bench'); await press(p, 'Dock at the bench'); await tool(p, 'Bench terminal'); await sh(p, 'dd if=orrell.img of=/dev/sdc bs=4M');
  await tool(p, 'Workstation bench'); await p.locator('.drive').nth(1).getByRole('button', { name: 'Fit in workstation' }).click(); await press(p, 'Connect power lead');
  await press(p, 'Power on into Setup (F2)'); await press(p, 'Boot'); await press(p, 'UEFI'); await press(p, 'Save and power off'); await press(p, 'Power on'); await expect(p.locator('.blue')).toBeVisible(); await shot(p, '09-bcd');
  await press(p, 'Insert recovery stick'); await press(p, 'Restart'); await sh(p, 'diskpart', 'list volume', 'select volume 1', 'assign letter=S', 'exit', 'bcdboot C:\\Windows /s S: /f UEFI'); await expect(p.getByText('Boot files successfully created.')).toBeVisible(); await shot(p, '10-winre');
  await press(p, 'Pull out recovery stick'); await press(p, 'Power on'); await expect(p.getByText('Windows has started.')).toBeVisible();

  await tool(p, 'Evidence board');
  const clock = 'The firmware clock was put back one hour during the night session on Thursday.', vance = 'Vance was in the building, and nobody else was, when the workstation was altered.';
  await tie(p, 'Courier door register', vance); await tie(p, 'Firmware event log', vance); await tie(p, 'Firmware clock is one hour slow', clock); await tie(p, 'Firmware event log', clock);
  await tie(p, 'CMOS battery reads 3.02 V', 'The CMOS battery ran down and the firmware lost its settings.', 'It contradicts');
  await expect(p.locator('.standing')).toContainText('Vance came in at 23:28'); await expect(p.locator('.react-flow__edge')).toHaveCount(5); await shot(p, '11-board'); await accessible(p, 'board');
  // Pull a thread by hand.
  await p.locator('.tray summary', { hasText: 'Records of events' }).click();
  await p.locator('.tray').getByRole('button', { name: 'Windows log for Thursday' }).click(); await p.locator('.tray').getByRole('button', { name: 'Orrell disabled her own machine before she left.' }).click();
  await p.locator('.react-flow__controls-fitview').click(); await p.waitForTimeout(500);
  const a = (await p.locator('.react-flow__node', { hasText: 'Windows log for Thursday' }).locator('.react-flow__handle').boundingBox())!, b = (await p.locator('.react-flow__node', { hasText: 'Orrell disabled' }).locator('.react-flow__handle').boundingBox())!;
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(b.x + 40, b.y + 40, { steps: 8 }); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }); await p.mouse.up();
  await p.getByRole('dialog').getByRole('button', { name: 'contradicts' }).click(); await expect(p.locator('.react-flow__edge')).toHaveCount(6); await shot(p, '12-board-after');

  await tool(p, 'Notebook'); await shot(p, '13-notebook'); await accessible(p, 'notebook');
  await tool(p, 'Library'); await shot(p, '14-library'); await accessible(p, 'library'); await press(p, 'Your competence'); await accessible(p, 'record'); await press(p, 'A+ objectives'); await expect(p.getByText('All 63 A+ topics have a chapter')).toBeVisible(); await accessible(p, 'matrix'); await shot(p, '15-matrix');

  // A reload keeps everything.
  await p.reload(); await press(p, 'Continue the case'); await tool(p, 'Evidence board'); await expect(p.locator('.react-flow__edge')).toHaveCount(6);

  await tool(p, 'Report');
  const write: [string, string[], string[]][] = [
    ['Why it would not start', ['The firmware was set to legacy boot on a GPT disk', 'The boot configuration store was missing'], ['The clone starts', 'Boot mode is Legacy only', 'The boot store is missing']],
    ['Accident or design', ['Somebody changed it on purpose'], ['Firmware event log', 'Windows log for Thursday']], ['When it happened', ['Thursday, 23:36 to 23:57'], ['Firmware event log', 'Firmware clock is one hour slow']],
    ['Who had the opportunity', ['Corin Vance'], []], ['What the witnesses said', ['Falk: nobody has touched it since', 'Vance: I left at seven and went to dinner, and came in on Friday'], ['Courier door register', 'Firmware event log']],
    ['Where Orrell is', ['She left on a planned journey, and her safe arrival is not yet confirmed'], ['Orrell planned to go', 'Courier door register']], ['What the Courier should do', ['Set a firmware administrator password, and stop the machine starting from USB', 'Restore UEFI mode and turn Secure Boot back on', 'Keep the original drive sealed, and return the machine to service on a clone'], ['No firmware password']],
  ];
  for (const [h, ch, ci] of write) { const r = p.getByRole('region', { name: h, exact: true }); for (const x of ch) await r.getByLabel(x, { exact: true }).check(); for (const x of ci) await r.getByRole('combobox').selectOption({ label: x }); }
  await press(p, 'Submit the report'); await expect(p.locator('.margin.returned')).toHaveCount(1); await accessible(p, 'report'); await shot(p, '16-report');
  const who = p.getByRole('region', { name: 'Who had the opportunity' }); for (const x of ['Courier door register', 'Firmware event log']) await who.getByRole('combobox').selectOption({ label: x });
  await press(p, 'Submit the report'); await expect(p.getByRole('heading', { name: 'The report is challenged' })).toBeVisible(); await shot(p, '17-defence'); await accessible(p, 'defence');
  await press(p, /numbered in order/); await press(p, /It records a badge\./); await press(p, /same SHA-256/);
  await expect(p.getByRole('heading', { name: 'Case 001 is closed' })).toBeVisible(); await shot(p, '18-closed'); await accessible(p, 'closed');
  expect(errors).toEqual([]);
});

test('works by keyboard alone at the terminal and leaves the player free to move on', async ({ page: p }) => {
  await begin(p); await tool(p, 'Bench terminal'); const i = p.locator('.shell input'); await i.focus();
  await p.keyboard.type('hel'); await p.keyboard.press('Tab'); await expect(i).toHaveValue('help '); await p.keyboard.press('Enter'); await expect(p.locator('.lines')).toContainText('smartctl');
  await p.keyboard.press('ArrowUp'); await expect(i).toHaveValue('help '); await i.fill(''); await p.keyboard.press('Tab'); await expect(i).not.toBeFocused();
});

test('fits a phone', async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 760 }); await begin(p, 'Apprentice Detective');
  for (const t of ['desk', 'case', 'people', 'bench', 'terminal', 'files', 'board', 'notebook', 'library', 'report']) {
    await p.evaluate((h) => { location.hash = h; }, t); await expect(p.locator('main h1').first()).toBeAttached(); await p.waitForTimeout(150);
    expect(await p.evaluate(() => document.documentElement.scrollWidth), t).toBeLessThanOrEqual(375); if (t !== 'desk') await expect(p.locator('nav [aria-current=page]')).toBeInViewport({ ratio: 0.95 }); await shot(p, `m-${t}`);
  }
});

test('moves a case with a save code', async ({ page: p, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await begin(p); await tool(p, 'Interview room'); await press(p, 'Who has touched it since?'); await tool(p, 'Case file'); await press(p, 'Copy the save code'); await expect(p.getByText('Copied.')).toBeVisible();
  const code = await p.evaluate(() => navigator.clipboard.readText()); await p.evaluate(() => localStorage.clear()); await p.goto('/?fresh'); 
  await p.getByText('Load a save code').click(); await p.getByLabel('Paste the code from another browser').fill('nonsense'); await press(p, 'Load'); await expect(p.getByText('That code is damaged')).toBeVisible();
  await p.getByLabel('Paste the code from another browser').fill(code); await press(p, 'Load'); await tool(p, 'Notebook'); await expect(p.getByText('Nobody has touched it since').first()).toBeVisible();
});

test('lets clicks through the evidence slips to the controls beneath', async ({ page: p }) => {
  await begin(p);
  await tool(p, 'Workstation bench'); await press(p, 'Power on');
  const slip = p.locator('.slip').first(); await expect(slip).toBeVisible();
  const [body, close] = await slip.evaluate((el) => {
    const at = (q: Element) => { const r = q.getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.slip'); };
    return [at(el), at(el.querySelector('button')!)];
  });
  expect(body).toBe(false); expect(close).toBe(true);
});

test('plays music after the first click, and the player can quieten it', async ({ page: p }) => {
  // Listens at the point where sound leaves the page.
  await p.addInitScript(() => {
    const real = AudioNode.prototype.connect as (...a: unknown[]) => unknown;
    AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode, ...rest: number[]) {
      if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) { const a = this.context.createAnalyser(); a.fftSize = 32768; real.call(this, a); (window as any).ear = a; }
      return real.call(this, to, ...rest);
    } as never;
  });
  const loud = () => p.evaluate(() => { const a = (window as any).ear as AnalyserNode | undefined; if (!a) return -1; const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((x, y) => x + y * y, 0) / d.length); });
  await p.goto('/'); expect(await loud()).toBe(-1);
  await p.getByRole('button', { name: /The Silent Workstation/ }).click(); await press(p, 'Take the case');
  await expect.poll(loud, { timeout: 8000 }).toBeGreaterThan(0.004);
  await press(p, 'Sound'); await accessible(p, 'sound settings'); await shot(p, 'snd'); const music = p.getByRole('slider', { name: /Music/ }); await music.focus(); await p.keyboard.press('Home'); await expect(music).toHaveValue('0');
  await press(p, 'Turn all sound off'); await expect.poll(loud, { timeout: 8000 }).toBeLessThan(0.0005);
  await p.keyboard.press('Escape'); await expect(p.getByRole('group', { name: 'Sound settings' })).toHaveCount(0);
  await p.reload(); await press(p, 'Continue the case'); await expect(p.getByRole('button', { name: 'Sound off' })).toBeVisible(); await p.waitForTimeout(300); expect(await loud()).toBe(-1);
});
