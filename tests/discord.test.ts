import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, type Server, type Socket } from 'node:net';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error The helper is plain JavaScript, so that it runs without a build.
import { activityOf, frame, pipes, Presence, serve, unframe } from '../desktop/play.mjs';

const ID = '123456789012345678', open: { close: (f?: () => void) => unknown }[] = [];
afterEach(() => { open.splice(0).forEach((x) => x.close()); });
/** Stands in for the Discord app. */
async function discord(refuse = false) {
  const path = join(mkdtempSync(join(tmpdir(), 'dd-')), 'discord-ipc-0'), got: any[] = [], socks: Socket[] = [];
  const s: Server = createServer((c) => { socks.push(c); let rest = Buffer.alloc(0); c.on('error', () => {}); c.on('data', (d) => { const u = unframe(Buffer.concat([rest, d as Buffer])); rest = u.rest; for (const f of u.frames) { got.push(f); if (f.op === 0) { const b = refuse ? frame(2, { code: 4000, message: 'Invalid Client ID' }) : frame(1, { cmd: 'DISPATCH', evt: 'READY' }); c.write(b.subarray(0, 5)); setTimeout(() => c.write(b.subarray(5)), 5); } } }); });
  await new Promise<void>((ok) => s.listen(path, ok)); open.push(s);
  return { path, got, socks, last: () => got.at(-1)?.data.args?.activity };
}
const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const web = async (paths: string[], quiet?: number) => {
  const game = join(mkdtempSync(join(tmpdir(), 'dd-')), 'game.html'); writeFileSync(game, '<title>game</title>');
  const s = await serve({ game, port: 0, presence: new Presence({ paths, gap: 0 }), quiet }); open.push(s); const port = s.address().port as number;
  return (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => new Promise<{ code: number; text: string }>((ok, no) => { const r = request({ port, host: '127.0.0.1', method, path, headers: { host: `localhost:${port}`, ...headers } }, (x) => { let t = ''; x.on('data', (d) => { t += d; }); x.on('end', () => ok({ code: x.statusCode!, text: t })); }); r.on('error', no); r.end(body ? JSON.stringify(body) : undefined); });
};
describe('the Discord helper', () => {
  it('knows where Discord listens on each system', () => {
    expect(pipes('win32', {})[3]).toBe('\\\\?\\pipe\\discord-ipc-3'); expect(pipes('darwin', { TMPDIR: '/var/x/' })[0]).toBe('/var/x/discord-ipc-0'); expect(pipes('linux', { XDG_RUNTIME_DIR: '/run/user/1', TMPDIR: '/t' })[0]).toBe('/run/user/1/discord-ipc-0');
  });
  it('shows, changes and removes what is being played', async () => {
    const d = await discord(), ask = await web([join(tmpdir(), 'nobody-here'), d.path]);
    expect(JSON.parse((await ask('POST', '/discord', { on: true, id: ID, details: 'Case 003: The Courier\'s Satchel', state: 'Chapter 2 of 5', start: 1000, clue: 'secret' })).text)).toEqual({ status: 'shown' }); await wait();
    expect(d.got[0]).toEqual({ op: 0, data: { v: 1, client_id: ID } }); expect(d.last()).toEqual({ details: 'Case 003: The Courier\'s Satchel', state: 'Chapter 2 of 5', timestamps: { start: 1000 }, instance: false });
    await ask('POST', '/discord', { on: true, id: ID, details: 'At the bookshelf', state: 'Choosing a case', start: 1000 }); await wait(); expect(d.last().details).toBe('At the bookshelf'); expect(d.socks).toHaveLength(1);
    expect(JSON.parse((await ask('POST', '/discord', { on: false })).text)).toEqual({ status: 'off' }); await wait(); expect(d.last()).toBeNull(); expect(d.socks[0].destroyed || d.socks[0].readableEnded).toBe(true);
    expect(JSON.parse((await ask('POST', '/discord', { on: true, id: ID, details: 'Again' })).text).status).toBe('shown'); await wait(); expect(d.last().details).toBe('Again');
  });
  it('takes it down by itself when the page falls silent', async () => {
    const d = await discord(), ask = await web([d.path], 60); await ask('POST', '/discord', { on: true, id: ID, details: 'Here' }); await wait(30); expect(d.last().details).toBe('Here'); await wait(90); expect(d.last()).toBeNull();
  });
  it('says what is wrong, and does not break the game', async () => {
    const none = await web([join(tmpdir(), 'nobody-here')]); expect((await none('GET', '/')).text).toContain('game'); expect(JSON.parse((await none('POST', '/discord', { on: true, id: ID })).text).status).toBe('no-discord'); expect(JSON.parse((await none('POST', '/discord', { on: true, id: 'abc' })).text).status).toBe('bad-id');
    const d = await discord(true), ask = await web([d.path]); expect(JSON.parse((await ask('POST', '/discord', { on: true, id: ID })).text).status).toBe('bad-id');
  });
  it('comes back after Discord was closed', async () => {
    const d = await discord(), ask = await web([d.path]); await ask('POST', '/discord', { on: true, id: ID, details: 'Here' }); await wait(); d.socks[0].destroy(); await wait(); expect(JSON.parse((await ask('GET', '/discord')).text).status).toBe('lost');
    await ask('POST', '/discord', { on: true, id: ID, details: 'Here' }); await wait(); expect(d.socks).toHaveLength(2); expect(d.last().details).toBe('Here');
  });
  it('listens to the game alone', async () => {
    const ask = await web([]); expect((await ask('POST', '/discord', { on: false }, { origin: 'https://evil.example' })).code).toBe(403); expect((await ask('GET', '/', undefined, { host: 'evil.example' })).code).toBe(403); expect((await ask('GET', '/../package.json')).code).toBe(404); expect((await ask('POST', '/discord')).code).toBe(400);
  });
  it('lets only short, named fields through', () => { expect(activityOf({ details: 'x'.repeat(500), state: 5, start: 'soon', answer: 'no' })).toEqual({ details: 'x'.repeat(120), state: undefined, instance: false }); });
});
