/**
 * The case engine. It knows the rules of an investigation and nothing about any one case.
 * apply() is pure: the same state and action always give the same outcome.
 */
import { runLinux, type ShellResult } from '../sim/linux';
import { bootTarget, newMachine, setFirmware, type DriveId } from '../sim/machine';
import { find, volume } from '../sim/fs';
import { newNet, page, runNet } from '../sim/net';
import { runWinre } from '../sim/winre';
import type {
  Action, CaseDef, Difficulty, EvidenceDef, GameState, Groups, Hint, Needs, Outcome, Relation,
  ReportSection, SectionResult, TheoryDef, Tie,
} from './types';

export const MAX_CITES = 5;
export const hard = (d: Difficulty) => d === 'consulting' || d === 'master';

export function newGame(c: CaseDef, difficulty: Difficulty): GameState {
  return {
    v: 1, caseId: c.id, difficulty, phase: 'briefing', minutes: c.startMinutes,
    obs: [], evidence: [], asked: [], transcript: {}, pins: [], ties: [], notes: [], hintsUsed: [],
    custody: [{ minutes: c.startMinutes, text: c.received }],
    machine: newMachine(),
    linux: { cwd: '/cases/001', mounts: {}, loop: false, lines: [], history: [] },
    winre: { cwd: 'X:\\Sources', letters: {}, diskpart: null, lines: [], history: [], pending: null },
    net: c.net ? newNet(c.net) : null,
    report: { choices: {}, cites: {} }, returned: 0, misties: 0, stumbles: 0, lastResult: null, defended: {}, tried: [],
  };
}

/* ---------- questions about the state ---------- */

const evidenceDef = (c: CaseDef, id: string) => c.evidence.find((e) => e.id === id);
const theoryDef = (c: CaseDef, id: string) => c.theories.find((t) => t.id === id);

const groupsMet = (groups: Groups, have: string[], atLeast = 1) =>
  groups.every((g, i) => g.filter((x) => have.includes(x)).length >= (i === 0 ? atLeast : 1));

const holding = (s: GameState, to: string, rel: Relation) =>
  s.ties.filter((t) => t.to === to && t.rel === rel && t.verdict === 'holds').map((t) => t.from);

export type TheoryStatus = 'open' | 'established' | 'ruledout';
export function theoryStatus(c: CaseDef, s: GameState, id: string): TheoryStatus {
  const t = theoryDef(c, id)!;
  const grounded = (t.needsTheories ?? []).every((n) => theoryStatus(c, s, n) === 'established');
  if (!t.truth) return grounded && holding(s, id, 'contradicts').length ? 'ruledout' : 'open';
  if (!t.supports || !groupsMet(t.supports, holding(s, id, 'supports'), t.atLeast)) return 'open';
  return grounded ? 'established' : 'open';
}

export type ClaimStatus = 'unverified' | 'corroborated' | 'contradicted';
export function claimStatus(c: CaseDef, s: GameState, id: string): ClaimStatus {
  const e = evidenceDef(c, id)!;
  if (holding(s, id, 'contradicts').length) return 'contradicted';
  return e.supports && groupsMet(e.supports, holding(s, id, 'supports')) ? 'corroborated' : 'unverified';
}

/** Real events shown to have no bearing, because the theory built on them was ruled out. */
export const coincidences = (c: CaseDef, s: GameState) =>
  c.theories.filter((t) => t.coincidence && theoryStatus(c, s, t.id) === 'ruledout').flatMap((t) => t.coincidence!);

/** A technical fault becomes a root cause only after a repair has proved it. */
export const isRootCause = (c: CaseDef, s: GameState, t: TheoryDef) =>
  t.kind === 'fault' && t.truth && theoryStatus(c, s, t.id) === 'established' && s.obs.includes(c.provedBy);

