import { useCallback, useEffect, useRef, useState } from 'react';
import { bookOf, books, opened, readReading, type Reading } from '../books';
import { caseOf, cases } from '../cases';
import { apply, fromSave, hard, newGame, theoryStatus, toSave } from '../engine/engine';
import type { Action, Difficulty, GameState, Outcome } from '../engine/types';
import { creditCase, openProfile, prove, type Profile } from '../curriculum/curriculum';
import { labDone } from '../curriculum/exam';
import { firstJob, newPlace, remember, settle, slip } from '../curriculum/practice';
import { keepRank, rankOf } from '../curriculum/ranks';
import { newGuide, readGuide, type GuideState } from '../guide';
import { clockAt } from '../sim/time';
import { Bench } from './Bench';
import { Board } from './Board';
import { Casebook } from './Casebook';
import { Game, TOOLS, toolsOf, type Ctx, type Places, type Tool } from './ctx';
import { Desk } from './Desk';
import { findDiscord, playing } from './discord';
import { Engine, type Play } from './Engine';
import { lighthouse } from './AirBench';
import { switchboard } from './NetBench';
import { clockmaker } from './PcBench';
import { Files } from './Files';
import { Guide } from './Guide';
import { CaseNotes } from './Notes';
import { Library } from './Library';
import { NetworkMap, Office } from './Office';
import { CaseFile, Notebook, Report } from './Papers';
import { People } from './People';
import { BenchTerminal } from './Shell';
import { Title } from './Title';
import { Badge, toNext } from './SkillTree';
import { SoundControls } from './SoundControls';
import { cue, readLevels, setLevels as mix, sfx, wake, type Levels } from './sound';

const KEY = 'digital-detective';
const read = (k: string) => { try { return localStorage.getItem(`${KEY}:${k}`); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(`${KEY}:${k}`, v); return true; } catch { return false; } };

export interface Saved { game: GameState; places: Places; guide: GuideState }
/** Keeps the open tool's tab in sight where the bar scrolls sideways. */
const showTab = (el: HTMLButtonElement | null) => { const nav = el?.parentElement; if (el && nav) nav.scrollLeft = el.offsetLeft - nav.offsetLeft - (nav.clientWidth - el.offsetWidth) / 2; };

export function openSave(text: string | null): Saved | null {
  try {
    const o = JSON.parse(text ?? '');
    const c = caseOf(o.game?.caseId);
    const game = c && fromSave(c, JSON.stringify(o.game));
    return game ? { game, places: o.places && typeof o.places === 'object' ? o.places : {}, guide: readGuide(o.guide, game) } : null;
  } catch { return null; }
}
const toolFromHash = (): Tool => { const h = location.hash.slice(1); return TOOLS.some((t) => t.id === h) ? (h as Tool) : 'desk'; };

/** Everything the game has kept in this browser, as one code. The Discord switch stays behind, so that it is never on by surprise. */
const KEPT = /^(save(:[\w-]+)?|book:[\w-]+|last|profile|sound)$/;
const kept = () => Object.keys(localStorage).filter((k) => k.startsWith(`${KEY}:`) && KEPT.test(k.slice(KEY.length + 1)));
const everything = () => { try { return btoa(Array.from(new TextEncoder().encode(JSON.stringify({ all: Object.fromEntries(kept().map((k) => [k.slice(KEY.length + 1), localStorage.getItem(k)])) })), (b) => String.fromCharCode(b)).join('')); } catch { return ''; } };
/** Puts such a code in place of what is here. Answers null if the text is not one. */
function replaceAll(text: string, sure: boolean): 'ask' | 'done' | null {
  try {
    const all = Object.entries(JSON.parse(text).all as Record<string, unknown>);
    if (!all.length || !all.every(([k, v]) => KEPT.test(k) && typeof v === 'string' && (k === 'last' || JSON.parse(v)))) return null;
    if (!sure && kept().some((k) => /:(save|book)/.test(k))) return 'ask';
    kept().forEach((k) => localStorage.removeItem(k)); all.forEach(([k, v]) => localStorage.setItem(`${KEY}:${k}`, v as string));
    return 'done';
  } catch { return null; }
}

