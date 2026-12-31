import { useEffect, useRef, useState, type ReactNode } from 'react';
import { offered, theoryStatus } from '../engine/engine';
import type { TheoryDef } from '../engine/types';
import { current, guideOf, isDone, type Step } from '../guide';
import { useGame } from './ctx';
import { EvidenceOptions, nameOf, theoriesByKind } from './evidence';
import { Ask } from './Guide';
import { tidy } from './layout';
import { sfx } from './sound';
import { Words } from './Words';

/** Brings each new card, and each answer, into view if it is not there already. */
export function useArrive(on: string) {
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const y = h.current!.getBoundingClientRect().top;
    if (y > 60 && y < innerHeight * 0.45) return;
    h.current!.focus({ preventScroll: true }); h.current!.closest('.qcard')!.scrollIntoView({ block: 'start' });
  }, [on]);
  return h;
}
function Answer({ t, open, onNext, children }: { t: TheoryDef; open: boolean; onNext?: () => void; children?: ReactNode }) {
  return (
    <div className="qanswer" role="status">
      <p className="qlabel">{open ? 'One proof found, one to go' : 'The answer'}</p>
      {!open && <p className="qbig">{t.answer}</p>}
      {children}
      {!open && <details><summary>How a technician would say it</summary><p>{t.truth ? '' : 'This was ruled out: '}{t.statement} {t.settledText}</p></details>}
      {onNext && <button className="primary" onClick={onNext}>Next</button>}
    </div>);
}
/** Evidence already joined to a question. */
function Proofs({ id }: { id: string }) {
  const { c, s } = useGame();
  const has = s.ties.filter((x) => x.to === id && x.verdict === 'holds').map((x) => c.evidence.find((e) => e.id === x.from)!);
  return has.length ? <ul className="qproofs">{has.map((e) => <li key={e.id}><b>{nameOf(e)}</b><span>{e.plain ?? e.text}</span></li>)}</ul> : null;
}

/** A question from the guide: three things to choose from, then yes or no. */
function Guided({ t }: { t: Step }) {
  const { c, s, act, guide, setGuide } = useGame();
  const l = t.link!;
  const theory = c.theories.find((x) => x.id === l.to)!;
  const { steps } = guideOf(c.id);
  const asked = [...new Set(steps.flatMap((x) => (x.link ? [x.link.to] : [])))];
  const parts = steps.filter((x) => x.link?.to === l.to);
  const [pick, setPick] = useState<string | null>(null);
  const [slip, setSlip] = useState(false);
  const [right, setRight] = useState(false);
  const done = isDone(c, s, t);
  const chosen = l.options.find((o) => o.id === pick);
  const ready = !!chosen?.ok;
  const h = useArrive(`${t.id} ${done}`);
  const ev = (id: string) => c.evidence.find((e) => e.id === id)!;
  const say = (yes: boolean) => {
    const rel = yes ? 'supports' : 'contradicts';
    if (rel !== l.rel) { setSlip(true); sfx('wrong'); return; }
    act({ type: 'tie', from: l.from, to: l.to, rel }, true);
  };
  return (
    <section className="qcard paper" aria-label="The question">
      <p className="qlabel">Question {asked.indexOf(l.to) + 1} of {asked.length}{parts.length > 1 && `, proof ${parts.indexOf(t) + 1} of ${parts.length}`}</p>
      <h2 ref={h} tabIndex={-1}>{theory.ask}</h2>
      {!done ? <>
        {parts.indexOf(t) > 0 && <div className="qhave"><p>You already have this proof:</p><Proofs id={l.to} /></div>}
        <h3>1. Choose the proof</h3>
        <p>{l.q}</p>
        <div className="qpicks">{l.options.filter((o) => !ready || o.ok).map((o) => <button key={o.id} aria-pressed={pick === o.id} className={pick === o.id ? (o.ok ? 'right' : 'wrong') : ''} onClick={() => { if (ready) return; setPick(o.id); sfx(o.ok ? 'right' : 'wrong'); }}><b>{nameOf(ev(o.id))}</b><span>{ev(o.id).plain ?? ev(o.id).text}</span></button>)}</div>
        {chosen && <p className="qnote" role="status">{chosen.note}</p>}
        {ready && <div className="qyes"><h3>2. So what is the answer?</h3><p>{theory.ask}</p>
          <div className="row"><button className="primary" onClick={() => say(true)}>Yes</button><button className="primary" onClick={() => say(false)}>No</button></div>
          {slip && <p className="qnote" role="status">Not quite. Look at your proof again: “{ev(l.from).plain}” That points to {l.rel === 'supports' ? 'yes' : 'no'}.</p>}</div>}
      </> : <Answer t={theory} open={theoryStatus(c, s, l.to) === 'open'} onNext={!t.ask || right ? () => setGuide({ ...guide, seen: [...guide.seen, t.id] }) : undefined}>
        <p><Words>{t.see!}</Words></p>
        <p className="qhow">How you know:</p><Proofs id={l.to} />
        {t.ask && <Ask t={t} onRight={() => setRight(true)} />}
      </Answer>}
    </section>);
}
/** A question that the player opens for themselves, with all of their evidence to choose from. */
function Free({ t, close }: { t: TheoryDef; close: () => void }) {
  const { c, s, act } = useGame();
  const [from, setFrom] = useState('');
  const [said, setSaid] = useState('');
  const open = theoryStatus(c, s, t.id) === 'open';
  const h = useArrive(`${t.id} ${open}`);
  const e = c.evidence.find((x) => x.id === from);
  const say = (rel: 'supports' | 'contradicts') => {
    const o = act({ type: 'tie', from, to: t.id, rel }, true);
    const held = o.state.ties.find((x) => x.from === from && x.to === t.id);
    setSaid(o.message?.text ?? (held?.verdict === 'holds' ? 'Good. That counts, but this question needs more proof.' : 'That does not settle it. Try another piece of evidence.'));
  };
  return (
    <section className="qcard paper" aria-label="The question">
      <h2 ref={h} tabIndex={-1}>{t.ask}</h2>
      {open ? <><Proofs id={t.id} />
        <label>Choose the proof<select value={from} onChange={(x) => { setFrom(x.target.value); setSaid(''); }}><option value="">Choose</option><EvidenceOptions c={c} s={s} /></select></label>
        {e && <><p className="qnote">{e.plain ?? e.text}</p><div className="row"><button className="primary" onClick={() => say('supports')}>It points to yes</button><button className="primary" onClick={() => say('contradicts')}>It points to no</button></div></>}
        {said && <p className="qnote" role="status">{said}</p>}
      </> : <Answer t={t} open={false}><p className="qhow">How you know:</p><Proofs id={t.id} /></Answer>}
      <button onClick={close}>Close this question</button>
    </section>);
}

