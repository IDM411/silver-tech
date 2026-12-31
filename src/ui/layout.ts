import type { CaseDef, GameState } from '../engine/types';
import type { Places } from './ctx';

const WIDE = 265, TALL = 112, ACROSS = 4;
/** Lays the board out in columns: each theory with its own evidence above it, then anything not joined to a theory. */
export function tidy(c: CaseDef, s: GameState, on: Places): Places {
  const ids = Object.keys(on);
  const theories = c.theories.filter((t) => ids.includes(t.id));
  const placed = new Set<string>();
  const columns: { foot?: string; cards: string[] }[] = theories.map((t) => {
    const cards = s.ties.filter((x) => x.to === t.id && ids.includes(x.from) && !placed.has(x.from)).map((x) => x.from);
    cards.forEach((i) => placed.add(i));
    return { foot: t.id, cards };
  });
  const loose = ids.filter((i) => !placed.has(i) && !theories.some((t) => t.id === i));
  for (let i = 0; i < loose.length; i += 3) columns.push({ cards: loose.slice(i, i + 3) });
  const out: Places = {};
  let top = 20;
  for (let i = 0; i < columns.length; i += ACROSS) {
    const row = columns.slice(i, i + ACROSS);
    const high = Math.max(1, ...row.map((x) => x.cards.length));
    row.forEach((x, n) => {
      // Cards sit just above their theory.
      x.cards.forEach((id, k) => { out[id] = { x: 20 + n * WIDE, y: top + (high - x.cards.length + k) * TALL }; });
      if (x.foot) out[x.foot] = { x: 20 + n * WIDE, y: top + high * TALL + 40 };
    });
    top += high * TALL + 40 + 170;
  }
  return out;
}
