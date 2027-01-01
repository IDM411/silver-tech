import { useEffect, useRef, useState, type ReactNode } from 'react';
import { matrix } from '../curriculum/curriculum';
import { books, jobOf } from '../books';
import { allDrills, due, help, known, level, mark, pairs, practise, round, strength, STRENGTH, type Drill, type Pair } from '../curriculum/practice';
import { useGame } from './ctx';
import { SkillTree } from './SkillTree';
import { sfx } from './sound';
import { Workbench } from './Workbench';

export const Alike = ({ p }: { p: Pair }) => (
  <div className="alike"><h3>{p.title}</h3><dl><div><dt>{p.a.name}</dt><dd>{p.a.is}</dd></div><div><dt>{p.b.name}</dt><dd>{p.b.is}</dd></div></dl><p>{p.tip}</p></div>);

function Job({ d, level, onDone }: { d: Drill; level: number; onDone: (ok: boolean) => void }) {
  const [line, setLine] = useState('');
  const [misses, setMisses] = useState(0);
  const [note, setNote] = useState('');
  const [state, setState] = useState<'try' | 'right' | 'told'>('try');
  const [pick, setPick] = useState<number | null>(null);
  const first = useRef<HTMLHeadingElement>(null);
  useEffect(() => { first.current?.focus({ preventScroll: true }); first.current?.closest('.qcard')?.scrollIntoView({ block: 'nearest' }); }, []);
  const check = () => {
    const r = mark(d, line);
    sfx(r.ok ? 'right' : 'wrong');
    if (r.ok) { setState('right'); return; }
    const n = misses + 1;
    setMisses(n); setNote(r.note ?? (n === 1 ? `Not yet. ${d.hint}` : ''));
    if (n >= 3 || (n === 2 && !r.note)) setState('told');
  };
  const how = level === 0 ? 'The line is here for you. Type it yourself, and read what each part does.' : level === 1 ? 'Some of it is hidden now. Type the whole line.' : 'From memory this time.';
  return (
    <section className="qcard paper" aria-label="Practice job">
      <p className="qlabel">{d.skill}</p>
      <h2 ref={first} tabIndex={-1} className="job">{d.job}</h2>
      {d.options ? <><div className="qpicks">{d.options.map((o, i) => <button key={i} aria-pressed={pick === i} className={pick === i ? (o.ok ? 'right' : 'wrong') : ''} onClick={() => { if (state === 'right') return; setPick(i); sfx(o.ok ? 'right' : 'wrong'); if (o.ok) setState('right'); else setMisses(misses + 1); }}>{o.text}</button>)}</div>
        {pick !== null && <p className="qnote" role="status">{d.options[pick].note}</p>}</> : <>
        <p>{how}</p>
        {(level < 2 || state !== 'try') && <pre className="drill">{level === 1 && state === 'try' ? d.gap : d.show}</pre>}
        {(level === 0 || state !== 'try') && <dl className="qparts">{d.parts!.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}
        {state === 'try' && <form className="drillbox" onSubmit={(e) => { e.preventDefault(); if (line.trim()) check(); }}><label htmlFor="drill">{d.prompt ?? '~$'}<span className="sr"> Type the command</span></label><input id="drill" value={line} onChange={(e) => setLine(e.target.value)} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} /><button className="primary">Check</button></form>}
        {state === 'try' && note && <p className="qnote" role="status">{note}</p>}
        {state === 'right' && <p className="qnote" role="status"><b>That works.</b> {misses ? 'You got there. You will see this one again soon.' : level < 2 ? 'Next time you will get less help.' : 'And you did it without any help, so its leaf is lit on your skill tree.'}</p>}
        {state === 'told' && <p className="qnote" role="status">{note && `${note} `}<b>This is the line to use.</b> Read what each part does. It will come round again, with more help.</p>}</>}
      <div className="row">{state !== 'try' ? <button className="primary" autoFocus onClick={() => onDone(state === 'right' && !misses)}>Next</button> : !d.options && level > 0 && <button onClick={() => { setNote(''); setState('told'); }}>Show me</button>}</div>
    </section>);
}

