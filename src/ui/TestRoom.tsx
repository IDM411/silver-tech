import { useEffect, useMemo, useRef, useState } from 'react';
import { bookOf, chapterOf, jobOf, shuffle } from '../books';
import { objectives, type Profile } from '../curriculum/curriculum';
import { answer, EXAMS, LABS, MINUTES, paper, partOf, QUESTIONS, ready, six, type Exam, type Situation } from '../curriculum/exam';
import { allDrills, firstJob, practise, slip } from '../curriculum/practice';
import { Handbook } from './Casebook';
import { useGame } from './ctx';
import { sfx } from './sound';
import { Workbench } from './Workbench';

const nameOf = (topic: string) => { const o = objectives.find((x) => x.id === topic)!; return `${o.number} ${o.title}`; };
const same = (a: string[], s: Situation) => a.length === s.need && a.every((t) => s.options.find((o) => o.text === t)!.ok);
/** What an answer leaves in the record. Being sure and wrong is a wrong idea, and worth another look. */
function keep(p: Profile, s: Situation, picks: string[], sure: boolean): Profile {
  const ok = same(picks, s), bad = s.options.find((o) => picks.includes(o.text) && !o.ok), q = answer(p, s, ok, sure, Date.now());
  return sure && bad ? slip(q, { topic: s.topic, said: bad.text, why: bad.note }) : q;
}
/** Where to read and do more about a topic. */
function More({ topic }: { topic: string }) {
  const { leave, shelf } = useGame(), at = chapterOf(topic)!;
  return <details className="ruled"><summary>{`Look it up: ${nameOf(topic)}`}</summary><p>{`You work on this in Case ${at.book.number}, ${at.book.title}: “${at.scene.title}”.`} {shelf && <button className="link" onClick={() => leave(at.book.id)}>Find that case on the shelf</button>}</p><Handbook topic={topic} /></details>;
}
const Reasons = ({ s, picks }: { s: Situation; picks: string[] }) => <dl className="how reasons">{[...s.options].sort((a, b) => Number(b.ok) - Number(a.ok)).map((o) => <div key={o.text} className={o.ok ? 'right' : picks.includes(o.text) ? 'wrong' : ''}><dt>{o.text}<small>{o.ok ? 'Right' : picks.includes(o.text) ? 'Your answer' : ''}</small></dt><dd>{o.note}</dd></div>)}</dl>;

/** One situation. The player says how sure they are in the same click that hands it in. In a rehearsal nothing is told until the end. */
function Ask({ s, seed, quiet, onDone }: { s: Situation; seed: string; quiet?: boolean; onDone: (picks: string[], sure: boolean) => void }) {
  const [picks, setPicks] = useState<string[]>([]), [sure, setSure] = useState<boolean | null>(null), top = useRef<HTMLHeadingElement>(null), after = useRef<HTMLParagraphElement>(null);
  const options = useMemo(() => shuffle(s.options, seed + s.ask), [s, seed]), ok = same(picks, s), full = picks.length === s.need;
  useEffect(() => { top.current?.focus({ preventScroll: true }); top.current?.closest('.qcard')?.scrollIntoView({ block: 'start' }); }, []);
  useEffect(() => { if (sure !== null) after.current?.focus(); }, [sure]);
  const hand = (x: boolean) => { if (quiet) { onDone(picks, x); return; } sfx(ok ? 'right' : 'wrong'); setSure(x); };
  return <section className="qcard paper situation" aria-label="Situation">
    <h2 ref={top} tabIndex={-1} className="job">{s.ask}</h2>{s.need > 1 && <p><b>{`Choose ${s.need === 2 ? 'two' : s.need}.`}</b></p>}
    {sure === null ? <><div className="qpicks">{options.map((o) => <button key={o.text} aria-pressed={picks.includes(o.text)} onClick={() => { sfx('page'); setPicks(picks.includes(o.text) ? picks.filter((x) => x !== o.text) : [...picks, o.text].slice(-s.need)); }}>{o.text}</button>)}</div>
      <p className="fine">Hand it in, and say how sure you are. A lucky guess does not count as knowing.</p><div className="row"><button className="primary" disabled={!full} onClick={() => hand(true)}>I am sure</button><button disabled={!full} onClick={() => hand(false)}>I am guessing</button></div></>
      : <><p className="qnote" ref={after} tabIndex={-1} role="status"><b>{ok ? 'Right.' : 'Not right.'}</b> {ok ? (sure ? 'You knew it. Another one on this topic comes after a night.' : 'But you were guessing, so it comes back.') : sure ? 'You were sure, and that makes it a useful one to find before the test. It comes back.' : 'You felt that something was missing. It comes back.'}</p><Reasons s={s} picks={picks} />{!(ok && sure) && <More topic={s.topic} />}<button className="primary" onClick={() => onDone(picks, sure)}>Next</button></>}
  </section>;
}

