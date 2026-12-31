import { useEffect, useMemo, useRef, useState } from 'react';
import { jobOf, shuffle, topicOf, type Book, type Reading } from '../books';
import type { Slip } from '../curriculum/curriculum';
import { SoundControls } from './SoundControls';
import { sfx, type Levels } from './sound';
import { NewTrophy } from './Trophies';
import { Words } from './Words';
import { Workbench } from './Workbench';

/** The points of one topic in plain words, to look things up in. */
export const Handbook = ({ topic }: { topic: string }) => <div className="handbook">{topicOf(topic)!.groups.map((g) => <details key={g.name}><summary>{g.name}</summary><dl className="how">{g.points.map((p) => <div key={p.name}><dt>{p.name}</dt><dd>{p.plain}</dd></div>)}</dl></details>)}</div>;

export function Casebook({ book, r, set, onJob, onSlip, onClose, leave, levels, setLevels }: { book: Book; r: Reading; set: (r: Reading) => void; onJob: (objective: string, alone: boolean) => void; onSlip: (s: Slip) => void; onClose: () => void; leave: () => void; levels: Levels; setLevels: (l: Levels) => void }) {
  const s = book.scenes[r.at], last = r.at === book.scenes.length - 1, job = jobOf(s.id);
  const [pick, setPick] = useState<number | null>(null);
  const [wrongClue, setWrongClue] = useState<number | null>(null);
  const [look, setLook] = useState(false);
  const right = useRef<HTMLDivElement>(null), left = useRef<HTMLHeadingElement>(null), moved = useRef(false);
  const options = useMemo(() => shuffle(s.options, `${book.id}${s.id}`), [book, s]);
  // Clues keep their number in the save, but not their place on the page: the first one must not always be the proof.
  const clues = useMemo(() => shuffle(s.clues.map((c, i) => ({ ...c, i })), `${s.title}${book.id}`), [book, s]);
  const all = r.seen.length === s.clues.length;
  // A new chapter begins at the top. Within a chapter the eye goes to the page where something changed.
  useEffect(() => { setPick(null); setWrongClue(null); setLook(false); left.current?.focus({ preventScroll: true }); scrollTo(0, 0); }, [r.at]);
  useEffect(() => { if (!moved.current) { moved.current = true; return; } if (!r.stage) return; const el = right.current; el?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true }); el?.scrollIntoView({ block: 'start' }); }, [r.stage]);
  const stage = (n: number) => { sfx('page'); set({ ...r, stage: n }); };
  return (
    <div className="reading">
      <header className="bar"><button className="home" onClick={leave}>Back to the shelf</button><span className="booktitle gilt">{`${book.number}. ${book.title}`}</span>
        <div className="barend">{job && <button aria-expanded={look} onClick={() => setLook(!look)}>Handbook</button>}<SoundControls levels={levels} setLevels={setLevels} /></div></header>
      {look && job && <aside className="lookup paper" aria-label="Handbook"><div className="row"><h2>Look it up</h2><button onClick={() => setLook(false)}>Close the handbook</button></div><p className="fine">You do not have to learn this. Open a heading when you meet a word that you do not know.</p><Handbook topic={s.id} /></aside>}
      <main className="spread">
        <article className="page lefty">
          <p className="qlabel">{last ? 'The last page' : `Chapter ${r.at + 1} of ${book.scenes.length - 1}`}</p>
          <h1 ref={left} tabIndex={-1}>{s.title}</h1>
          <p className="tale"><Words>{s.story}</Words></p>
          <h2>What you can see</h2>
          <ul className="clues">{clues.map(({ i, ...c }) => <li key={c.name}>{r.seen.includes(i) ? <><b>{c.name}</b><p><Words>{c.text}</Words></p></> : <button onClick={() => { sfx('page'); set({ ...r, seen: [...r.seen, i] }); }}>Look at: {c.name.charAt(0).toLowerCase() + c.name.slice(1)}</button>}</li>)}</ul>
        </article>
        <div className="page righty" ref={right}>
          {r.stage === 0 && <><h2 tabIndex={-1} data-focus>{all ? 'You have seen everything' : 'Look around first'}</h2><p>{all ? (job ? 'Before you decide anything, try this kind of thing with your own hands.' : 'Now put it together.') : 'Click on each thing in the list. You will need them soon.'}</p><button className="primary" disabled={!all} onClick={() => stage(job ? 1 : 2)}>{job ? 'Go to the workbench' : 'Go on'}</button></>}
          {r.stage === 1 && job && <Workbench key={s.id} job={job} seed={book.id} next="Back to the case" onSlip={(said, why) => onSlip({ topic: s.id, said, why })} onDone={(alone) => { onJob(s.id, alone); stage(2); }} />}
          {r.stage === 2 && <section aria-label="Question"><p className="qlabel">Back to the case</p><h2 tabIndex={-1} data-focus>{s.ask}</h2>
            <div className="qpicks">{options.map((o, i) => <button key={i} aria-pressed={pick === i} className={pick === i ? (o.ok ? 'right' : 'wrong') : ''} onClick={() => { if (pick !== null && options[pick].ok) return; setPick(i); sfx(o.ok ? 'right' : 'wrong'); if (!o.ok && job) onSlip({ topic: s.id, said: o.text, why: o.note }); }}>{o.text}</button>)}</div>
            {pick !== null && <p className="qnote" role="status">{options[pick].note}</p>}
            {pick !== null && options[pick].ok && <button className="primary" onClick={() => stage(3)}>Prove it</button>}</section>}
          {r.stage === 3 && <section aria-label="Proof"><p className="qlabel">A detective needs proof</p><h2 tabIndex={-1} data-focus>Which of these shows it best?</h2>
            <p>{`You said: “${s.options.find((o) => o.ok)!.text}.”`}</p>
            <div className="qpicks">{clues.map(({ i, ...c }) => <button key={c.name} className={wrongClue === i ? 'wrong' : ''} onClick={() => { if (i === s.proof) { sfx('right'); set({ ...r, stage: 4 }); if (last) onClose(); } else { sfx('wrong'); setWrongClue(i); } }}><b>{c.name}</b><span>{c.text}</span></button>)}</div>
            {wrongClue !== null && <p className="qnote" role="status">That is true, but it does not show it. Ask of each one: if this were different, would I have to change my answer?</p>}</section>}
          {r.stage === 4 && <section aria-label="Found"><p className="qlabel">{last ? 'Case closed' : 'In your notebook'}</p><h2 tabIndex={-1} data-focus>{s.clues[s.proof].name}</h2><p>{s.clues[s.proof].text}</p><p className="qnote">{s.found}</p>{last && <NewTrophy id={book.id} />}
            {last ? <button className="primary" onClick={leave}>Put the book back on the shelf</button> : <button className="primary" onClick={() => { sfx('page'); set({ ...r, at: r.at + 1, stage: 0, seen: [] }); }}>{r.at + 1 === book.scenes.length - 1 ? 'Turn to the last page' : 'Next chapter'}</button>}</section>}
        </div>
      </main>
    </div>);
}
