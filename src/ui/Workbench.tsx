import { useEffect, useMemo, useRef, useState } from 'react';
import { reply, shuffle, type Job } from '../books';
import { callFor } from '../sim/pc';
import { PcBench } from './PcBench';
import { sfx } from './sound';

/** A job to do with your hands. `onDone` hears whether it worked at the first try. */
export function Workbench({ job, seed, onDone, next }: { job: Job; seed: string; onDone: (first: boolean) => void; next: string }) {
  const [solved, setSolved] = useState(false);
  const [misses, setMisses] = useState(0);
  const first = useRef(true);
  const work = (ok: boolean) => { sfx(ok ? 'right' : 'wrong'); if (ok) setSolved(true); else { if (!solved) first.current = false; setMisses(misses + 1); } };
  const call = callFor(seed);
  const View = job.parts.length ? Parts : job.steps.length ? Steps : Typing;
  return (
    <section className="workbench" aria-label="Workbench">
      <p className="qlabel">Your turn at the workbench</p>
      <h2 tabIndex={-1} data-focus>{job.title}</h2>
      {job.sim === 'pc' ? <PcBench call={call} work={work} solved={solved} /> : <><p>{job.goal}</p>
      <View job={job} seed={seed} work={work} solved={solved} /></>}
      {solved && <div className="qnote" role="status"><b>It works.</b> {job.sim && seed.startsWith('practice') ? 'You found it by looking, trying and reading what the machine said.' : job.done}{first.current && <> <b>You did it without help, so its leaf lights up on your skill tree.</b></>}</div>}
      {solved && <button className="primary" onClick={() => onDone(first.current)}>{next}</button>}
    </section>);
}
type V = { job: Job; seed: string; work: (ok: boolean) => void; solved: boolean };

function Parts({ job, seed, work, solved }: V) {
  const parts = useMemo(() => job.parts.map((p, i) => ({ ...p, options: shuffle(p.options, `${seed}${job.id}${i}`) })), [job, seed]);
  const [set, setSet] = useState<(number | undefined)[]>([]);
  const [tried, setTried] = useState<boolean[]>([]);
  const all = parts.every((_, i) => set[i] !== undefined), good = parts.filter((p, i) => tried[i] && p.options[set[i]!].ok).length;
  const shown = tried.some(Boolean);
  return <>
    <p className="fine">Choose something for each part. Then try it and see what happens. Wrong choices break nothing.</p>
    <div className="parts">{parts.map((p, i) => {
      const o = set[i] === undefined ? undefined : p.options[set[i]!];
      const lamp = !tried[i] || !o ? 'off' : o.ok ? 'good' : 'bad';
      return <fieldset key={i} className={`part ${lamp}`}><legend>{p.name}</legend>
        <div className="picks">{p.options.map((x, k) => <button key={k} aria-pressed={set[i] === k} onClick={() => { sfx('page'); setSet(Object.assign([...set], { [i]: k })); setTried(Object.assign([...tried], { [i]: false })); }}>{x.text}</button>)}</div>
        {lamp !== 'off' && <p className="effect"><b>{lamp === 'good' ? 'Works.' : 'Trouble.'}</b> {o!.note}</p>}
      </fieldset>;
    })}</div>
    <div className="row"><button className={solved ? '' : 'primary'} disabled={!all} onClick={() => { setTried(parts.map(() => true)); work(parts.every((p, i) => p.options[set[i]!].ok)); }}>Try it</button>
      <span role="status">{!all ? `${parts.filter((_, i) => set[i] !== undefined).length} of ${parts.length} chosen` : shown && good < parts.length ? `${good} of ${parts.length} parts work. Change the others and try again.` : solved ? 'You can still change things and see what would have happened.' : 'Ready.'}</span></div>
  </>;
}

function Steps({ job, seed, work, solved }: V) {
  const [did, setDid] = useState<number[]>([]);
  const [early, setEarly] = useState<number | null>(null);
  const left = useMemo(() => shuffle(job.steps.map((_, i) => i), `${seed}${job.id}`), [job, seed]).filter((i) => !did.includes(i));
  return <>
    <p className="fine">Which step comes next? Click it. Sometimes more than one is right.</p>
    {did.length > 0 && <ol className="did">{did.map((i) => job.steps[i]).map((s) => <li key={s.text}><b>{s.text}</b><span>{s.then}</span></li>)}</ol>}
    {early !== null && <p className="qnote" role="status"><b>Too early: {job.steps[early].text.replace(/[.:].*/, '').toLowerCase()}.</b> {job.steps[early].early}</p>}
    {!solved && <div className="qpicks">{left.map((i) => <button key={i} onClick={() => { if (!job.steps[i].needs.every((k) => did.includes(k))) { setEarly(i); work(false); return; } setEarly(null); setDid([...did, i]); if (did.length + 1 === job.steps.length) work(true); else sfx('right'); }}>{job.steps[i].text}</button>)}</div>}
  </>;
}

function Typing({ job, work, solved }: V) {
  const [log, setLog] = useState<{ line: string; out: string[] }[]>([]);
  const [line, setLine] = useState('');
  const [note, setNote] = useState('');
  const [stuck, setStuck] = useState(0);
  const n = log.length, t = job.tasks[n], end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (end.current) end.current.scrollTop = end.current.scrollHeight; }, [n]);
  const run = () => {
    const r = reply(job, t, line);
    if (!r.ok) { setNote(r.note); setStuck(stuck + 1); work(false); return; }
    setLog([...log, { line, out: r.answer }]); setLine(''); setNote(''); setStuck(0);
    if (n + 1 === job.tasks.length) work(true); else sfx('right');
  };
  return <>
    <div className="pinned"><b>Pinned beside the keyboard</b><dl>{job.note.map((h) => <div key={h.line}><dt>{h.line}</dt><dd>{h.does}</dd></div>)}</dl><p className="fine">Replace what is in brackets with a real name or address, and leave the brackets out.</p></div>
    {t && <p className="task" role="status"><b>{`Step ${n + 1} of ${job.tasks.length}.`}</b> {t.goal}</p>}
    <div className="screen" ref={end} tabIndex={0} role="region" aria-label="Computer screen">{log.map((x, i) => <div key={i}><b>{`> ${x.line}`}</b>{x.out.map((o, k) => <span key={k}>{o}</span>)}</div>)}
      {!solved && <form onSubmit={(e) => { e.preventDefault(); if (line.trim()) run(); }}><label htmlFor="bench">&gt;<span className="sr"> Type a command</span></label><input id="bench" value={line} onChange={(e) => setLine(e.target.value)} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} /><button className="primary">Enter</button></form>}</div>
    {note && <p className="qnote" role="status">{note}</p>}
    {stuck > 1 && t && <button onClick={() => { setLine(t.show); setNote(`Here is a line that works. Press Enter and read what comes back.`); setStuck(0); }}>Show me</button>}
  </>;
}