/** Cases around a machine that reacts. The other books are read page by page. */
const LONG: Record<string, Play> = { [lighthouse.id]: lighthouse, [clockmaker.id]: clockmaker, [switchboard.id]: switchboard };
export function App() {
  const [saves, setSaves] = useState<Record<string, Saved>>(() => {
    // The first case used to have the only save, under a shorter name.
    const all = cases.map((x, i) => openSave(read(`save:${x.id}`) ?? (i ? null : read('save')))).filter((x) => x !== null);
    return Object.fromEntries(all.map((x) => [x.game.caseId, x]));
  });
  const [picked, setPicked] = useState<string>(() => read('last') ?? '');
  const [readings, setReadings] = useState<Record<string, Reading>>(() => Object.fromEntries(books.map((b) => [b.id, readReading(b.id, read(`book:${b.id}`))]).filter(([, r]) => r)));
  const [reading, setReading] = useState<string | null>(null);
  const [study, setStudy] = useState<string | null>(null);
  const [s, setS] = useState<GameState | null>(null);
  const live = useRef<GameState | null>(null);
  const [places, setPlaces] = useState<Places>({});
  const [guide, setGuide] = useState<GuideState>({ on: false, seen: [] });
  const [notesOpen, setNotesOpen] = useState(false);
  const notesButton = useRef<HTMLButtonElement>(null);
  const closeNotes = useCallback(() => { setNotesOpen(false); notesButton.current?.focus({ preventScroll: true }); }, []);
  const [full, setFull] = useState<boolean | null>(null);
  const [record] = useState(() => openProfile(read('profile'), read('profile-copy')));
  const [mended, setMended] = useState(!!record.damaged);
  // Each good start leaves a copy. A damaged record is put aside, not overwritten.
  useEffect(() => { if (record.damaged) write('profile-damaged', record.damaged); else if (read('profile')) write('profile-copy', JSON.stringify(record.profile)); }, [record]);
  const [profile, setProfile] = useState<Profile>(() =>
    // Whatever was learned in any saved case counts from the start.
    settle(Object.values(saves).reduce((p, x) => remember(p, x.game.obs, x.game.phase === 'closed' ? x.game.caseId : undefined), keepRank(record.profile))));
  const [tool, setTool] = useState<Tool>(toolFromHash);
  const [focus, setFocus] = useState<string | null>(null);
  const [notes, setNotes] = useState<{ id: number; tone: string; title?: string; text: string }[]>([]);
  const [storageOk, setStorageOk] = useState(true);
  const [levels, setLevels] = useState<Levels>(() => readLevels(read('sound')));
  const main = useRef<HTMLElement>(null);
  const n = useRef(0);

  const go = useCallback((t: Tool, f?: string) => { sfx('page'); setTool(t); setFocus(f ?? null); try { history.replaceState(null, '', `#${t}`); } catch { /* the frame may forbid it */ } }, []);
  useEffect(() => { const f = () => setTool(toolFromHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { main.current?.focus({ preventScroll: true }); scrollTo(0, 0); }, [tool, s?.phase, !s]);
  useEffect(() => { if (s) setStorageOk(write(`save:${s.caseId}`, JSON.stringify({ game: JSON.parse(toSave(s)), places, guide }))); }, [s, places, guide]);
  useEffect(() => { write('profile', JSON.stringify(profile)); }, [profile]);
  useEffect(() => { mix(levels); write('sound', JSON.stringify(levels)); }, [levels]);
  useEffect(() => { addEventListener('pointerdown', wake); addEventListener('keydown', wake); return () => { removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); }; }, []);

  useEffect(() => { void findDiscord(); }, []);
  // What friends may see on Discord: the names on the shelf and a chapter number, never what was found.
  const shownCase = s && caseOf(s.caseId)!, shownBook = !s && reading ? bookOf(reading)! : null, shownAt = shownBook ? readings[shownBook.id] : null;
  useEffect(() => {
    if (shownCase) playing({ details: `Case ${shownCase.number}: ${shownCase.title}`, state: s!.phase === 'closed' ? 'Case closed' : 'Investigating' });
    else if (shownBook && shownAt) playing({ details: `Case ${shownBook.number}: ${shownBook.title}`, state: shownAt.at === shownBook.scenes.length - 1 ? 'On the last page' : `Chapter ${shownAt.at + 1} of ${shownBook.scenes.length - 1}` });
    else playing(study ? { details: 'In the library', state: 'Practising' } : { details: 'At the bookshelf', state: 'Choosing a case' });
  }, [shownCase, shownBook, shownAt?.at, s?.phase, study]);

  const start = (x: Saved) => {
    live.current = x.game; setPlaces(x.places); setGuide(x.guide); setFull(null); setNotes([]); setS(x.game); write('last', x.game.caseId);
    setProfile((p) => remember(p, x.game.obs, x.game.phase === 'closed' ? x.game.caseId : undefined));
    setTool((t) => (t === 'desk' || caseOf(x.game.caseId)!.tools.includes(t) ? t : 'desk'));
  };
  const leave = (id?: string) => { const g = live.current!; setSaves((x) => ({ ...x, [g.caseId]: { game: g, places, guide } })); setPicked(id ?? g.caseId); setNotesOpen(false); live.current = null; setS(null); };
  /** Puts back a book whose case was not taken. Nothing has happened in it, so nothing is kept. */
  const putBack = () => { const id = live.current!.caseId; try { localStorage.removeItem(`${KEY}:save:${id}`); } catch { /* nothing was saved */ } setSaves(({ [id]: _, ...rest }) => rest); setPicked(id); live.current = null; setS(null); };
  const act = useCallback((a: Action, quiet = false): Outcome => {
    const c = caseOf(live.current!.caseId)!;
    const o = apply(c, live.current!, a);
    const noise = cue(a, live.current!, o);
    if (noise) sfx(noise);
    live.current = o.state;
    setS(o.state);
    const fresh = [
      ...(o.found.length ? [{ id: ++n.current, tone: 'found', title: 'Entered in the notebook', text: o.found.map((id) => c.evidence.find((e) => e.id === id)!.title).join('. ') }] : []),
      ...(o.message && !quiet ? [{ id: ++n.current, tone: o.message.tone, text: o.message.text }] : []),
    ];
    if (fresh.length) {
      // Only the latest remark stays up, with at most two discoveries.
      setNotes((x) => [...(o.message ? x.filter((y) => y.tone === 'found') : x), ...fresh].slice(-3));
      for (const f of fresh) setTimeout(() => setNotes((x) => x.filter((y) => y.id !== f.id)), f.tone === 'found' ? 5000 : 14000);
    }
    const settled = c.theories.filter((t) => theoryStatus(c, o.state, t.id) !== 'open').map((t) => t.id);
    const accepted = (o.state.lastResult ?? []).filter((r) => r.verdict === 'proven').map((r) => r.id);
    setProfile((p) => { const q = remember(creditCase(p, [...o.state.obs, ...settled], accepted, Date.now()), o.state.obs, o.state.phase === 'closed' ? c.id : undefined); return o.state.phase === 'closed' && !o.state.returned && !q.clean?.includes(c.id) ? { ...q, clean: [...(q.clean ?? []), c.id] } : q; });
    return o;
  }, []);

  const turn = (id: string, r: Reading) => { setReadings((x) => ({ ...x, [id]: r })); write(`book:${id}`, JSON.stringify(r)); };
  // A new rank is told once, wherever the player is.
  const rank = rankOf(profile).at, hadRank = useRef(rank);
  const [promoted, setPromoted] = useState(false);
  useEffect(() => { if (rank <= hadRank.current) return; hadRank.current = rank; setPromoted(true); sfx('close'); }, [rank]);
  useEffect(() => { if (!promoted) return; const t = setTimeout(() => setPromoted(false), 12000); return () => clearTimeout(t); }, [promoted, rank]);
  return <>{screen()}{mended && <div className="promoted" role="alert"><div><b>Your practice record was damaged</b><span>{record.restored ? 'The game went back to the copy from an earlier start, so the latest practice may be missing.' : 'There was no copy to go back to, so practice begins again. Your place in each book is not affected.'} The damaged record is kept in this browser.</span></div><button aria-label="Close this message" onClick={() => setMended(false)}>×</button></div>}{promoted && <div className="promoted" role="status"><Badge at={rank} /><div><b>{`You are now ${/^[AEIOU]/.test(rankOf(profile).name) ? 'an' : 'a'} ${rankOf(profile).name}`}</b><span>{toNext(profile)}</span></div><button aria-label="Close this message" onClick={() => setPromoted(false)}>×</button></div>}</>;

  function screen() {
  if (!s && reading) {
    const b = bookOf(reading)!;
    if (LONG[b.id]) return <Engine key={b.id} play={LONG[b.id]} book={b} r={readings[reading]} set={(r) => turn(b.id, r)} levels={levels} setLevels={setLevels}
      onJob={(o, alone, elsewhere) => setProfile((p) => { const q = firstJob(p, o, Date.now(), alone); return alone && elsewhere ? newPlace(q, o) : q; })} onSlip={(x) => setProfile((p) => slip(p, x))}
      onClose={(clean) => setProfile((p) => { const q = remember(p, [], b.id); return clean && !q.clean?.includes(b.id) ? { ...q, clean: [...(q.clean ?? []), b.id] } : q; })}
      leave={() => { setPicked(b.id); setReading(null); scrollTo(0, 0); }} />;
    return <Casebook book={b} r={readings[reading]} set={(r) => turn(b.id, r)} levels={levels} setLevels={setLevels}
      onJob={(o, alone) => setProfile((p) => firstJob(p, o, Date.now(), alone))} onSlip={(x) => setProfile((p) => slip(p, x))}
      onClose={() => { turn(b.id, { ...readings[b.id], stage: 4, closed: true }); setProfile((p) => remember(p, [], b.id)); }}
      leave={() => { setPicked(b.id); setReading(null); scrollTo(0, 0); }} />;
  }
  if (!s && study?.startsWith('lab:')) {
    const play = LONG[study.slice(4)], to = () => { setStudy('exam'); scrollTo(0, 0); };
    return <Engine key={study} lab play={play} book={bookOf(play.id)!} r={{ ...opened(), at: play.LATER, stage: 1, more: play.begin(play.LATER) }} set={() => { /* A lab is not kept: each one is new. */ }} levels={levels} setLevels={setLevels}
      onJob={(o, alone) => setProfile((p) => { const q = labDone(firstJob(p, o, Date.now(), alone), play.id, alone); return alone ? newPlace(q, o) : q; })} onSlip={(x) => setProfile((p) => slip(p, x))} onClose={() => {}} leave={to} />;
  }
  if (!s && study) {
    // Practice, the handbook and the path can be used without a case on the desk.
    const back = () => { setStudy(null); scrollTo(0, 0); };
    const ctx = { cases, met: profile.met ?? [], tool: 'library', focus: study, profile, setProfile, shelf: true, leave: (id?: string) => { if (id) setPicked(id); back(); }, go: (t: Tool, f?: string) => (t === 'library' ? setStudy(f ?? 'practice') : back()), prove: (l, k) => setProfile((p) => prove(p, l, k, Date.now())) } as Partial<Ctx> as Ctx;
    return <Game.Provider value={ctx}><header className="bar"><button className="home" onClick={back}>Back to the shelf</button><div className="barend"><SoundControls levels={levels} setLevels={setLevels} /></div></header><div className="stage"><main className="tool library"><Library /></main></div></Game.Provider>;
  }
  if (!s) {
    return <Title profile={profile} saves={saves} picked={picked} readings={readings}
      onRead={(id, again) => { const r = readings[id]; if (!r || again) turn(id, { ...opened(), closed: !!r?.closed, ...(LONG[id] ? { more: LONG[id].begin(0) } : {}) }); write('last', id); sfx('page'); setPicked(id); setReading(id); }} onStudy={(f) => { sfx('page'); setStudy(f); scrollTo(0, 0); }} levels={levels} setLevels={setLevels}
      onContinue={(id) => start(saves[id])}
      onNew={(id, d: Difficulty) => { const g = newGame(caseOf(id)!, d); start({ game: g, places: {}, guide: newGuide(g) }); go('desk'); }}
      everything={everything}
      onImport={(t, sure) => { const o = openSave(t); if (o) { start(o); return 'done'; } const r = replaceAll(t, sure); if (r === 'done') location.reload(); return r; }} />;
  }
  const c = caseOf(s.caseId)!;
  if (s.phase === 'briefing') return <Title intro={c} onBegin={() => { act({ type: 'accept' }); go('desk'); }} onBack={putBack} levels={levels} setLevels={setLevels} />;

  const t = clockAt(c, s.minutes);
  const ctx: Ctx = { c, cases, leave, met: [...s.obs, ...(profile.met ?? [])], s, act, tool, go, focus, profile, setProfile, prove: (l, k) => setProfile((p) => prove(p, l, k, Date.now())), places, setPlaces, guide, setGuide, full: full ?? !guide.on, setFull, clock: `${t.day} ${t.time}` };
  const View = { desk: Desk, case: CaseFile, people: People, bench: Bench, terminal: BenchTerminal, files: Files, network: NetworkMap, office: Office, board: Board, notebook: Notebook, library: Library, report: Report }[tool];
  return (
    <Game.Provider value={ctx}>
      <header className="bar">
        <button className="home" onClick={() => go('desk')} aria-current={tool === 'desk' ? 'page' : undefined}>9 Quillon Row</button>
        <nav aria-label="Tools">
          {toolsOf(c).map((x) => <button key={x.id} ref={tool === x.id ? showTab : undefined} onClick={() => go(x.id)} data-g={`tool:${x.id}`} aria-current={tool === x.id ? 'page' : undefined}>{x.name}</button>)}
        </nav>
        <div className="barend">
          <button ref={notesButton} className="primary" aria-expanded={notesOpen} onClick={() => (notesOpen ? closeNotes() : setNotesOpen(true))}>Case notes</button>
          <span title="Synchronised clock on the wall" className="wall">{ctx.clock}</span>
          {!guide.on && !hard(s.difficulty) && <button onClick={() => setGuide({ ...guide, on: true })}>Guide me</button>}
          <SoundControls levels={levels} setLevels={setLevels} />
          <button onClick={() => leave()}>Leave</button>
        </div>
      </header>
      {!storageOk && <p className="warn" role="alert">This browser is not letting the game save. Copy the save code from the case file before you leave.</p>}
      <div className={guide.on ? 'stage guided' : 'stage'}>
        {guide.on && <Guide news={notes.filter((x) => x.tone === 'found').map((x) => x.text)} />}
        <main ref={main} tabIndex={-1} className={`tool ${tool}`}><View /></main>
      </div>
      {notesOpen && <CaseNotes close={closeNotes} />}
      <div className={`slips ${guide.on ? 'aloft' : ''}`} role="status" aria-live="polite">
        {notes.filter((x) => !guide.on || x.tone !== 'found').map((x) => (
          <div key={x.id} className={`slip ${x.tone}`}>
            <div>{x.title && <b>{x.title}</b>}<span>{x.text}</span></div>
            <button aria-label="Dismiss" onClick={() => setNotes((y) => y.filter((z) => z.id !== x.id))}>×</button>
          </div>
        ))}
      </div>
    </Game.Provider>
  );
  }
}