export function Practice() {
  const { met, profile, setProfile, go, shelf } = useGame();
  const [queue, setQueue] = useState<string[] | null>(null);
  const [turn, setTurn] = useState(0);
  const [won, setWon] = useState<string[]>([]);
  const mine = known(met), ready = due(profile, met, Date.now());
  if (queue?.length) {
    const d = allDrills.find((x) => x.id === queue[0])!;
    const done = (ok: boolean) => {
      const p = practise(profile, d, ok, Date.now());
      setProfile(p); setTurn(turn + 1);
      const again = p.drills![d.id].due <= Date.now();
      if (!again && ok) setWon([...won, d.id]);
      setQueue([...queue.slice(1), ...(again ? [d.id] : [])]);
    };
    return <><p className="fine">{queue.length === 1 ? 'Last one, unless you miss it' : `${queue.length} skills left in this round`} <button className="link" onClick={() => setQueue(null)}>Stop here</button></p>
      {d.bench ? <div className="paper" key={turn}><Workbench job={jobOf(d.bench)!} seed={`practice${turn}${strength(profile, d.id)}`} onDone={done} next="Next" /></div> : <Job key={turn} d={d} level={help(profile, d)} onDone={done} />}</>;
  }
  return (
    <div className="practice">
      {queue && <div className="qnote finished" role="status"><b>Round finished.</b> You did {won.length === 1 ? 'one skill' : `${won.length} skills`} without help. {ready.length ? 'There is another round ready if you want it.' : 'Come back tomorrow. Doing it again after a night is what makes it stick.'}</div>}
      <p>Nobody remembers a command from typing it once. Here you use each one again in a new situation. First you see the whole line, then part of it, then nothing. After that it comes back after 1 day, 3 days, a week and 3 weeks.</p>
      <p>Jobs from the workbench come back too, with the choices in a new order. You do not have to learn anything by heart. Working technicians look commands up all the time. What matters is knowing which tool does which job, and what could go wrong.</p>
      {mine.length ? <><button className="primary" disabled={!ready.length} onClick={() => { setWon([]); setQueue(round(profile, met, Date.now()).map((d) => d.id)); }}>{ready.length ? 'Start a round' : 'Nothing is due today'}</button>
        <h2>Your skills</h2><ul className="skills">{mine.map((d) => <li key={d.id}><span>{d.skill}</span><span className="dots" aria-hidden="true">{STRENGTH.slice(1).map((_, i) => <i key={i} className={i < strength(profile, d.id) ? 'on' : ''} />)}</span><small>{level(d, strength(profile, d.id))}</small></li>)}</ul></>
        : <p>Skills appear here once you have used them in a case. <button className="link" onClick={() => go('desk')}>{shelf ? 'Back to the shelf' : 'Back to the desk'}</button></p>}
      {mine.length > 0 && mine.length < allDrills.length && <p className="fine">{allDrills.length - mine.length} more will appear as you go through the books.</p>}
    </div>);
}

/** Where the player is, and an honest account of what is built. */
export function Path() {
  const { met, profile, go, cases, leave } = useGame();
  const rows = matrix();
  const mine = known(met), alone = mine.filter((d) => strength(profile, d.id) >= 3).length, kept = mine.filter((d) => strength(profile, d.id) >= 4).length;
  const shelf = [...cases, ...books], closed = shelf.filter((x) => profile.closed?.includes(x.id)), next = shelf.find((x) => !closed.includes(x));
  const Stage = ({ done, title, children }: { done: 'yes' | 'now' | 'no'; title: string; children: ReactNode }) => <li className={`at-${done}`}><h3>{title} <span className={`tag ${done === 'yes' ? 'green' : done === 'now' ? 'amber' : 'grey'}`}>{done === 'yes' ? 'Done' : done === 'now' ? 'You are here' : 'Not yet'}</span></h3>{children}</li>;
  const stage = !closed.length ? 1 : alone < mine.length ? 2 : kept < mine.length ? 3 : 4;
  const at = (n: number) => (n < stage ? 'yes' : n === stage ? 'now' : 'no');
  return (
    <><SkillTree />
      {!!profile.slips?.length && <div className="path paper slipsbox"><h2>Worth another look</h2><p>These answers were wrong, and each is a mistake that many people make. One goes away when you do its job right at the first try in practice.</p>
        <dl className="how">{profile.slips.slice(-8).reverse().map((x) => <div key={x.topic + x.said}><dt>{`You said: ${x.said}`}</dt><dd>{x.why}</dd></div>)}</dl>{profile.slips.length > 8 && <p className="fine">{profile.slips.length - 8} older ones are not shown.</p>}<button onClick={() => go('library', 'practice')}>Go to practice</button></div>}
      <div className="path paper">
      <h2>From beginner to professional</h2>
      <p>One case does not make a technician. A skill grows when you use it again with less help, and then in places you have not seen before.</p>
      <ol>
        <Stage done={at(1)} title="1. Do it with a guide"><p>Work through a case with somebody beside you. You see what each tool is for.</p></Stage>
        <Stage done={at(2)} title="2. Do it without looking"><p>{alone} of {mine.length} skills done from memory. New cases add more.</p><button onClick={() => go('library', 'practice')}>Go to practice</button></Stage>
        <Stage done={at(3)} title="3. Still know it next week"><p>{kept} of {mine.length} skills remembered a day or more later. To test yourself harder, begin a finished case again as Investigator, with no guide.</p></Stage>
        <Stage done={at(4)} title="4. Use it on problems you have not seen"><p>{closed.length} of {shelf.length} cases finished. Each one is a different kind of problem. You do not have to finish the steps above first.</p>{next && <button onClick={() => leave(next.id)}>{`Go to Case ${next.number}: ${next.title}`}</button>}</Stage>
      </ol>
      <h2>The three certificates</h2>
      <p>Employers use these to check what a beginner knows. The game is planned around them, in this order.</p>
      <dl className="how"><div><dt>A+</dt><dd>Repairing and supporting computers. Every one of its {rows.length} topics has a chapter with a job to do. That gives you a first go at each. The test room shows how much of it you know without help. <button className="link" onClick={() => go('library', 'exam')}>Go to the test room</button></dd></div><div><dt>Network+</dt><dd>How computers are joined together. Case 002 gives a first taste. The rest is not built yet.</dd></div><div><dt>Security+</dt><dd>Protecting computers and people. Not built yet.</dd></div></dl>
      <h2>What a game cannot do for you</h2>
      <p>To work in this field you will also need practice exams, and time with real machines. An old computer that you are allowed to break is one of the best teachers there is.</p>
    </div></>);
}
export const Pairs = () => <div className="paper"><h2>Easily confused</h2>{pairs.map((p) => <Alike key={p.id} p={p} />)}</div>;
