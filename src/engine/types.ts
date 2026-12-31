import type { MachineState } from '../sim/machine';
import type { NetDef, NetState } from '../sim/net';

export type EvidenceKind = 'claim' | 'fact' | 'finding' | 'circumstantial';
export type Relation = 'supports' | 'contradicts';
export type Difficulty = 'apprentice' | 'investigator' | 'consulting' | 'master';

/** Each inner list is a choice: at least one of its items is needed. Every inner list must be met. */
export type Groups = string[][];

export interface EvidenceDef {
  id: string;
  title: string;
  kind: EvidenceKind;
  /** One of the case's groups. */
  group: string;
  source: string;
  text: string;
  /** What it means, for somebody who knows nothing about computers. */
  plain?: string;
  /** Observations that must all have been made before the item is entered in the notebook. */
  when: string[];
  /** For claims only: what settles them. */
  supports?: Groups;
  contradicts?: string[];
  /** Consistent with the statement but not enough to settle it. */
  fits?: string[];
  settled?: { supported?: string; contradicted?: string };
  replies?: Record<string, string>;
  concept?: string;
}

export interface TheoryDef {
  id: string;
  kind: 'fault' | 'cause' | 'inference' | 'person';
  statement: string;
  /** The same idea as a yes or no question in everyday words, and its answer once it is settled. */
  ask: string;
  answer: string;
  /** Offered once any of these are in the notebook. */
  offer: string[];
  truth: boolean;
  supports?: Groups;
  /** When set, this many items from the first group are needed instead of one. */
  atLeast?: number;
  needsTheories?: string[];
  needsText?: string;
  contradicts?: string[];
  fits?: string[];
  settledText: string;
  replies?: Record<string, string>;
  /** Evidence about a real event that turns out to have no bearing. */
  coincidence?: string[];
  concept?: string;
}

export interface Topic {
  id: string;
  ask: string;
  say: string;
  needs?: Needs;
  gives?: string[];
}
export interface Needs { evidence?: string[]; theories?: string[]; obs?: string[] }
export interface CharacterDef {
  id: string;
  name: string;
  role: string;
  /** Who they are in one or two plain sentences. */
  who: string;
  look: string;
  portrait: { skin: string; hair: string; coat: string; style: string };
  greeting: string;
  topics: Topic[];
  present: Record<string, { say: string; needs?: Needs; gives?: string[]; before?: string }>;
  shrug: string[];
}

export interface FileDef {
  path: string;
  size: number;
  time: string;
  type?: 'text' | 'mail' | 'events' | 'binary' | 'sheet';
  body?: string;
  gives?: string[];
  mail?: { from: string; to: string; date: string; subject: string; headers?: string };
  events?: { time: string; level: string; source: string; id: number; text: string }[];
  rows?: string[][];
}

export interface ReportSection {
  id: string;
  title: string;
  prompt: string;
  /** The same question in everyday words. */
  ask: string;
  multi?: boolean;
  options: { id: string; text: string; plain?: string }[];
  answer: string[];
  /** For multi sections: extra options that are acceptable but not required. */
  allowed?: string[];
  cite: Groups;
  /** Extra groups required at Consulting and Master level. */
  citeHard?: Groups;
  /** Shown whenever the section fails, right choice or wrong, so that it cannot confirm a guess. */
  returned: string;
  proven: string;
  concepts?: string[];
}

export interface Challenge {
  id: string;
  ask: string;
  /** The same question in everyday words. */
  plain: string;
  when?: 'intact' | 'altered';
  options: { id: string; text: string; plain: string; reply: string }[];
  answer: string;
}

export interface Hint { id: string; unless: string[]; needs?: string[]; text: string; tool: string; nudge: string }

export interface CaseDef {
  id: string;
  number: string;
  title: string;
  campaign: string;
  date: string;
  startMinutes: number;
  /** One sentence for the shelf of cases, and how long it takes. */
  teaser: string;
  length: string;
  /** The day the case opens on. */
  day: { weekday: string; date: number; month: string };
  /** The tools on the desk for this case. */
  tools: string[];
  reportTitle: string;
  /** First line of the custody record. */
  received: string;
  /** The observation that proves a repair, and turns a fault into a root cause. */
  provedBy: string;
  net?: NetDef;
  briefing: string[];
  objectives: { id: string; text: string; done: Needs & { any?: string[] } }[];
  loose: { id: string; text: string; needs: string[] }[];
  exhibits: { id: string; title: string; needs: string[]; note: string; rows: string[][]; gives: string[] }[];
  hints: Hint[];
  groups: { id: string; title: string }[];
  others: { name: string; role: string; who: string; needs?: string[] }[];
  theoryGroups: Record<TheoryDef['kind'], string>;
  evidence: EvidenceDef[];
  theories: TheoryDef[];
  characters: CharacterDef[];
  volumes: Record<string, FileDef[]>;
  parts: PartDef[];
  firmwareLog: { seq: number; time: string; text: string }[];
  report: ReportSection[];
  challenges: Challenge[];
  epilogue: { letter: string[]; altered: string };
}

