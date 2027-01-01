import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { shuffle, topicOf, type Book, type Reading } from '../books';
import type { Slip } from '../curriculum/curriculum';
import type { longCase, More as Common, Result as R, Step as S0, Verdict } from '../longcase';
import { Handbook } from './Casebook';
import { SoundControls } from './SoundControls';
import { sfx, type Levels } from './sound';
import { NewTrophy } from './Trophies';
import { Words } from './Words';

// The screens never look inside the machine, so they do not know its type. The case and its bench do.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
type More = Common<Any, Any>;
type Step = S0<Any>;
type Result = R<More>;
export interface BenchProps { at: number; m: More; guided: boolean; doing: (s: Step) => Result; first: string; children?: ReactNode }
/** A long case as the screens need it: its rules, its bench, and the few sentences that differ. */
export interface Play extends Omit<ReturnType<typeof longCase<Any, Any, string, More>>, 'gain' | 'text' | 'common'> {
  step: (at: number, m: More, s: Step) => Result; wanted: (at: number, m: More) => string; foundIn?: (at: number, m: More) => string;
  Bench: ComponentType<BenchProps>;
  /** The first line at the bench of each chapter, and what stands beside the button when the work of a chapter without a fault is done. */
  first: string[]; ready: Record<number, string>;
  /** People who are known without having been met. `from` is the chapter. */ known: { from: number; name: string; is: string }[]; /** Witnesses who are known from the beginning. */ early: string[];
  /** The objective that the last chapter tests. */ tests: string;
  back?: Record<number, string>; again: { button: string; offer: string }; rebuilt: string;
  opening?: (at: number, m: More) => string; careful?: (m: More) => string;
}
type Set = (r: Reading, m: More) => void;

/** One choice, with a reason for each answer. */
function Ask({ ask, options, k, wrong, right }: { ask: string; options: { text: string; ok?: boolean; note: string }[]; k: string; wrong: (o: { text: string; note: string }) => void; right: () => void }) {
  const [pick, setPick] = useState<number | null>(null), list = useMemo(() => shuffle(options, k), [k]), done = pick !== null && !!list[pick].ok;
  return <section aria-label="Question"><h2 tabIndex={-1} data-focus>{ask}</h2><div className="qpicks">{list.map((o, i) => <button key={o.text} aria-pressed={pick === i} className={pick === i ? (o.ok ? 'right' : 'wrong') : ''} onClick={() => { if (done) return; setPick(i); sfx(o.ok ? 'right' : 'wrong'); if (!o.ok) wrong(o); }}>{o.text}</button>)}</div>
    {pick !== null && <p className="qnote" role="status">{list[pick].note}</p>}{done && <button className="primary" onClick={right}>Go on</button>}</section>;
}
/** A list to tick things in. */
const Ticks = ({ legend, items, on, flip }: { legend: string; items: { id: string; head: string; text: string }[]; on: string[]; flip: (id: string) => void }) => <fieldset className="ticks"><legend>{legend}</legend>{items.map((x) => <label key={x.id}><input type="checkbox" checked={on.includes(x.id)} onChange={() => flip(x.id)} /><span><b>{x.head}</b>{x.text}</span></label>)}</fieldset>;
const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

