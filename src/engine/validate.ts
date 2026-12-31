/** Checks a case pack before it is offered to a player. Returns a list of problems; empty means sound. */
import { MAX_CITES } from './engine';
import type { CaseDef, Groups } from './types';

/** Observations the simulators themselves can produce. */
export const SIM_OBS = [
  'case.opened', 'boot.nodevice', 'boot.bcderror', 'boot.restored', 'winre.started', 'drive.docked', 'drive.detected', 'drive.gpt',
  'fw.main', 'fw.storage', 'fw.boot', 'fw.security', 'fw.log', 'smart.health', 'smart.cycles', 'image.made', 'image.verified',
  'clone.written', 'bcd.rebuilt', 'esp.listed', 'esp.deleted', 'ntfs.readable', 'mounted.esp', 'mounted.windows', 'mounted.recovery',
  'net.unplugged', 'net.out', 'net.lookup.good', 'net.lookup.bad', 'net.trace.box', 'net.trace.router', 'net.arp', 'net.page.good', 'net.page.warning', 'net.page.dead', 'net.page.fixed',
];

export function validateCase(c: CaseDef): string[] {
  const bad: string[] = [];
  const ev = new Set(c.evidence.map((e) => e.id));
  const th = new Set(c.theories.map((t) => t.id));
  const dup = (name: string, ids: string[]) => ids.filter((x, i) => ids.indexOf(x) !== i).forEach((x) => bad.push(`${name}: duplicate id ${x}`));
  dup('evidence', [...ev, ...c.evidence.map((e) => e.id)].slice(ev.size));
  dup('theory', c.theories.map((t) => t.id));
  const needEv = (where: string, ids: string[] = []) => ids.filter((x) => !ev.has(x)).forEach((x) => bad.push(`${where}: unknown evidence ${x}`));
  const needTh = (where: string, ids: string[] = []) => ids.filter((x) => !th.has(x)).forEach((x) => bad.push(`${where}: unknown theory ${x}`));
  const flat = (g?: Groups) => (g ?? []).flat();

  // Every observation that anything waits for has to come from somewhere.
  const made = new Set([
    ...SIM_OBS,
    ...c.characters.flatMap((p) => [...p.topics.flatMap((t) => t.gives ?? []), ...Object.values(p.present).flatMap((r) => r.gives ?? [])]),
    ...Object.values(c.volumes).flat().flatMap((f) => f.gives ?? []),
    ...c.exhibits.flatMap((x) => x.gives),
    ...c.parts.flatMap((p) => [...(p.gives ?? []), ...(p.test?.gives ?? [])]),
    ...(c.net?.pcs ?? []).flatMap((p) => ['config', 'released', 'renewed', 'stranded'].map((x) => `net.${p.id}.${x}`)),
    ...(c.net?.devices ?? []).flatMap((d) => [`look.${d.id}`, ...(d.gives ?? []), ...(d.more?.gives ?? [])]),
  ]);
  const needObs = (where: string, ids: string[] = []) => ids.filter((x) => !made.has(x)).forEach((x) => bad.push(`${where}: nothing produces ${x}`));

  for (const e of c.evidence) {
    if (!e.when.length) bad.push(`evidence ${e.id}: no source`);
    needObs(`evidence ${e.id}`, e.when);
    needEv(`evidence ${e.id}`, [...flat(e.supports), ...(e.contradicts ?? []), ...(e.fits ?? []), ...Object.keys(e.replies ?? {})]);
    if (e.kind !== 'claim' && (e.supports || e.contradicts)) bad.push(`evidence ${e.id}: only claims can be tested`);
  }
  for (const t of c.theories) {
    needEv(`theory ${t.id}`, [...t.offer, ...flat(t.supports), ...(t.contradicts ?? []), ...(t.fits ?? []), ...Object.keys(t.replies ?? {}), ...(t.coincidence ?? [])]);
    needTh(`theory ${t.id}`, t.needsTheories);
    if (t.truth && !t.supports?.length) bad.push(`theory ${t.id}: true but cannot be supported`);
    if (!t.truth && !t.contradicts?.length) bad.push(`theory ${t.id}: false but cannot be ruled out`);
    if (t.atLeast && (t.supports?.[0].length ?? 0) < t.atLeast) bad.push(`theory ${t.id}: needs more support than exists`);
    if (t.needsTheories?.length && !t.needsText) bad.push(`theory ${t.id}: depends on another theory without saying so`);
  }
  for (const p of c.characters) {
    needEv(`character ${p.id}`, Object.keys(p.present));
    if (!p.shrug.length) bad.push(`character ${p.id}: no default answer`);
    for (const n of [...p.topics, ...Object.values(p.present)]) {
      needEv(`character ${p.id}`, n.needs?.evidence); needTh(`character ${p.id}`, n.needs?.theories); needObs(`character ${p.id}`, n.needs?.obs);
    }
  }
  needObs('network', [...(c.net?.record ?? []), ...(c.net?.devices ?? []).flatMap((d) => d.needs ?? [])]);
  needObs('repair', [c.provedBy]);
  for (const x of c.exhibits) needObs(`exhibit ${x.id}`, x.needs);
  for (const x of c.loose) needObs(`thread ${x.id}`, x.needs);
  for (const o of c.objectives) { needEv(`objective ${o.id}`, o.done.evidence); needTh(`objective ${o.id}`, [...(o.done.theories ?? []), ...(o.done.any ?? [])]); }
  // 'never' marks a hint that stays until the report is accepted.
  for (const h of c.hints) for (const x of [...h.unless, ...(h.needs ?? [])]) if (x !== 'never' && !made.has(x) && !ev.has(x) && !th.has(x)) bad.push(`hint ${h.id}: nothing produces ${x}`);
  for (const s of c.report) {
    const ids = s.options.map((o) => o.id);
    [...s.answer, ...(s.allowed ?? [])].filter((x) => !ids.includes(x)).forEach((x) => bad.push(`report ${s.id}: unknown option ${x}`));
    needEv(`report ${s.id}`, [...flat(s.cite), ...flat(s.citeHard)]);
    if (!s.cite.length) bad.push(`report ${s.id}: can be passed by guessing`);
    if (!s.multi && s.answer.length !== 1) bad.push(`report ${s.id}: one answer expected`);
    if (s.cite.length + (s.citeHard?.length ?? 0) > MAX_CITES) bad.push(`report ${s.id}: needs more citations than are allowed`);
  }
  for (const x of c.challenges) if (!x.options.some((o) => o.id === x.answer)) bad.push(`challenge ${x.id}: no answer`);
  return bad;
}