export function met(c: CaseDef, s: GameState, n?: Needs): boolean {
  if (!n) return true;
  return (n.evidence ?? []).every((e) => s.evidence.includes(e))
    && (n.obs ?? []).every((o) => s.obs.includes(o))
    && (n.theories ?? []).every((t) => theoryStatus(c, s, t) === 'established');
}

export const offered = (c: CaseDef, s: GameState) =>
  c.theories.filter((t) => s.difficulty === 'master' || s.pins.includes(t.id) || t.offer.some((e) => s.evidence.includes(e)));

export const objectiveDone = (c: CaseDef, s: GameState, o: CaseDef['objectives'][number]) =>
  met(c, s, o.done) && (!o.done.any || o.done.any.some((t) => theoryStatus(c, s, t) !== 'open'));

export function nextHint(c: CaseDef, s: GameState): Hint | undefined {
  const has = (x: string) => s.obs.includes(x) || s.evidence.includes(x) || s.pins.includes(x)
    || (theoryDef(c, x) !== undefined && theoryStatus(c, s, x) !== 'open');
  return c.hints.find((h) => !h.unless.every(has) && (h.needs ?? []).every(has));
}

export function assess(c: CaseDef, s: GameState): SectionResult[] {
  return c.report.map((sec) => ({ id: sec.id, verdict: assessSection(s, sec) }));
}
export function assessSection(s: GameState, sec: ReportSection): SectionResult['verdict'] {
  const chosen = s.report.choices[sec.id] ?? [];
  if (!chosen.length) return 'blank';
  const right = sec.answer.every((a) => chosen.includes(a))
    && chosen.every((x) => sec.answer.includes(x) || (sec.allowed ?? []).includes(x));
  const cites = (s.report.cites[sec.id] ?? []).filter((e) => s.evidence.includes(e));
  const need = [...sec.cite, ...(hard(s.difficulty) ? (sec.citeHard ?? []) : [])];
  return right && cites.length <= MAX_CITES && groupsMet(need, cites) ? 'proven' : 'returned';
}

export const challenges = (c: CaseDef, s: GameState) =>
  c.challenges.filter((x) => !x.when || x.when === (s.machine.original.altered ? 'altered' : 'intact'));

/* ---------- actions ---------- */

const GENERIC = {
  supports: '“I can see both cards,” Pell says. “I cannot see what the first tells me about the second. Say it aloud as one sentence. If the sentence needs a guess in the middle, the thread will not hold.”',
  contradicts: '“Could both of these be true at once?” Pell asks. “If they could, one does not rule out the other.”',
};

