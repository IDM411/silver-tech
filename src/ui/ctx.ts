import { createContext, useContext } from 'react';
import { claimStatus, coincidences } from '../engine/engine';
import type { Action, CaseDef, EvidenceDef, GameState, Outcome } from '../engine/types';
import type { GuideState } from '../guide';
import type { Profile, Proof } from '../curriculum/curriculum';

export type Tool = 'desk' | 'case' | 'people' | 'bench' | 'terminal' | 'files' | 'network' | 'office' | 'board' | 'notebook' | 'library' | 'report';
export const TOOLS: { id: Tool; name: string; hint: string }[] = [
  { id: 'case', name: 'Case file', hint: 'Briefing and documents' },
  { id: 'people', name: 'Interview room', hint: 'Question the witnesses' },
  { id: 'bench', name: 'Workstation bench', hint: 'Open, test and start the machine' },
  { id: 'terminal', name: 'Bench terminal', hint: 'Image and read the drive' },
  { id: 'files', name: 'File explorer', hint: 'Read what was recovered' },
  { id: 'network', name: 'Network map', hint: 'See what is connected to what' },
  { id: 'office', name: 'Office computers', hint: 'Test each computer' },
  { id: 'board', name: 'Evidence board', hint: 'Tie evidence to theories' },
  { id: 'notebook', name: 'Notebook', hint: 'Discoveries and notes' },
  { id: 'library', name: 'Library', hint: 'Practise and look things up' },
  { id: 'report', name: 'Report', hint: 'State and defend your findings' },
];
export const toolsOf = (c: CaseDef) => TOOLS.filter((t) => c.tools.includes(t.id));
export type Places = Record<string, { x: number; y: number }>;

export interface Ctx {
  c: CaseDef;
  s: GameState;
  /** A quiet action says nothing in the corner, because the screen itself answers. */
  act: (a: Action, quiet?: boolean) => Outcome;
  cases: CaseDef[];
  /** Back to the shelf of cases, with one of them picked out. */
  leave: (caseId?: string) => void;
  /** Everything seen in any case, which is what opens lessons and practice. */
  met: string[];
  tool: Tool;
  go: (t: Tool, focus?: string) => void;
  focus: string | null;
  profile: Profile;
  setProfile: (p: Profile) => void;
  prove: (lesson: string, kind: Proof) => void;
  places: Places;
  setPlaces: (p: Places) => void;
  clock: string;
  guide: GuideState;
  setGuide: (g: GuideState) => void;
  /** Opened from the shelf, with no case on the desk. */
  shelf?: boolean;
  /** Whether the board and the report are shown whole, or as one question at a time. */
  full: boolean;
  setFull: (on: boolean) => void;
}
export const Game = createContext<Ctx>(null!);
export const useGame = () => useContext(Game);

export function standing(c: CaseDef, s: GameState, e: EvidenceDef): { label: string; tone: string } {
  if (coincidences(c, s).includes(e.id)) return { label: 'Coincidence', tone: 'grey' };
  if (e.kind === 'claim') {
    const st = claimStatus(c, s, e.id);
    return st === 'contradicted' ? { label: 'Contradicted claim', tone: 'red' } : st === 'corroborated' ? { label: 'Corroborated claim', tone: 'green' } : { label: 'Unverified claim', tone: 'amber' };
  }
  return e.kind === 'fact' ? { label: 'Established fact', tone: 'green' } : e.kind === 'finding' ? { label: 'Technical finding', tone: 'green' } : { label: 'Circumstantial', tone: 'amber' };
}
