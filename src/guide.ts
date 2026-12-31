/** The guided walkthrough: which step the player is on, and whether it has been done. Never changes the game. */
import one from '../content/cases/silent-workstation/guide.yaml';
import two from '../content/cases/second-doorman/guide.yaml';
import { assessSection, theoryStatus } from './engine/engine';
import type { CaseDef, GameState, Groups, Relation } from './engine/types';

export interface Step {
  id: string;
  title: string;
  tool?: string;
  /** Names in data-g attributes, separated by spaces. */
  target?: string;
  do?: string;
  why: string;
  /** Steps without this are for reading, and end with a button. */
  done?: Groups;
  button?: string;
  see?: string;
  cmd?: string;
  /** Where the command is typed: the bench, the recovery tools or one of the office computers. */
  shell?: string;
  /** For a skill used before: say what to do, and keep the line hidden until the player asks for it. */
  recall?: string;
  parts?: [string, string][];
  stuck?: string[];
  /** What a longer step is made of, as [name, key]. */
  track?: [string, string][];
  /** One question on the evidence board: which evidence, and whether it points to yes or no. */
  link?: { from: string; to: string; rel: Relation; q: string; options: { id: string; ok?: boolean; note: string }[] };
  /** One part of the report: what to choose, and the evidence laid out to prove it with. */
  part?: { id: string; choose: string; proof: string; offer: string[]; wrong: string; answer: string };
  ask?: { q: string; options: { text: string; ok?: boolean; note: string }[] };
  lesson?: string;
  /** Two things that sound alike, explained side by side with the result. */
  pair?: string;
}
export interface GuideDef { chapters: { title: string; steps: Step[] }[]; steps: Step[] }
const def = (x: unknown): GuideDef => { const chapters = x as GuideDef['chapters']; return { chapters, steps: chapters.flatMap((c) => c.steps) }; };
const guides: Record<string, GuideDef> = { 'silent-workstation': def(one), 'second-doorman': def(two) };
export const guideOf = (caseId: string) => guides[caseId];

export interface GuideState { on: boolean; seen: string[] }
export const newGuide = (s: GameState): GuideState => ({ on: s.difficulty === 'apprentice', seen: [] });
/** Steps that were split up. A save from before then keeps its place. */
const WAS: Record<string, string[]> = {
  tiefaults: ['legacy1', 'legacy2', 'bcd1', 'bcd2'], tieinnocent: ['clearbattery', 'clearupdate', 'clearplug'], tieclock: ['clock1', 'clock2'], tiewho: ['who1', 'who2', 'hand1', 'hand2'],
  reportintro: ['repstart', 'reportintro'],
  reportrest: ['repnature', 'repwhen', 'repwho', 'repsaid', 'reporrell', 'repremedy', 'submitreport'],
};
export function readGuide(x: unknown, s: GameState): GuideState {
  const g = x as GuideState | undefined;
  return g && typeof g.on === 'boolean' && Array.isArray(g.seen) ? { on: g.on, seen: [...new Set(g.seen.flatMap((i) => WAS[i as string] ?? [i]))].filter((i) => guideOf(s.caseId).steps.some((t) => t.id === i)) } : newGuide(s);
}

/**
 * A key is an observation, an item of evidence, a settled theory, or a fact about the bench:
 * plugged, open, strap, usb, loop, diskpart, screen:x, bay:x, dock:x, mount:x, letter:x, ran:x, saved:uefi, proven:x, tie:x>y, on:x (an office computer), phase:x.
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
    case 'loop': return !!s.linux.loop && !s.linux.flat;
    case 'diskpart': return !!s.winre.diskpart;
    case 'screen': return m.screen === v;
    case 'bay': return m.bay === v;
    case 'dock': return m.dock.some((d) => d.drive === v);
    case 'mount': return Object.values(s.linux.mounts).some((x) => x.volume === v);
    case 'letter': return Object.values(s.winre.letters).includes(v);
    case 'ran': return [...s.linux.history, ...s.winre.history].some((l) => l.trim().toLowerCase().replace(/\s+/g, ' ').startsWith(v));
    case 'saved': return m.fw.mode === v;
    case 'proven': return assessSection(s, c.report.find((r) => r.id === v)!) === 'proven';
    case 'tie': { const [from, to] = v.split('>'); return s.ties.some((x) => x.from === from && x.to === to && x.verdict === 'holds'); }
    case 'on': return s.net?.pc === v;
    case 'phase': return s.phase === v;
  }
  return s.obs.includes(key) || s.evidence.includes(key) || (c.theories.some((t) => t.id === key) && theoryStatus(c, s, key) !== 'open');
}
export const isDone = (c: CaseDef, s: GameState, t: Step) => !!t.done && t.done.every((g) => g.some((k) => reached(c, s, k)));

export const current = (caseId: string, g: GuideState): Step | undefined => guideOf(caseId).steps.find((t) => !g.seen.includes(t.id));

/** Steps from here on that the player has already done, so that they can be passed over together. */
export function ahead(c: CaseDef, s: GameState, g: GuideState): string[] {
  const rest = guideOf(c.id).steps.filter((t) => !g.seen.includes(t.id));
  const first = rest.findIndex((t) => t.done && !isDone(c, s, t));
  return (first < 0 ? rest : rest.slice(0, first)).map((t) => t.id);
}
