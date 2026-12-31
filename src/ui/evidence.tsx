import type { CaseDef, EvidenceDef, GameState, TheoryDef } from '../engine/types';

/** A quotation needs its speaker beside it. */
export const nameOf = (e: EvidenceDef) => (e.title.startsWith('“') && e.kind === 'claim' ? `${e.source.split(' ').at(-1)}: ${e.title}` : e.title);

/** Evidence in the notebook, sorted into the case's groups. Empty groups are left out. */
export const grouped = (c: CaseDef, s: GameState, without: string[] = []) =>
  c.groups.map((g) => ({ ...g, items: c.evidence.filter((e) => e.group === g.id && s.evidence.includes(e.id) && !without.includes(e.id)) })).filter((g) => g.items.length);
export const theoriesByKind = (c: CaseDef, list: TheoryDef[]) =>
  (Object.keys(c.theoryGroups) as TheoryDef['kind'][]).map((k) => ({ id: k, title: c.theoryGroups[k], items: list.filter((t) => t.kind === k) })).filter((g) => g.items.length);

export const EvidenceOptions = ({ c, s, without }: { c: CaseDef; s: GameState; without?: string[] }) => (
  <>{grouped(c, s, without).map((g) => <optgroup key={g.id} label={g.title}>{g.items.map((e) => <option key={e.id} value={e.id}>{nameOf(e)}</option>)}</optgroup>)}</>);
