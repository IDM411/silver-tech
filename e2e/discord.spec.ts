import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Discord's frames: kind, length, JSON. */
const frame = (op: number, data: unknown) => { const body = Buffer.from(JSON.stringify(data)), head = Buffer.alloc(8); head.writeUInt32LE(op, 0); head.writeUInt32LE(body.length, 4); return Buffer.concat([head, body]); };
const unframe = (b: any) => { const frames: { op: number; data: any }[] = []; while (b.length >= 8) { const n = b.readUInt32LE(4); frames.push({ op: b.readUInt32LE(0), data: JSON.parse(b.subarray(8, 8 + n).toString()) }); b = b.subarray(8 + n); } return { frames }; };

const shot = (p: Page, n: string) => (process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }) : Promise.resolve());
const URL = 'http://localhost:4817/', button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
test('Discord is off at first, goes on and off with one click, and never hears a clue', async ({ page: p, context }) => {
  // A stand-in for the Discord app, and the real helper.
  const dir = mkdtempSync(join(tmpdir(), 'dd-')), seen: any[] = [];
  const app = createServer((c) => { c.on('error', () => {}); c.on('data', (d) => { for (const f of unframe(d).frames) { if (f.op === 0) c.write(frame(1, { cmd: 'DISPATCH', evt: 'READY' })); else seen.push(f.data.args.activity); } }); });
  await new Promise<void>((ok) => app.listen(join(dir, 'discord-ipc-0'), ok));
  execFileSync('sh', ['desktop/build.sh']);
  const helper: ChildProcess = spawn('desktop/out/play', [], { env: { ...process.env, XDG_RUNTIME_DIR: dir, NO_OPEN: '1' } });
  try {
    await new Promise<void>((ok) => helper.stdout!.on('data', (d) => String(d).includes('running') && ok()));
    expect((await p.request.get(`${URL}audio/rain.mp3`)).status()).toBe(200);
    await p.goto(URL); await expect(button(p, 'Discord: off')).toBeVisible(); await p.waitForTimeout(300); expect(seen).toEqual([]);
    await button(p, 'Discord: off').click(); await shot(p, 'd-setup'); expect((await new AxeBuilder({ page: p }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    await p.getByLabel('Application ID').fill('12'); await expect(button(p, 'Turn it on')).toBeDisabled(); await p.getByLabel('Application ID').fill('123456789012345678'); await button(p, 'Turn it on').click();
    await expect(p.getByText('Discord is showing the game')).toBeVisible(); await shot(p, 'd-on'); await expect.poll(() => seen.at(-1)?.details).toBe('At the bookshelf'); await p.keyboard.press('Escape');
    await p.getByRole('button', { name: /The Courier's Satchel/ }).click(); await expect.poll(() => seen.at(-1), { timeout: 8000 }).toMatchObject({ details: "Case 003: The Courier's Satchel", state: 'Chapter 1 of 5' });
    await p.reload(); await expect(button(p, 'Discord: on')).toBeVisible();
    await button(p, 'Discord: on').click(); await expect(button(p, 'Discord: off')).toBeVisible(); await expect.poll(() => seen.at(-1)).toBeNull();
    const n = seen.length; await p.getByRole('button', { name: /The Last Lamp/ }).click(); await p.waitForTimeout(400); expect(seen).toHaveLength(n);
    await p.setViewportSize({ width: 375, height: 760 }); await shot(p, 'd-phone'); expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375); await p.setViewportSize({ width: 1280, height: 800 });
    await button(p, 'Discord: off').click(); await expect.poll(() => seen.at(-1)?.details, { timeout: 8000 }).toBe('Case 016: The Last Lamp');
    await context.newPage(); await p.close(); await expect.poll(() => seen.at(-1)).toBeNull();
  } finally { helper.kill(); app.close(); }
});
test('with the ID built in, one click is all it takes', async ({ page: p }) => {
  const told: any[] = [];
  await p.route('**/discord', async (r) => { if (r.request().method() === 'POST') told.push(r.request().postDataJSON()); await r.fulfill({ json: { helper: 'digital-detective', ready: true, status: told.at(-1)?.on ? 'shown' : 'off' } }); });
  await p.goto('/'); expect(told).toEqual([]); await button(p, 'Discord: off').click(); await expect(p.getByText('Discord is showing the game')).toBeVisible(); await expect(p.getByLabel('Application ID')).toHaveCount(0); await expect(button(p, 'Change the ID')).toHaveCount(0);
  await p.reload(); await button(p, 'Discord: on').click(); await expect(button(p, 'Discord: off')).toBeVisible(); expect(told.at(-1)).toEqual({ on: false });
});
test('the online game has no Discord switch, and all progress can be moved at once', async ({ page: p, context, browser, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await p.goto('/'); await expect(p.getByText('The Digital Detective')).toBeVisible(); await expect(p.getByRole('button', { name: /^Discord/ })).toHaveCount(0);
  await p.getByRole('button', { name: /The Courier's Satchel/ }).click(); await button(p, 'Look at: the underside').click(); await button(p, 'Back to the shelf').click(); await p.getByRole('button', { name: /The Silent Workstation/ }).click(); await button(p, 'Take the case').click(); await button(p, 'Leave').click();
  await p.getByText('Move your progress').click(); await button(p, 'Copy all my progress').click(); await expect(p.getByText('Copied. Now paste')).toBeVisible(); const code = await p.evaluate(() => navigator.clipboard.readText());
  const other = await (await browser.newContext()).newPage(); await other.goto(baseURL!); await other.getByRole('button', { name: /The Last Lamp/ }).click(); await button(other, 'Back to the shelf').click();
  await other.getByText('Move your progress').click(); await other.getByLabel('Paste a code from another browser').fill(code); await button(other, 'Load').click(); await expect(other.getByText('This will replace')).toBeVisible(); await shot(other, 'd-move'); await button(other, 'Replace it').click();
  await expect(other.getByRole('button', { name: /The Silent Workstation/ })).toContainText('Open'); await expect(other.getByRole('button', { name: /The Last Lamp/ })).toContainText('New'); await other.getByRole('button', { name: /The Courier's Satchel/ }).click(); await expect(other.getByText('The bottom cover bulges')).toBeVisible();
});