export function apply(c: CaseDef, prev: GameState, a: Action): Outcome {
  const s = structuredClone(prev);
  const before = s.evidence.length;
  const out: Outcome = { state: s, found: [] };
  const say = (text: string, tone: 'good' | 'bad' | 'plain' = 'plain') => { out.message = { text, tone }; };
  const see = (...o: string[]) => { for (const x of o) if (!s.obs.includes(x)) s.obs.push(x); };
  const spend = (m: number) => { s.minutes += m; };
  const record = (text: string) => { s.custody.push({ minutes: s.minutes, text }); };
  const m = s.machine;

  const shell = (sh: Pick<GameState['linux'], 'lines' | 'history'>, line: string, prompt: string, r: ShellResult) => {
    if (r.clear) sh.lines = [];
    else sh.lines.push({ kind: 'in', text: `${prompt} ${line}` }, ...r.lines);
    if (r.remark) { sh.lines.push({ kind: 'note', text: r.remark }); }
    if (line.trim()) sh.history.push(line);
    sh.lines = sh.lines.slice(-400);
    sh.history = sh.history.slice(-100);
    spend(r.minutes ?? 0);
    if (r.custody) record(r.custody);
    see(...r.obs);
  };

  switch (a.type) {
    case 'accept': s.phase = 'active'; break;

    case 'ask': {
      const ch = c.characters.find((x) => x.id === a.who);
      const t = ch?.topics.find((x) => x.id === a.topic);
      if (!ch || !t || !met(c, s, t.needs)) break;
      const key = `${ch.id}.${t.id}`;
      if (!s.asked.includes(key)) { s.asked.push(key); spend(3); }
      (s.transcript[ch.id] ??= []).push({ who: 'you', text: t.ask }, { who: 'them', text: t.say });
      see(...(t.gives ?? []));
      break;
    }
    case 'present': {
      const ch = c.characters.find((x) => x.id === a.who);
      const e = evidenceDef(c, a.evidence);
      if (!ch || !e || !s.evidence.includes(e.id)) break;
      const r = ch.present[e.id];
      const ready = r && met(c, s, r.needs);
      const n = (s.transcript[ch.id] ?? []).filter((x) => x.who === 'you').length;
      const text = ready ? r.say : (r?.before ?? ch.shrug[n % ch.shrug.length]);
      (s.transcript[ch.id] ??= []).push({ who: 'you', text: `You put it to them: ${e.title}.` }, { who: 'them', text });
      spend(2);
      if (ready) see(...(r.gives ?? []));
      break;
    }
    case 'exhibit': {
      const x = c.exhibits.find((e) => e.id === a.id);
      if (x && x.needs.every((n) => s.obs.includes(n))) { see(...x.gives); spend(2); }
      break;
    }

    case 'inspect': case 'test': {
      const p = c.parts.find((x) => x.id === a.part);
      if (!p) break;
      if (!p.outside && !m.open) { say('The side panel is still on.'); break; }
      if (a.type === 'inspect') { see(...(p.gives ?? []), `part.${p.id}`); spend(1); break; }
      if (!p.test) break;
      if (!p.outside && !m.strap) { say('“Wrist strap,” Pell says. “You cannot feel the discharge that kills a chip.”', 'bad'); break; }
      if (p.test.powered === 'on' && !m.plugged) { say('This test needs mains power at the supply. Connect the power lead first.'); break; }
      if (p.test.powered === 'off' && m.plugged) { say('Disconnect the power lead before you touch this.', 'bad'); break; }
      see(...p.test.gives, `tested.${p.id}`); spend(3);
      break;
    }

    case 'bench': {
      switch (a.do) {
        case 'plug': m.plugged = true; break;
        case 'unplug': m.plugged = false; m.screen = 'off'; m.edit = null; break;
        case 'strap': m.strap = !m.strap; break;
        case 'open':
          if (m.plugged) { say('“Power lead first,” Pell says. “A machine that is off can still be live.”', 'bad'); break; }
          m.open = true; if (!s.obs.includes('case.opened')) record('Side panel removed at the bench. Seal and dust photographed first.');
          see('case.opened'); spend(2);
          break;
        case 'close': m.open = false; break;
        case 'powerOff': m.screen = 'off'; m.edit = null; break;
        case 'usb': m.usb = !m.usb; if (!m.usb && m.screen === 'winre') m.screen = 'off'; break;
      }
      break;
    }

    case 'power': {
      if (!m.plugged) { say('Nothing happens. The power lead is not connected.'); break; }
      spend(2);
      m.edit = null;
      if (m.bay === 'original') m.original.powerOns++;
      if (a.key === 'setup') {
        m.screen = 'setup'; m.edit = { ...m.fw };
        m.log.push({ minutes: s.minutes, text: 'Setup entered' });
        break;
      }
      const t = bootTarget(m);
      m.screen = t.screen;
      m.log.push({ minutes: s.minutes, text: t.log });
      if (t.screen === 'nodevice' && m.bay === 'original') see('boot.nodevice');
      if (t.screen === 'bcderror') see('boot.bcderror');
      if (t.screen === 'winre') {
        m.winreMode = m.fw.mode;
        s.winre = { cwd: 'X:\\Sources', letters: { ...(m.bay && (m.bay === 'original' || m.clone.written) ? { C: 'windows' } : {}), D: 'usb' }, diskpart: null, lines: [], history: s.winre.history, pending: null };
        see('winre.started');
      }
      if (t.screen === 'windows') {
        see('boot.restored');
        if (m.bay === 'original' && !m.original.altered) m.original.altered = true;
        if (m.bay === 'original') record('Windows was started from the original drive, which writes to it.');
      }
      break;
    }
    case 'move': {
      const where = m.bay === a.drive ? 'bay' : m.dock.some((d) => d.drive === a.drive) ? 'dock' : 'shelf';
      if (where === a.to) break;
      if (where === 'bay' || a.to === 'bay') {
        if (m.plugged) { say('Disconnect the power lead before you change a drive.', 'bad'); break; }
        if (!m.open) { say('The side panel is still on.'); break; }
        if (!m.strap) { say('“Wrist strap,” Pell says, without looking up.', 'bad'); break; }
        if (a.to === 'bay' && m.bay) { say('The bay already holds a drive. Take that one out first.'); break; }
      }
      if (where === 'dock') {
        const src = a.drive === 'original' ? '/dev/sdb' : '/dev/sdc';
        if (s.linux.cwd.startsWith('/mnt')) s.linux.cwd = '/cases/001';
        for (const [dir, x] of Object.entries(s.linux.mounts)) if (x.source.startsWith(src)) delete s.linux.mounts[dir];
        m.dock = m.dock.filter((d) => d.drive !== a.drive);
      }
      if (where === 'bay') m.bay = null;
      if (a.drive === 'original' && where === 'bay') record('Original drive removed from the workstation.');
      if (a.to === 'bay') m.bay = a.drive;
      if (a.to === 'dock') {
        m.dock.push({ drive: a.drive, blocker: !!a.blocker });
        if (a.drive === 'original') {
          m.original.powerOns++;
          m.hashes.device = false;
          see('drive.docked');
          if (!a.blocker) {
            m.original.altered = true;
            record('Original drive connected with no write blocker. The bench mounted it and changed file system records.');
            say('The bench does what desktops do: it mounts the new drive and writes to it. “That was the original,” Pell says. “It is no longer exactly what we were given. Write down what you did and when.”', 'bad');
          } else record('Original drive connected through the write blocker.');
        }
      }
      if (a.drive === 'original' && a.to === 'bay') record('Original drive returned to the workstation.');
      spend(3);
      break;
    }

    case 'firmware': {
      if (m.screen !== 'setup') break;
      if (a.page === 'storage') { if (m.bay === 'original') see('fw.storage'); } else see(`fw.${a.page}`);
      break;
    }
    case 'firmwareSet': if (m.edit) m.edit = setFirmware(m.edit, a.set); break;
    case 'firmwareExit': {
      if (!m.edit) break;
      if (a.save && JSON.stringify(m.edit) !== JSON.stringify(m.fw)) {
        const [o, n] = [m.fw, m.edit];
        const log = (text: string) => m.log.push({ minutes: s.minutes, text });
        if (o.mode !== n.mode) log(`Boot mode changed: ${o.mode === 'uefi' ? 'UEFI' : 'Legacy'} -> ${n.mode === 'uefi' ? 'UEFI' : 'Legacy'}`);
        if (o.secureBoot !== n.secureBoot) log(`Secure Boot changed: ${o.secureBoot ? 'Enabled' : 'Disabled'} -> ${n.secureBoot ? 'Enabled' : 'Disabled'}`);
        if (o.adminPassword !== n.adminPassword) log(`Administrator password ${n.adminPassword ? 'set' : 'cleared'}`);
        record('Firmware settings changed at the bench. The settings as found are in the notebook.');
        m.fw = n;
      }
      m.edit = null; m.screen = 'off'; spend(1);
      break;
    }

    case 'linux': {
      const prompt = `${s.linux.cwd === '/cases/001' ? '~' : s.linux.cwd}$`;
      shell(s.linux, a.line, prompt, runLinux(c, s, a.line));
      break;
    }
    case 'winre': {
      if (m.screen !== 'winre') break;
      const w = s.winre;
      const prompt = w.diskpart ? 'DISKPART>' : w.pending ? '' : `${w.cwd}>`;
      shell(s.winre, a.line, prompt, runWinre(c, s, a.line));
      break;
    }
    case 'clear': (a.shell === 'net' ? s.net!.pcs[s.net!.pc] : s[a.shell]).lines = []; break;

    case 'pc': if (s.net?.pcs[a.id]) s.net.pc = a.id; break;
    case 'net': if (s.net?.pcs[a.pc]) shell(s.net.pcs[a.pc], a.line, 'C:\\>', runNet(c, s, a.pc, a.line)); break;
    case 'browse': {
      if (!s.net?.pcs[a.pc]) break;
      const p = page(c, s, a.pc), first = a.pc === c.net!.pcs[0].id;
      see(`net.page.${p === 'good' ? (first ? 'fixed' : 'good') : p}`); spend(1);
      break;
    }
    case 'look': {
      const d = c.net?.devices.find((x) => x.id === a.device);
      if (!d || !(d.needs ?? []).every((o) => s.obs.includes(o))) break;
      see(`look.${d.id}`, ...(d.gives ?? []), ...(a.more ? d.more?.gives ?? [] : [])); spend(1);
      break;
    }
    case 'unplugBox': {
      if (!s.net?.box || !s.obs.includes('look.box')) break;
      if (!c.net!.record.every((o) => s.obs.includes(o))) { say(c.net!.recordText, 'bad'); break; }
      s.net.box = false; see('net.unplugged'); spend(2); record('The unknown box was photographed where it lay, then unplugged and sealed in a bag.');
      break;
    }
    case 'readFile': {
      const mount = Object.values(s.linux.mounts).find((x) => x.volume === a.volume);
      const f = mount && find(volume(c, a.volume, false), a.path);
      if (f) { see(...(f.gives ?? []), 'ntfs.readable'); spend(1); }
      break;
    }

    case 'pin': if (!s.pins.includes(a.theory) && theoryDef(c, a.theory)) s.pins.push(a.theory); break;
    case 'unpin': s.pins = s.pins.filter((p) => p !== a.theory); s.ties = s.ties.filter((t) => t.to !== a.theory); break;
    case 'untie': s.ties = s.ties.filter((t) => !(t.from === a.from && t.to === a.to)); break;
    case 'tie': tie(c, s, a, say); break;

    case 'note': if (a.text.trim()) s.notes.push(a.text.trim()); break;
    case 'dropNote': s.notes.splice(a.index, 1); break;
    case 'hint': if (!s.hintsUsed.includes(a.id)) s.hintsUsed.push(a.id); break;

    case 'draft':
      if (a.choices) s.report.choices[a.section] = a.choices;
      if (a.cites) s.report.cites[a.section] = a.cites.filter((e) => s.evidence.includes(e)).slice(0, MAX_CITES);
      break;
    case 'submit': {
      if (s.phase !== 'active') break;
      const r = assess(c, s);
      if (r.some((x) => x.verdict === 'blank')) { say('The report still has a blank section.'); break; }
      s.lastResult = r;
      spend(10);
      if (r.every((x) => x.verdict === 'proven')) { s.phase = 'defence'; say('Pell reads it twice and initials the last page. “Now see whether it survives a lawyer.”', 'good'); }
      else { s.returned++; say(s.difficulty === 'master' ? '“Somewhere in here a conclusion outruns its evidence,” Pell says, and hands it back.' : 'Pell hands the report back with pencil in the margin.', 'bad'); }
      break;
    }
    case 'defend': {
      const ch = challenges(c, s).find((x) => x.id === a.challenge);
      const o = ch?.options.find((x) => x.id === a.option);
      if (s.phase !== 'defence' || !ch || !o || s.defended[ch.id]) break;
      if (o.id === ch.answer) s.defended[ch.id] = o.id;
      else if (!s.tried.includes(`${ch.id}.${o.id}`)) { s.tried.push(`${ch.id}.${o.id}`); s.stumbles++; }
      say(o.reply, o.id === ch.answer ? 'good' : 'bad');
      if (challenges(c, s).every((x) => s.defended[x.id])) s.phase = 'closed';
      break;
    }
  }

  // Anything the player has now seen enough of goes into the notebook.
  for (const e of c.evidence) if (!s.evidence.includes(e.id) && e.when.every((o) => s.obs.includes(o))) s.evidence.push(e.id);
  out.found = s.evidence.slice(before);
  return out;
}

