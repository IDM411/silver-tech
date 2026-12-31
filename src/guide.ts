/** The guided walkthrough: which step the player is on, and whether it has been done. Never changes the game. */
import data from '../content/cases/silent-workstation/guide.yaml';
import { theoryStatus } from './engine/engine';
import type { CaseDef, GameState, Groups } from './engine/types';

export interface Step {
  id: string;
  title: string;
  tool?: string;
  /** Names in data-g attributes, separated by spaces. */
  target?: string;
  do: string;
  why: string;
  /** Steps without this are for reading, and end with a button. */
  done?: Groups;
  button?: string;
  see?: string;
  cmd?: string;
  shell?: 'linux' | 'winre';
  parts?: [string, string][];
  stuck?: string[];
  ask?: { q: string; options: { text: string; ok?: boolean; note: string }[] };
  lesson?: string;
}
export const chapters = data as { title: string; steps: Step[] }[];
export const steps = chapters.flatMap((c) => c.steps);

export interface GuideState { on: boolean; seen: string[] }
export const newGuide = (s: GameState): GuideState => ({ on: s.difficulty === 'apprentice', seen: [] });
export function readGuide(x: unknown, s: GameState): GuideState {
  const g = x as GuideState | undefined;
  return g && typeof g.on === 'boolean' && Array.isArray(g.seen) ? { on: g.on, seen: g.seen.filter((i) => steps.some((t) => t.id === i)) } : newGuide(s);
}

/**
 * A key is an observation, an item of evidence, a settled theory, or a fact about the bench:
 * plugged, open, strap, usb, loop, diskpart, screen:x, bay:x, dock:x, mount:x, letter:x, ran:x, saved:uefi, filled:x, phase:x.
 * An exclamation mark in front turns it round.
 */
export function reached(c: CaseDef, s: GameState, key: string): boolean {
  if (key[0] === '!') return !reached(c, s, key.slice(1));
  const m = s.machine;
  const [k, v] = [key.split(':')[0], key.slice(key.indexOf(':') + 1)];
  switch (key.includes(':') ? k : key) {
    case 'plugged': return m.plugged;
    case 'open': return m.open;
    case 'strap': return m.strap;
    case 'usb': return m.usb;
    case 'loop': return !!s.linux.loop;
    case 'diskpart': return !!s.winre.diskpart;
    case 'screen': return m.screen === v;
    case 'bay': return m.bay === v;
    case 'dock': return m.dock.some((d) => d.drive === v);
    case 'mount': return Object.values(s.linux.mounts).some((x) => x.volume === v);
    case 'letter': return Object.values(s.winre.letters).includes(v);
    case 'ran': return [...s.linux.history, ...s.winre.history].some((l) => l.trim().toLowerCase().replace(/\s+/g, ' ').startsWith(v));
    case 'saved': return m.fw.mode === v;
    case 'filled': return !!s.report.choices[v]?.length && !!s.report.cites[v]?.length;
    case 'phase': return s.phase === v;
  }
  return s.obs.includes(key) || s.evidence.includes(key) || (c.theories.some((t) => t.id === key) && theoryStatus(c, s, key) !== 'open');
}
export const isDone = (c: CaseDef, s: GameState, t: Step) => !!t.done && t.done.every((g) => g.some((k) => reached(c, s, k)));

export const current = (g: GuideState): Step | undefined => steps.find((t) => !g.seen.includes(t.id));

/** Steps from here on that the player has already done, so that they can be passed over together. */
export function ahead(c: CaseDef, s: GameState, g: GuideState): string[] {
  const rest = steps.filter((t) => !g.seen.includes(t.id));
  const first = rest.findIndex((t) => t.done && !isDone(c, s, t));
  return (first < 0 ? rest : rest.slice(0, first)).map((t) => t.id);
}