/** The evidence board as plain questions, one at a time, with the answers collected underneath. */
export function Questions() {
  const { c, s, guide, setFull, places, setPlaces } = useGame();
  const [mine, setMine] = useState<string | null>(null);
  const t = guide.on ? current(c.id, guide) : undefined;
  const step = t?.link ? t : undefined;
  const list = c.theories.filter((x) => offered(c, s).includes(x) || theoryStatus(c, s, x.id) !== 'open');
  const settled = list.filter((x) => theoryStatus(c, s, x.id) !== 'open').length;
  /** Answers given here are laid out on the cork as well. */
  const showCork = () => {
    const ids = s.ties.flatMap((x) => [x.from, x.to]);
    if (ids.some((i) => !places[i])) setPlaces(tidy(c, s, { ...Object.fromEntries(ids.map((i) => [i, { x: 0, y: 0 }])), ...places }));
    setFull(true);
  };
  const own = c.theories.find((x) => x.id === mine);
  return (
    <div className="questions">
      <h1>Evidence board</h1>
      {step ? <Guided key={step.id} t={step} /> : own ? <Free key={own.id} t={own} close={() => setMine(null)} /> : null}
      <section className="qlist"><h2>What you have worked out</h2>
        <p className="fine">{settled ? `${settled} answered so far.` : 'Nothing yet. Your answers will be collected here.'}{!step && !t?.button && list.length > settled ? ' Choose an open question to work on it.' : ''}</p>
        <div className="qgroups">{theoriesByKind(c, list).map((g) => <div key={g.id}><h3>{g.title}</h3><ul>{g.items.map((x) => {
          const open = theoryStatus(c, s, x.id) === 'open';
          return <li key={x.id} className={open ? 'open' : 'known'}>{!open ? <details><summary><span className="qask">{x.ask}</span><b>{x.answer}</b></summary><Proofs id={x.id} /></details>
            : step || t?.button ? <span className="qask">{x.ask}</span> : <button onClick={() => setMine(x.id)}>{x.ask}</button>}</li>; })}</ul></div>)}</div>
      </section>
      <p className="fine"><button className="link" onClick={showCork}>Show the full cork board</button></p>
    </div>
  );
}
