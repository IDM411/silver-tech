import { useCallback, useEffect, useRef, useState } from 'react';
import { bookOf, books, opened, readReading, type Reading } from '../books';
import { caseOf, cases } from '../cases';
import { apply, fromSave, hard, newGame, theoryStatus, toSave } from '../engine/engine';
import type { Action, Difficulty, GameState, Outcome } from '../engine/types';
import { creditCase, loadProfile, prove, type Profile } from '../curriculum/curriculum';
import { firstJob, remember } from '../curriculum/practice';
import { newGuide, readGuide, type GuideState } from '../guide';
import { clockAt } from '../sim/time';
import { Bench } from './Bench';
import { Board } from './Board';
import { Casebook } from './Casebook';
import { Game, TOOLS, toolsOf, type Ctx, type Places, type Tool } from './ctx';
import { Desk } from './Desk';
import { Files } from './Files';
import { Guide } from './Guide';
import { CaseNotes } from './Notes';
import { Library } from './Library';
import { NetworkMap, Office } from './Office';
import { CaseFile, Notebook, Report } from './Papers';
import { People } from './People';
import { BenchTerminal } from './Shell';
import { Title } from './Title';
import { SoundControls } from './Sound';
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
  const [profile, setProfile] = useState<Profile>(() =>
    // Whatever was learned in any saved case counts from the start.
    Object.values(saves).reduce((p, x) => remember(p, x.game.obs, x.game.phase === 'closed' ? x.game.caseId : undefined), loadProfile(read('profile'))));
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

  const start = (x: Saved) => {
    live.current = x.game; setPlaces(x.places); setGuide(x.guide); setFull(null); setNotes([]); setS(x.game); write('last', x.game.caseId);
    setProfile((p) => remember(p, x.game.obs, x.game.phase === 'closed' ? x.game.caseId : undefined));
    setTool((t) => (t === 'desk' || caseOf(x.game.caseId)!.tools.includes(t) ? t : 'desk'));
  };
  const leave = (id?: string) => { const g = live.current!; setSaves((x) => ({ ...x, [g.caseId]: { game: g, places, guide } })); setPicked(id ?? g.caseId); setNotesOpen(false); live.current = null; setS(null); };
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
    setProfile((p) => remember(creditCase(p, [...o.state.obs, ...settled], accepted, Date.now()), o.state.obs, o.state.phase === 'closed' ? c.id : undefined));
    return o;
  }, []);

  const turn = (id: string, r: Reading) => { setReadings((x) => ({ ...x, [id]: r })); write(`book:${id}`, JSON.stringify(r)); };
  if (!s && reading) {
    const b = bookOf(reading)!;
    return <Casebook book={b} r={readings[reading]} set={(r) => turn(b.id, r)} levels={levels} setLevels={setLevels}
      onJob={(o) => setProfile((p) => firstJob(p, o, Date.now()))}
      onClose={() => { turn(b.id, { ...readings[b.id], stage: 4, closed: true }); setProfile((p) => remember(p, [], b.id)); }}
      leave={() => { setPicked(b.id); setReading(null); scrollTo(0, 0); }} />;
  }
  if (!s && study) {
    // Practice, the handbook and the path can be used without a case on the desk.
    const back = () => { setStudy(null); scrollTo(0, 0); };
    const ctx = { cases, met: profile.met ?? [], tool: 'library', focus: study, profile, setProfile, shelf: true, leave: (id?: string) => { if (id) setPicked(id); back(); }, go: (t: Tool, f?: string) => (t === 'library' ? setStudy(f ?? 'practice') : back()), prove: (l, k) => setProfile((p) => prove(p, l, k, Date.now())) } as Partial<Ctx> as Ctx;
    return <Game.Provider value={ctx}><header className="bar"><button className="home" onClick={back}>Back to the shelf</button><div className="barend"><SoundControls levels={levels} setLevels={setLevels} /></div></header><div className="stage"><main className="tool library"><Library /></main></div></Game.Provider>;
  }
  if (!s) {
    return <Title saves={saves} picked={picked} readings={readings}
      onRead={(id, again) => { const r = readings[id]; if (!r || again) turn(id, { ...opened(), closed: !!r?.closed }); write('last', id); sfx('page'); setPicked(id); setReading(id); }} onStudy={(f) => { sfx('page'); setStudy(f); scrollTo(0, 0); }} levels={levels} setLevels={setLevels}
      onContinue={(id) => start(saves[id])}
      onNew={(id, d: Difficulty) => { const g = newGame(caseOf(id)!, d); start({ game: g, places: {}, guide: newGuide(g) }); go('desk'); }}
      onImport={(t) => { const o = openSave(t); if (!o) return false; start(o); return true; }} />;
  }
  const c = caseOf(s.caseId)!;
  if (s.phase === 'briefing') return <Title intro={c} onBegin={() => { act({ type: 'accept' }); go('desk'); }} levels={levels} setLevels={setLevels} />;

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