function tie(c: CaseDef, s: GameState, a: { from: string; to: string; rel: Relation }, say: (t: string, tone?: 'good' | 'bad' | 'plain') => void) {
  const e = evidenceDef(c, a.from);
  const target: TheoryDef | EvidenceDef | undefined = theoryDef(c, a.to) ?? evidenceDef(c, a.to);
  if (!e || !target || !s.evidence.includes(e.id) || a.from === a.to) return;
  const isTheory = 'truth' in target;
  if (!isTheory && (target.kind !== 'claim' || !s.evidence.includes(target.id))) { say('Threads run from evidence to a theory or to something a witness said.'); return; }
  if (isTheory && !s.pins.includes(target.id)) s.pins.push(target.id);
  s.ties = s.ties.filter((t) => !(t.from === a.from && t.to === a.to));

  const inSupports = (target.supports ?? []).flat().includes(e.id);
  const inContra = (target.contradicts ?? []).includes(e.id);
  const fits = (target.fits ?? []).includes(e.id);
  const reply = target.replies?.[e.id];
  const add = (verdict: Tie['verdict']) => s.ties.push({ ...a, verdict });

  if ((a.rel === 'supports' && inSupports) || (a.rel === 'contradicts' && inContra)) {
    add('holds');
    const st = isTheory ? theoryStatus(c, s, target.id) : claimStatus(c, s, target.id);
    if (st === 'open' || st === 'unverified') {
      const ready = isTheory && (target.truth ? groupsMet(target.supports ?? [], holding(s, target.id, 'supports'), target.atLeast) : a.rel === 'contradicts');
      say(ready && target.needsText ? target.needsText : 'The thread holds. It is not yet enough by itself.', 'good');
    } else if (isTheory) say(target.settledText, 'good');
    else say((st === 'contradicted' ? target.settled?.contradicted : target.settled?.supported) ?? 'That settles it.', 'good');
    return;
  }
  if (a.rel === 'supports' && fits) {
    add('fits');
    say(reply ?? 'It fits. It would also fit other explanations, so it is circumstantial.', 'plain');
    return;
  }
  s.misties++;
  s.minutes += 2;
  say(hard(s.difficulty) ? 'The thread does not hold.' : (reply ?? GENERIC[a.rel]), 'bad');
}

/* ---------- saves ---------- */

export const toSave = (s: GameState) => JSON.stringify(s);
export function fromSave(c: CaseDef, text: string): GameState | null {
  try {
    const s = JSON.parse(text);
    if (s && !('net' in s)) s.net = null; // saved before there were networks
    if (s?.v !== 1 || s.caseId !== c.id || !Array.isArray(s.obs) || !Array.isArray(s.evidence) || !s.machine?.fw || !s.linux || !s.winre || !s.report) return null;
    const fresh = newGame(c, s.difficulty);
    if (Object.keys(fresh).some((k) => !(k in s))) return null;
    return s as GameState;
  } catch { return null; }
}
export type { DriveId };
