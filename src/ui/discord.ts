/** Shows on Discord what is being played. Off until the player turns it on, and only possible in the computer version, whose helper is in desktop/. */
import { useSyncExternalStore } from 'react';

export interface Shown { details: string; state: string }
interface State { here: boolean; ready: boolean; on: boolean; id: string; status: string }
const KEY = 'digital-detective:discord', began = Date.now();
const read = (): { on: boolean; id: string } => { try { const o = JSON.parse(localStorage.getItem(KEY) ?? ''); return { on: o.on === true, id: goodId(o.id) ? o.id : '' }; } catch { return { on: false, id: '' }; } };
export const goodId = (id: unknown): id is string => typeof id === 'string' && /^\d{17,20}$/.test(id);

let state: State = { here: false, ready: false, on: false, id: '', status: 'off' }, now: Shown = { details: 'At the bookshelf', state: 'Choosing a case' };
let beat: ReturnType<typeof setInterval> | undefined, turn = 0;
const ears = new Set<() => void>();
const set = (s: Partial<State>) => { state = { ...state, ...s }; ears.forEach((f) => f()); };
export const useDiscord = () => useSyncExternalStore((f) => { ears.add(f); return () => ears.delete(f); }, () => state);

const tell = (on: boolean) => {
  const mine = ++turn;
  return fetch('/discord', { method: 'POST', body: JSON.stringify(on ? { on, id: state.id, start: began, ...now } : { on }) }).then((r) => r.json()).then((r) => { if (mine === turn) set({ status: String(r.status) }); }, () => { if (mine === turn) set({ status: 'no-helper' }); });
};
function run() {
  clearInterval(beat);
  if (!state.here || !state.on) return;
  void tell(true);
  beat = setInterval(() => void tell(true), 30000);
}
/** Looks for the helper, which exists only where the game is served from this computer. */
export async function findDiscord() {
  if (state.here || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  const r = await fetch('/discord').then((x) => x.json()).catch(() => null);
  if (r?.helper !== 'digital-detective') return;
  // With the game's own ID built into the helper, the player has nothing to set up.
  const ready = r.ready === true, saved = read();
  set({ here: true, ready, on: saved.on && (ready || !!saved.id), id: saved.id }); run();
  addEventListener('pagehide', () => { if (state.on) navigator.sendBeacon('/discord', '{"on":false}'); });
  addEventListener('pageshow', (e) => { if (e.persisted) run(); });
}
export function setDiscord(on: boolean, id = state.id) {
  set({ on: on && (state.ready || goodId(id)), id, status: on ? 'asking' : 'off' });
  try { localStorage.setItem(KEY, JSON.stringify({ on: state.on, id })); } catch { /* it is only forgotten */ }
  if (state.on) run(); else { clearInterval(beat); void tell(false); }
}
export function playing(s: Shown) {
  if (s.details === now.details && s.state === now.state) return;
  now = s;
  if (state.here && state.on) void tell(true);
}