export interface PartDef {
  id: string;
  name: string;
  look: string;
  test?: { label: string; result: string; powered: 'off' | 'on' | 'any'; gives: string[] };
  gives?: string[];
  outside?: boolean;
}

export interface Tie { from: string; to: string; rel: Relation; verdict: 'holds' | 'fits' }

export interface ReportDraft { choices: Record<string, string[]>; cites: Record<string, string[]> }
export interface SectionResult { id: string; verdict: 'proven' | 'returned' | 'blank' }

export interface GameState {
  v: 1;
  caseId: string;
  difficulty: Difficulty;
  phase: 'briefing' | 'active' | 'defence' | 'closed';
  minutes: number;
  obs: string[];
  evidence: string[];
  asked: string[];
  transcript: Record<string, { who: 'you' | 'them'; text: string }[]>;
  pins: string[];
  ties: Tie[];
  notes: string[];
  hintsUsed: string[];
  custody: { minutes: number; text: string }[];
  machine: MachineState;
  linux: { cwd: string; mounts: Record<string, { source: string; volume: string; ro: boolean }>; loop: false | 'ro' | 'rw'; /** Attached without its partitions. */ flat?: boolean; lines: Line[]; history: string[] };
  winre: { cwd: string; letters: Record<string, string>; diskpart: null | { disk: boolean; volume: string | null }; lines: Line[]; history: string[]; pending: null | 'rebuildbcd' };
  /** Only in cases with an office network. */
  net: NetState | null;
  report: ReportDraft;
  returned: number;
  misties: number;
  stumbles: number;
  lastResult: SectionResult[] | null;
  /** Challenges answered well, and the poor answers already tried. */
  defended: Record<string, string>;
  tried: string[];
}

export interface Line { kind: 'in' | 'out' | 'err' | 'note'; text: string }

export type Action =
  | { type: 'accept' }
  | { type: 'ask'; who: string; topic: string }
  | { type: 'present'; who: string; evidence: string }
  | { type: 'exhibit'; id: string }
  | { type: 'inspect'; part: string }
  | { type: 'test'; part: string }
  | { type: 'bench'; do: 'plug' | 'unplug' | 'strap' | 'open' | 'close' | 'powerOff' | 'usb' }
  | { type: 'power'; key: 'none' | 'setup' }
  | { type: 'move'; drive: 'original' | 'clone'; to: 'bay' | 'dock' | 'shelf'; blocker?: boolean }
  | { type: 'firmware'; page: string }
  | { type: 'firmwareSet'; set: Partial<MachineState['fw']> }
  | { type: 'firmwareExit'; save: boolean }
  | { type: 'linux'; line: string }
  | { type: 'winre'; line: string }
  | { type: 'net'; pc: string; line: string }
  | { type: 'browse'; pc: string }
  | { type: 'pc'; id: string }
  | { type: 'look'; device: string; more?: boolean }
  | { type: 'unplugBox' }
  | { type: 'clear'; shell: 'linux' | 'winre' | 'net' }
  | { type: 'readFile'; volume: string; path: string }
  | { type: 'pin'; theory: string }
  | { type: 'unpin'; theory: string }
  | { type: 'tie'; from: string; to: string; rel: Relation }
  | { type: 'untie'; from: string; to: string }
  | { type: 'note'; text: string }
  | { type: 'dropNote'; index: number }
  | { type: 'hint'; id: string }
  | { type: 'draft'; section: string; choices?: string[]; cites?: string[] }
  | { type: 'submit' }
  | { type: 'defend'; challenge: string; option: string };

export interface Outcome {
  state: GameState;
  /** Evidence entered in the notebook by this action. */
  found: string[];
  /** Something to say to the player: a mentor's remark, a refusal, a result. */
  message?: { tone: 'good' | 'bad' | 'plain'; text: string };
}