/** The report on a fault: what it was, and what shows it. */
function FaultReport({ c, at, m, sent, slip, done, back }: { c: Play; at: number; m: More; sent: () => void; slip: (said: string, why: string) => void; done: () => void; back: () => void }) {
  const f = c.faultOf(at, m)!, seen = c.notes(at, m), causes = useMemo(() => shuffle([...f.among], `${m.seed}${at}${m.round}`), [at]);
  const [cause, setCause] = useState<string | null>(null), [on, setOn] = useState<string[]>([]), [v, setV] = useState<Verdict | null>(null);
  const hand = () => { const r = c.judge(at, m, cause!, on.map(Number)); setV(r); sfx(r.ok ? 'stamp' : 'wrong'); if (!r.ok) { sent(); if (cause !== f.truth) slip(c.faults[cause!].name, r.note); } };
  return <section aria-label="Report" className="report7"><p className="qlabel">Your report</p><h2 tabIndex={-1} data-focus>What was it, and how do you know?</h2>
    <fieldset className="ticks"><legend>1. It was this</legend>{causes.map((x) => <label key={x}><input type="radio" name="cause" checked={cause === x} disabled={!!v?.ok} onChange={() => { setCause(x); setV(null); }} /><span><b>{c.faults[x].name}</b></span></label>)}</fieldset>
    {seen.length ? <Ticks legend="2. This shows it. Tick what you need, so that no other cause is left" items={seen.map((x) => ({ id: String(x.i), head: x.did, text: x.saw }))} on={on} flip={(id) => { if (v?.ok) return; setOn(toggle(on, id)); setV(null); }} /> : <p>You have not seen anything yet that tells one cause from another.</p>}
    {v && <p className={`qnote ${v.ok ? 'good' : ''}`} role="status">{v.note}</p>}
    <div className="row">{v?.ok ? <button className="primary" onClick={done}>Go on</button> : <><button className="primary" disabled={!cause} onClick={hand}>Hand in the report</button><button onClick={back}>Back to the bench</button></>}</div></section>;
}
/** The report on what people did: three parts, one at a time. */
function DeedReport({ c, m, sent, done, back }: { c: Play; m: More; sent: () => void; done: () => void; back: () => void }) {
  const [n, setN] = useState(0), [pick, setPick] = useState<string | null>(null), [on, setOn] = useState<string[]>([]), [v, setV] = useState<Verdict | null>(null), { report, findings } = c, s = report[n], top = useRef<HTMLHeadingElement>(null);
  const options = useMemo(() => shuffle(s.options, `${m.seed}${s.id}`), [n]);
  const hand = () => { const r = c.judgeSection(s, s.options.findIndex((o) => o.text === pick), on); setV(r); sfx(r.ok ? 'stamp' : 'wrong'); if (!r.ok) sent(); };
  return <section aria-label="Report" className="report7"><p className="qlabel">{`Your report, part ${n + 1} of ${report.length}`}</p><h2 tabIndex={-1} data-focus ref={top}>{s.ask}</h2>
    <fieldset className="ticks"><legend>1. Your answer</legend>{options.map((o) => <label key={o.text}><input type="radio" name={s.id} checked={pick === o.text} disabled={!!v?.ok} onChange={() => { setPick(o.text); setV(null); }} /><span><b>{o.text}</b></span></label>)}</fieldset>
    <Ticks legend={s.id === 'far' ? '2. What you know instead' : '2. The evidence for it. Take only what shows it'} items={findings.filter((e) => m.ev.includes(e.id)).map((e) => ({ id: e.id, head: e.title, text: e.text }))} on={on} flip={(id) => { if (v?.ok) return; setOn(toggle(on, id)); setV(null); }} />
    {v && <p className={`qnote ${v.ok ? 'good' : ''}`} role="status">{v.note}</p>}
    <div className="row">{v?.ok ? <button className="primary" onClick={() => { if (n + 1 === report.length) { done(); return; } setN(n + 1); setPick(null); setOn([]); setV(null); setTimeout(() => { top.current?.focus({ preventScroll: true }); top.current?.scrollIntoView({ block: 'center' }); }); }}>{n + 1 === report.length ? 'Sign the report' : 'Next part'}</button> : <><button className="primary" disabled={!pick} onClick={hand}>Hand in this part</button><button onClick={back}>Back to the people and papers</button></>}</div></section>;
}
/** Three people, one at a time, and the papers on the table. */
function Inquiry({ c, m, doing }: { c: Play; m: More; doing: (s: Step) => Result }) {
  const { people, findings, DEED } = c, [who, setWho] = useState(people[0].id), p = people.find((x) => x.id === who)!, [show, setShow] = useState(''), papers = findings.filter((e) => e.from === DEED && e.id !== 'words');
  const mine = findings.filter((e) => m.ev.includes(e.id) && e.id !== 'words'), shown = m.said.filter((k) => k.startsWith(`${p.id}:show:`)).map((k) => k.split(':')[2]);
  const say = (key: string, ev?: string) => { const r = doing({ act: 'say', key, ev }); sfx(r.got?.length ? 'found' : 'page'); };
  return <div className="inquiry">
    <section aria-label="Papers"><h2>Papers on the table</h2><ul className="clues">{papers.map((e) => <li key={e.id}>{m.ev.includes(e.id) ? <><b>{e.title}</b><p>{e.text}</p></> : <button onClick={() => say(`paper:${e.id}`, e.id)}>{`Read: ${quiet(c, e.title)}`}</button>}</li>)}</ul></section>
    <section aria-label="People"><h2>People</h2><div className="picks who" role="group" aria-label="Who do you talk to?">{people.map((x) => <button key={x.id} aria-pressed={x.id === who} onClick={() => { setWho(x.id); setShow(''); sfx('page'); }}>{x.name}<small>{x.role}</small></button>)}</div>
      <ul className="talk7">{p.asks.map((q, i) => <li key={q.ask}>{m.said.includes(`${p.id}:ask:${i}`) ? <><b>{q.ask}</b><p>{q.say}</p></> : <button onClick={() => say(`${p.id}:ask:${i}`)}>{q.ask}</button>}</li>)}
        {shown.map((id) => <li key={id}><b>{`You show: ${quiet(c, findings.find((e) => e.id === id)!.title)}`}</b><p>{p.show[id] ?? p.else}</p></li>)}</ul>
      <div className="row showrow"><label>Show something from your notebook <select value={show} onChange={(e) => setShow(e.target.value)}><option value="">Choose</option>{mine.filter((e) => !shown.includes(e.id)).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</select></label><button disabled={!show} onClick={() => { say(`${p.id}:show:${show}`, p.turns?.includes(show) ? 'words' : undefined); setShow(''); }}>Show it</button></div>
    </section></div>;
}
/** Names keep their capital in the middle of a sentence. */
const quiet = (c: Play, t: string) => ([...c.people, ...c.known].some((p) => p.name.split(' ').some((n) => t.startsWith(n))) ? t : t.charAt(0).toLowerCase() + t.slice(1));
/** Everything learned so far, in one place. */
const Notebook = ({ c, m, at, close }: { c: Play; m: More; at: number; close: () => void }) => <aside className="lookup paper" aria-label="Case notes"><div className="row"><h2>Case notes</h2><button onClick={close}>Close the notes</button></div>
  <h3>Who is who</h3><dl className="how">{c.known.filter((p) => at >= p.from).map((p) => <div key={p.name}><dt>{p.name}</dt><dd>{p.is}</dd></div>)}{c.people.filter((p) => at >= c.DEED || c.early.includes(p.id)).map((p) => <div key={p.id}><dt>{p.name}</dt><dd>{p.role}.{m.said.some((k) => k.startsWith(`${p.id}:`)) ? ` ${p.asks.filter((_, i) => m.said.includes(`${p.id}:ask:${i}`)).map((q) => q.say).join(' ')}` : ''}</dd></div>)}</dl>
  <h3>Evidence</h3>{m.ev.length ? <dl className="how">{c.findings.filter((e) => m.ev.includes(e.id)).map((e) => <div key={e.id}><dt>{e.title}</dt><dd>{e.text}</dd></div>)}</dl> : <p>Nothing yet. So far this is a repair and not a case.</p>}
  {m.did.length > 0 && at !== c.DEED && !!c.faultOf(at, m) && <><h3>What you have seen in this chapter</h3><ul>{c.notes(at, m).map((x) => <li key={x.i}><b>{x.did}</b> {x.saw}</li>)}</ul></>}</aside>;

/** A long case around a machine that reacts. */
export function Engine({ lab, play, book, r: first, set, onJob, onSlip, onClose, leave, levels, setLevels }: { /** Only the strange machine of the last chapter, without the story. */ lab?: boolean; play: Play; book: Book; r: Reading; set: (r: Reading) => void; onJob: (objective: string, alone: boolean, elsewhere?: boolean) => void; onSlip: (s: Slip) => void; onClose: (clean: boolean) => void; leave: () => void; levels: Levels; setLevels: (l: Levels) => void }) {
  const { chapters, findings, people, faultOf, finish, begin, step, wanted, DEED, LATER } = play, [start] = useState(() => play.openReading(first)), [{ r, m }, setNow] = useState<{ r: Reading; m: More }>(start), [rebuilt, setRebuilt] = useState(start.rebuilt);
  const [side, setSide] = useState<'' | 'notes' | 'book'>(''), [hinted, setHinted] = useState(false), page = useRef<HTMLElement>(null), moved = useRef(false);
  const { at, stage } = r, c = chapters[at], s = book.scenes[at], topic = topicOf(s.id), last = at === LATER, f = faultOf(at, m), bench = at !== DEED;
  const save: Set = (nr, nm) => { setNow({ r: nr, m: nm }); set({ ...nr, more: nm }); };
  useEffect(() => { if (!moved.current) { moved.current = true; return; } page.current?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true }); scrollTo(0, 0); }, [at, stage]);
  const to = (n: number, nm = m) => { sfx('page'); setSide(''); save({ ...r, stage: n }, nm); };
  const doing = (x: Step) => { const y = step(at, m, x); save(r, y.m); return y; };
  const chapter = (n: number, was?: More) => { sfx('page'); setSide(''); setHinted(false); setRebuilt(false); save({ at: n, stage: 0, seen: [], closed: r.closed }, begin(n, was)); };
  const done = () => {
    const nm = finish(at, m), alone = nm.marks[at].alone; if (topic) onJob(s.id, alone); else if (last) onJob(play.tests, alone, true);
    setSide(''); sfx(last ? 'close' : 'found'); save({ ...r, stage: 4, closed: r.closed || last }, nm); if (last) onClose(Object.values(nm.marks).every((x) => !x.sent));
  };
  const need = bench ? wanted(at, m) : '', unread = findings.filter((e) => e.from === DEED && e.id !== 'words' && !m.ev.includes(e.id)).length, unheard = people.filter((p) => !m.said.some((k) => k.startsWith(`${p.id}:`)));
  const [asked, setAsked] = useState(0), asks = c.asks ?? [], hints = (c.hints ?? []).slice(0, m.hints);
  const shell = (body: ReactNode) => <div className="reading engine">
    <header className="bar"><button className="home" onClick={leave}>{lab ? 'Back to the test room' : 'Back to the shelf'}</button><span className="booktitle gilt">{`${book.number}. ${book.title}`}</span>
      <div className="barend"><button aria-expanded={side === 'notes'} onClick={() => setSide(side === 'notes' ? '' : 'notes')}>Case notes</button>{topic && <button aria-expanded={side === 'book'} onClick={() => setSide(side === 'book' ? '' : 'book')}>Handbook</button>}<SoundControls levels={levels} setLevels={setLevels} /></div></header>
    {side === 'notes' && <Notebook c={play} m={m} at={at} close={() => setSide('')} />}
    {side === 'book' && topic && <aside className="lookup paper" aria-label="Handbook"><div className="row"><h2>Look it up</h2><button onClick={() => setSide('')}>Close the handbook</button></div><p className="fine">You do not have to learn this. Open a heading when you meet a word that you do not know.</p><Handbook topic={s.id} /></aside>}
    <main ref={page} className={`sheet7 ${stage === 1 ? 'wide' : ''}`}><div className="page"><p className="qlabel">{lab ? 'A lab. Nobody helps you' : last ? 'The last chapter' : `Chapter ${at + 1} of ${chapters.length}`}</p>{body}</div></main></div>;

  if (stage === 0) return shell(<>
    {rebuilt && <div className="qnote" role="note"><p><b>This case has been rebuilt.</b> {r.closed ? `You closed the old one, and that still counts. ${play.rebuilt}` : 'You are still in the same chapter. But every chapter is different now, and the story begins earlier.'}</p>{at > 0 && <button onClick={() => chapter(0)}>Begin at chapter one</button>}</div>}
    <h1 tabIndex={-1} data-focus>{s.title}</h1><div className="story7">{c.story.map((x) => <p className="tale" key={x}><Words>{x}</Words></p>)}{play.opening?.(at, m) && <p className="tale">{play.opening(at, m)}</p>}</div>
    <p className="goal7"><b>What you have to do.</b> {c.goal}</p>
    <button className="primary" onClick={() => to(1)}>{bench ? 'Go to the bench' : 'Talk to them'}</button></>);
  if (stage === 1 && !bench) return shell(<><h1 tabIndex={-1} data-focus>{s.title}</h1><p className="goal7">{c.goal}</p><Inquiry c={play} m={m} doing={doing} />
    <div className="handin">{(unread > 0 || unheard.length > 0) && <p>{[unread ? `${unread === 1 ? 'One paper is' : `${unread} papers are`} still unread.` : '', unheard.length ? `You have not talked to ${unheard.map((p) => p.name).join(' or ')} yet.` : ''].filter(Boolean).join(' ')}</p>}<button className="primary" onClick={() => to(2)}>Write the report</button></div></>);
  if (stage === 1) return shell(<><h1 tabIndex={-1} data-focus>{s.title}</h1><p className="goal7">{c.goal}</p>
    <play.Bench key={`${at}${m.round}`} at={at} m={m} guided={c.help === 'full'} doing={doing} first={play.first[at]}>
      {c.method && <div className="nowcard"><p className="qlabel">How to go about it</p><ol>{c.method.map((x) => <li key={x}>{x}</li>)}</ol></div>}
      {c.hints && <div className="hints7">{hinted || hints.length ? hints.map((h, i) => <p className="qnote" key={h}><b>{`Hint ${i + 1}.`}</b> {h}</p>) : null}{hints.length < c.hints.length && <button className="link" onClick={() => { setHinted(true); doing({ act: 'hint' }); }}>{hints.length ? 'Another hint' : 'I am stuck. Give me a hint'}</button>}</div>}
    </play.Bench>
    <div className="handin"><p role="status">{need || (f ? 'It works. Now write down what it was.' : play.ready[at])}</p><button className="primary" disabled={!!need} onClick={() => { setAsked(0); if (f || asks.length) to(2); else done(); }}>{f ? 'Write the report' : asks.length ? 'Go on' : 'Finish this chapter'}</button>
      {at > 0 && m.did.length > 0 && <button className="link" onClick={() => doing({ act: 'back' })}>{play.back?.[at] ?? 'Put everything back as you found it'}</button>}</div></>);
  if (stage === 2 && f) return shell(<FaultReport c={play} at={at} m={m} slip={(said, why) => onSlip({ topic: last ? play.tests : s.id, said, why })} sent={() => save(r, { ...m, sent: m.sent + 1 })} done={done} back={() => to(1)} />);
  if (stage === 2 && at === DEED) return shell(<DeedReport c={play} m={m} sent={() => save(r, { ...m, sent: m.sent + 1 })} done={done} back={() => to(1)} />);
  if (stage === 2 && asks[asked]) return shell(<Ask key={asked} {...asks[asked]} k={`${m.seed}${s.id}${asked}`} wrong={(o) => { onSlip({ topic: s.id, said: o.text, why: o.note }); save(r, { ...m, asked: m.asked + 1 }); }} right={() => (asked + 1 < asks.length ? setAsked(asked + 1) : done())} />);
  const mark = m.marks[at];
  return shell(<section aria-label="Found"><h1 tabIndex={-1} data-focus>{lab ? 'The lab is done' : last ? 'The case is closed' : 'What you found'}</h1>{f && <p className="tale">{play.faults[f.truth].was}</p>}<p className="tale">{play.foundIn?.(at, m) ?? c.found}</p>
    {f && m.did.length > 0 && <details className="ruled"><summary>What it was not, and how you could tell</summary><dl className="how">{play.ruledOut(at, m).map((x) => <div key={x.name}><dt>{x.name}</dt><dd>{x.how}</dd></div>)}</dl></details>}
    {play.careful?.(m) && <p className="qnote">{play.careful(m)}</p>}
    <div className="qnote"><b>What a professional knows.</b> {c.pro}</div>
    {last && <p>{mark?.alone ? 'Nobody helped you with this one, and your first report was right.' : `You solved it, but the first report came back. ${play.again.offer}`}</p>}
    {last && !lab && c.last?.map((x) => <p className="tale" key={x}>{x}</p>)}{last && !lab && <NewTrophy id={book.id} />}
    <div className="row">{last ? <><button className="primary" onClick={leave}>{lab ? 'Back to the test room' : 'Put the book back on the shelf'}</button><button onClick={() => { sfx('page'); save({ ...r, stage: 1 }, step(at, m, { act: 'again' }).m); }}>{play.again.button}</button></> : <button className="primary" onClick={() => chapter(at + 1, m)}>Next chapter</button>}</div></section>);
}
