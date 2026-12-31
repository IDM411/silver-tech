import type { CaseDef, GameState } from '../engine/types';
import type { Places } from './ctx';

const CARD = 215, THEORY = 265, TALL = 130, ACROSS = 1080;
/** Lays the board out in rows: each theory with its own evidence side by side above it, then anything not joined to a theory. */
export function tidy(c: CaseDef, s: GameState, on: Places): Places {
  const ids = Object.keys(on);
  const theories = c.theories.filter((t) => ids.includes(t.id));
  const placed = new Set<string>();
  const out: Places = {};
  let x = 20, y = 20;
  for (const t of theories) {
    const cards = s.ties.filter((k) => k.to === t.id && ids.includes(k.from) && !placed.has(k.from)).map((k) => k.from);
    cards.forEach((i) => placed.add(i));
    const wide = Math.max(THEORY, cards.length * CARD);
    if (x > 20 && x + wide > ACROSS) { x = 20; y += TALL + 220; }
    cards.forEach((id, k) => { out[id] = { x: x + (wide - cards.length * CARD) / 2 + k * CARD, y }; });
    out[t.id] = { x: x + (wide - THEORY) / 2, y: y + TALL + 30 };
    x += wide + 20;
  }
  if (theories.length) y += TALL + 220;
  ids.filter((i) => !placed.has(i) && !out[i]).forEach((id, k) => { out[id] = { x: 20 + (k % 5) * CARD, y: y + Math.floor(k / 5) * TALL }; });
  return out;
}
