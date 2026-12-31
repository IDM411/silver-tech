/**
 * Plays the game on this computer and, only while the switch in the game is on, tells the Discord app what to show.
 * It uses nothing but Node. It listens on this computer only, and talks to nobody but the page and the Discord app.
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const PORT = 4817;

/** Where the Discord app may be listening, in the order Discord documents. */
export function pipes(platform = process.platform, env = process.env) {
  const all = Array.from({ length: 10 }, (_, i) => `discord-ipc-${i}`);
  if (platform === 'win32') return all.map((n) => `\\\\?\\pipe\\${n}`);
  const base = env.XDG_RUNTIME_DIR || env.TMPDIR || env.TMP || env.TEMP || '/tmp';
  return ['', 'app/com.discordapp.Discord', 'snap.discord'].flatMap((d) => all.map((n) => join(base, d, n)));
}
/** Discord's frame: a number for the kind, a number for the length, then JSON, in one write. */
export function frame(op, data) {
  const body = Buffer.from(JSON.stringify(data)), head = Buffer.alloc(8);
  head.writeUInt32LE(op, 0); head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}
/** Cuts what has arrived into whole frames and keeps the rest. */
export function unframe(buffer) {
  const frames = [];
  while (buffer.length >= 8) {
    const n = buffer.readUInt32LE(4);
    if (n > 65536) throw new Error('Frame too long');
    if (buffer.length < 8 + n) break;
    let data = {};
    try { data = JSON.parse(buffer.subarray(8, 8 + n).toString()); } catch { /* an empty frame */ }
    frames.push({ op: buffer.readUInt32LE(0), data });
    buffer = buffer.subarray(8 + n);
  }
  return { frames, rest: buffer };
}
const open = (path) => new Promise((ok, no) => { const s = connect(path); s.once('connect', () => { s.removeAllListeners('error'); ok(s); }); s.once('error', no); });

/** One line to the Discord app. Statuses: off, shown, no-discord, bad-id, lost. */
export class Presence {
  constructor({ paths = pipes(), gap = 4000 } = {}) { this.paths = paths; this.gap = gap; this.status = 'off'; this.last = 0; }
  async show(id, activity) {
    this.want = activity;
    if (this.id !== id) this.off(activity);
    this.id = id;
    if (this.joining) await this.joining;
    if (!this.socket && this.want && this.id === id) { this.joining ??= this.join(id).finally(() => { this.joining = null; }); await this.joining; }
    if (this.socket) this.send();
    return this.status;
  }
  async join(id) {
    // A new line to Discord knows nothing of what the old one was told.
    this.sent = null;
    let s;
    for (const p of this.paths) { try { s = await open(p); break; } catch { /* try the next one */ } }
    if (!s) { this.status = 'no-discord'; return; }
    // It may have been switched off while the door was being opened.
    if (!this.want || this.id !== id) { s.destroy(); return; }
    this.status = await new Promise((done) => {
      const t = setTimeout(() => { s.destroy(); done('lost'); }, 5000);
      let rest = Buffer.alloc(0), ready = false;
      const end = (why) => { clearTimeout(t); if (this.socket === s) { this.socket = null; this.status = why; } done(why); };
      s.on('error', () => end('lost')); s.on('close', () => end('lost'));
      s.on('data', (d) => {
        let got;
        try { got = unframe(Buffer.concat([rest, d])); } catch { s.destroy(); return; }
        rest = got.rest;
        for (const f of got.frames) {
          if (f.op === 3) s.write(frame(4, f.data));
          else if (f.op === 2) { end(f.data.code === 4000 ? 'bad-id' : 'lost'); s.destroy(); }
          else if (f.data.evt === 'READY' && !ready) { ready = true; clearTimeout(t); if (this.want && this.id === id) { this.socket = s; done('shown'); } else { s.destroy(); done('off'); } }
        }
      });
      s.write(frame(0, { v: 1, client_id: id }));
    });
  }
  /** Discord does not like a flood, so only the newest message is sent, a few seconds apart. */
  send() {
    const now = JSON.stringify(this.want);
    if (now === this.sent || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      if (!this.socket || !this.want) return;
      this.last = Date.now(); this.sent = JSON.stringify(this.want);
      this.socket.write(frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: this.want }, nonce: String(this.last) }));
    }, Math.max(0, this.last + this.gap - Date.now()));
  }
  /** Takes it off the profile at once. */
  off(next = null) {
    clearTimeout(this.timer); this.timer = null; this.want = next; this.sent = null; this.status = 'off';
    const s = this.socket; this.socket = null;
    if (s) s.end(frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: null }, nonce: 'off' }));
  }
}

const text = (x) => { const t = typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, 120) : ''; return t.length > 1 ? t : undefined; };
/** Only these fields can ever reach Discord. */
export function activityOf(m) {
  const start = Number.isInteger(m.start) && m.start > 0 ? m.start : undefined;
  return { details: text(m.details), state: text(m.state), ...(start && { timestamps: { start } }), instance: false };
}

export function serve({ game, port = PORT, presence = new Presence(), quiet = 150000 }) {
  let bye;
  const server = createServer((req, res) => {
    const at = `127.0.0.1:${server.address().port}`, own = [at, at.replace('127.0.0.1', 'localhost')];
    const say = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
    // Other web pages must not be able to use this.
    if (!own.includes(req.headers.host) || (req.headers.origin && !own.some((o) => req.headers.origin === `http://${o}`))) return say(403, { status: 'refused' });
    if (req.url === '/discord' && req.method === 'GET') return say(200, { helper: 'digital-detective', status: presence.status });
    if (req.url === '/discord' && req.method === 'POST') {
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 4000) req.destroy(); });
      req.on('end', async () => {
        let m; try { m = JSON.parse(body); } catch { return say(400, { status: 'refused' }); }
        clearTimeout(bye);
        if (!m?.on) { presence.off(); return say(200, { status: 'off' }); }
        if (!/^\d{17,20}$/.test(m.id ?? '')) { presence.off(); return say(200, { status: 'bad-id' }); }
        // The page speaks up now and then. If it falls silent, it was closed.
        bye = setTimeout(() => presence.off(), quiet); bye.unref();
        say(200, { status: await presence.show(m.id, activityOf(m)) });
      });
      return;
    }
    if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(readFileSync(game)); }
    say(404, { status: 'nothing here' });
  });
  return new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => ok(server)); });
}
const show = (url) => { const [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]]; spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); };

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const game = [join(here, 'game.html'), join(here, '../dist/index.html')].find((f) => existsSync(f)), url = `http://localhost:${PORT}/`;
  if (!game) { console.log('The game file is missing. Keep game.html in the same folder as this one.'); process.exit(1); }
  const presence = new Presence();
  try { await serve({ game, presence }); } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e;
    const mine = await fetch(`${url}discord`).then((r) => r.json()).then((r) => r.helper === 'digital-detective', () => false);
    console.log(mine ? 'The game is already running. Opening it.' : `Something else on this computer is using port ${PORT}. Close it and try again.`);
    if (mine && !process.env.NO_OPEN) show(url);
    process.exit(mine ? 0 : 1);
  }
  console.log(`\n  The Digital Detective is running at ${url}\n\n  Keep this window open while you play. Close it when you are done.\n  Discord shows nothing until you turn it on inside the game.\n`);
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { presence.off(); setTimeout(() => process.exit(0), 200); });
  if (!process.env.NO_OPEN) show(url);
}