function Six({ list, back }: { list: Situation[]; back: () => void }) {
  const { profile, setProfile } = useGame(), [at, setAt] = useState(0), [won, setWon] = useState(0), [seed] = useState(() => String(Math.random()));
  if (at === list.length) return <section className="qcard paper" aria-label="Result"><h2>{`${won} of ${list.length} right and sure`}</h2><p>{won === list.length ? 'Come back tomorrow. What you still know after a night is yours.' : 'The others come back first the next time, with another situation on the same topic.'}</p><button className="primary" onClick={back}>Back to the test room</button></section>;
  return <><p className="fine">{`${at + 1} of ${list.length}`} <button className="link" onClick={back}>Stop here</button></p><Ask key={at} s={list[at]} seed={seed} onDone={(picks, sure) => { setProfile(keep(profile, list[at], picks, sure)); if (sure && same(picks, list[at])) setWon(won + 1); setAt(at + 1); }} /></>;
}

/** A short form of the real test: labs first, then situations, against the clock, and nothing is told before the end. */
function Rehearsal({ exam, back }: { exam: Exam; back: () => void }) {
  const { profile, setProfile } = useGame(), [key] = useState(() => String(Math.random())), [{ labs, asks }] = useState(() => paper(profile, exam, key)), [began] = useState(Date.now), [now, setNow] = useState(began);
  const [did, setDid] = useState<boolean[]>([]), [said, setSaid] = useState<{ picks: string[]; sure: boolean }[]>([]), [end, setEnd] = useState<number | null>(null);
  const over = end !== null, left = Math.max(0, began + MINUTES * 60000 - now), live = useRef({ did, said, profile }); live.current = { did, said, profile };
  /** Hands everything in. What was not reached counts as wrong here, and leaves no mark on its topic. */
  const finish = (d: boolean[], a: typeof said, was: Profile) => {
    const at = Date.now(), right = d.filter(Boolean).length + a.filter((x, i) => same(x.picks, asks[i])).length; let p = was;
    a.forEach((x, i) => { p = keep(p, asks[i], x.picks, x.sure); });
    setProfile({ ...p, trials: [...(p.trials ?? []), { exam: exam.id, at, right, of: LABS + QUESTIONS, minutes: Math.min(MINUTES, Math.ceil((at - began) / 60000)) }].slice(-40) }); setEnd(at); sfx('stamp'); scrollTo(0, 0);
  };
  useEffect(() => { if (over) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [over]);
  useEffect(() => { if (!over && !left) finish(live.current.did, live.current.said, live.current.profile); }, [left]);
  const lab = (ok: boolean) => {
    const id = labs[did.length], d = allDrills.find((x) => x.bench === id)!, now = Date.now();
    setProfile(profile.met?.includes(`job:${id}`) ? practise(profile, d, ok, now) : firstJob(profile, id, now, ok)); setDid([...did, ok]); scrollTo(0, 0);
  };
  if (over) {
    const all = [...labs.map((t, i) => ({ t, ok: !!did[i] })), ...asks.map((s, i) => ({ t: s.topic, ok: !!said[i] && same(said[i].picks, s) }))], right = all.filter((x) => x.ok).length;
    const lucky = said.filter((x, i) => !x.sure && same(x.picks, asks[i])).length, misses = asks.map((s, i) => ({ s, a: said[i] })).filter((x, i) => !x.a || !same(x.a.picks, asks[i]));
    return <section className="qcard paper" aria-label="Result"><h2 tabIndex={-1} ref={(e) => e?.focus()}>{`${right} of ${all.length} right`}</h2><p>{`That is ${Math.round((right / all.length) * 100)} per cent${lucky ? `, and ${lucky} of them by guessing` : ''}. CompTIA gives marks on a scale of its own and does not say how they are worked out, so this is not a forecast of your mark.`}</p>
      <ul className="parts-of">{exam.parts.map((x, i) => { const mine = all.filter((y) => partOf(y.t) === i); return <li key={x.name}><b>{x.name}</b> {`${mine.filter((y) => y.ok).length} of ${mine.length}`}</li>; })}</ul>
      {did.some((x) => !x) || did.length < LABS ? <p>{`Labs to do again: ${labs.filter((_, i) => !did[i]).map((t) => jobOf(t)!.title).join('; ')}. They come back in practice.`}</p> : null}
      {misses.length > 0 && <h3>What went wrong</h3>}{misses.map(({ s, a }) => <details className="ruled" key={s.ask}><summary>{s.ask}{!a && ' (not reached)'}</summary><Reasons s={s} picks={a?.picks ?? []} /><p className="fine">{nameOf(s.topic)}</p></details>)}
      <div className="row"><button className="primary" onClick={back}>Back to the test room</button></div></section>;
  }
  const n = did.length + said.length, clock = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
  return <><p className="testbar"><b>{`${n + 1} of ${LABS + QUESTIONS}`}</b><span role="timer" aria-label="Time left">{clock}</span><button className="link" onClick={back}>Give up this rehearsal</button></p>
    {did.length < LABS ? <div className="paper" key={n}><Workbench job={jobOf(labs[did.length])!} seed={key} onDone={lab} next="Go on" /><p className="fine">It counts only if it works at the first try. In the real test you may also leave a lab and go on.</p><button onClick={() => lab(false)}>Leave this lab</button></div>
      : <Ask key={n} quiet s={asks[said.length]} seed={key} onDone={(picks, sure) => { const a = [...said, { picks, sure }]; setSaid(a); if (a.length === asks.length) finish(did, a, profile); }} />}</>;
}

const MACHINES = [{ id: 'book-007', what: 'A computer that fails. Find the part, mend it, prove it.' }, { id: 'book-005', what: 'A network that fails. Cables, ports, addresses, names.' }, { id: 'book-004', what: 'Wi-Fi and a line to the outside. Channels, locks, a router.' }];
export function TestRoom() {
  const { profile, go, leave, shelf } = useGame(), [which, setWhich] = useState(0), [on, setOn] = useState<'' | 'six' | 'whole'>(''), [list, setList] = useState<Situation[]>([]), e = EXAMS[which], r = ready(profile, e), last = r.trials.slice(-3).reverse();
  const back = () => { setOn(''); scrollTo(0, 0); };
  if (on === 'six') return <Six list={list} back={back} />;
  if (on === 'whole') return <Rehearsal exam={e} back={back} />;
  const now = six(profile, e, Date.now());
  return <div className="testroom">
    <section className="paper" aria-label="Are you ready?"><div className="row" role="group" aria-label="Which test?">{EXAMS.map((x, i) => <button key={x.id} aria-pressed={i === which} onClick={() => setWhich(i)}>{`${x.name} (${x.id})`}</button>)}</div><h2>{`Are you ready for ${e.name}?`}</h2>
      <p>{r.good && r.firm ? <><b>By our measure, yes.</b> Before you pay for the real one, take a full practice test from somebody else. If that goes well too, book it.</> : r.share ? <><b>{`Not yet. You know about ${r.share} per cent of it, weighed as the real test weighs it.`}</b> {`Most is to be won in “${r.weakest.name}”.`}</> : <><b>Not yet.</b> This page fills as you show what you know. Play cases to learn, and come here to find out what has stayed.</>}</p>
      <ul className="domains">{r.parts.map((x) => <li key={x.name}><div><b>{x.name}</b><span>{`${x.weight}% of the test`}</span></div><div className="dbar" aria-hidden="true">{(['known', 'once', 'again', 'new'] as const).map((k) => x[k] > 0 && <i key={k} className={k} style={{ flexGrow: x[k] }} />)}</div><p>{[`${x.known} of ${x.of} topics known`, x.once && `${x.once} right once`, x.again && `${x.again} to go over again`].filter(Boolean).join(', ')}</p></li>)}</ul>
      <details><summary>What counts as known, and what this cannot tell</summary><p>A topic is known when you were right and sure in two different situations, with a night between them. It is checked again after two weeks. “Ready” means four fifths of the topics known in every part, and two rehearsals in a row with at least 85 per cent.</p><p>{`That is our own bar and not CompTIA's. Each topic has only two or three situations here, and the official list has many more points. The real test has at most 90 questions in 90 minutes, some of them labs. You pass ${e.name} with ${e.pass} on a scale from 100 to 900. No technician has checked these questions yet.`}</p></details></section>
    <div className="doors">
      <section className="paper" aria-label="Six situations"><h2>Six situations</h2><p>Somebody has a problem. What do you do? You see at once what was right and why, and nobody asks you for a definition.</p><button className="primary" disabled={!now.length} onClick={() => { setList(now); setOn('six'); scrollTo(0, 0); }}>{now.length ? 'Begin' : 'Nothing is due today'}</button></section>
      <section className="paper" aria-label="Rehearsal"><h2>Rehearsal</h2><p>{`${LABS} labs and ${QUESTIONS} situations in ${MINUTES} minutes. That is a third of the real test at its pace. About the situations you hear nothing until the end. It is lost if you leave.`}</p>{last.length > 0 && <p className="fine">{`Your last: ${last.map((t) => `${t.right} of ${t.of}`).join(', ')}.`}</p>}<button className="primary" onClick={() => { setOn('whole'); scrollTo(0, 0); }}>Begin the clock</button></section>
    </div>
    {which === 0 && <section className="paper" aria-label="Labs"><h2>Labs</h2><p>Each time there is another fault, no hint and a report to hand in. The case teaches you the bench first.</p>
      <ul className="labs">{MACHINES.map((x) => { const b = bookOf(x.id)!, n = profile.labs?.[x.id], open = profile.closed?.includes(x.id); return <li key={x.id}><div><b>{x.what}</b><small>{n ? `${n.done} done, ${n.alone} with the first report right` : open ? 'Not tried yet' : `Opens when you close Case ${b.number}, ${b.title}`}</small></div>{!shelf ? <small>Open the test room from the shelf to begin.</small> : open ? <button onClick={() => go('library', `lab:${x.id}`)}>{`Begin: Case ${b.number}'s bench`}</button> : <button onClick={() => leave(x.id)}>{`Find Case ${b.number}`}</button>}</li>; })}</ul></section>}
    {which === 1 && <section className="paper" aria-label="Labs"><h2>Labs</h2><p>A Windows desktop to work on is not built yet. Until it is, the workbench jobs of the cases are your labs. They come back in practice.</p><button onClick={() => go('library', 'practice')}>Go to practice</button></section>}
  </div>;
}
