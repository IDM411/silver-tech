import { useState } from 'react';
import { assessSection, MAX_CITES } from '../engine/engine';
import { current, guideOf, type Step } from '../guide';
import { useGame } from './ctx';
import { nameOf } from './evidence';
import { useArrive } from './Questions';
import { sfx } from './sound';

const partsOf = (id: string) => guideOf(id).steps.filter((t) => t.part);

/** One part of the report: choose the answer, choose the proof, then check it. */
function Part({ t, onNext, next }: { t: Step; onNext: () => void; next: string }) {
  const { c, s, act } = useGame();
  const p = t.part!, parts = partsOf(c.id);
  const r = c.report.find((x) => x.id === p.id)!;
  const ch = s.report.choices[r.id] ?? [], ci = s.report.cites[r.id] ?? [];
  const [checked, setChecked] = useState(false);
  const [tell, setTell] = useState(false);
  const ok = assessSection(s, r) === 'proven';
  const h = useArrive(`${t.id} ${checked && ok}`);
  const right = r.answer.every((a) => ch.includes(a)) && ch.every((x) => r.answer.includes(x) || (r.allowed ?? []).includes(x));
  const say = (o: { text: string; plain?: string }) => o.plain ?? o.text;
  const ev = (id: string) => c.evidence.find((e) => e.id === id)!;
  // Proof chosen in the full report, or before this screen existed, is still shown.
  const offer = [...p.offer, ...ci.filter((x) => !p.offer.includes(x))].filter((x) => s.evidence.includes(x));
  const cite = (id: string) => { setChecked(false); act({ type: 'draft', section: r.id, cites: ci.includes(id) ? ci.filter((x) => x !== id) : [...ci, id] }, true); };
  const choose = (id: string, on: boolean) => { setChecked(false); act({ type: 'draft', section: r.id, choices: r.multi ? (on ? [...ch, id] : ch.filter((x) => x !== id)) : [id] }, true); };
  const chosen = r.options.filter((o) => ch.includes(o.id));
  return (
    <section className="qcard paper" aria-label="The question">
      <p className="qlabel">Part {parts.indexOf(t) + 1} of {parts.length}</p>
      <h2 ref={h} tabIndex={-1}>{r.ask}</h2>
      {checked && ok ? <div className="qanswer" role="status">
        <p className="qlabel">You wrote</p>
        {chosen.map((o) => <p key={o.id} className="qbig">{say(o)}</p>)}
        <p>{t.see}</p>
        <p className="qhow">Your proof:</p>
        <ul className="qproofs">{ci.map((id) => <li key={id}><b>{nameOf(ev(id))}</b><span>{ev(id).plain ?? ev(id).text}</span></li>)}</ul>
        {chosen.some((o) => o.plain) && <details><summary>How a technician would write it</summary><ul>{chosen.map((o) => <li key={o.id}>{o.text}</li>)}</ul></details>}
        <button className="primary" onClick={onNext}>{next}</button>
      </div> : <>
        <fieldset><legend><h3>1. Choose your answer</h3><span>{p.choose}</span></legend>
          {r.options.map((o) => <label key={o.id}><input type={r.multi ? 'checkbox' : 'radio'} name={r.id} checked={ch.includes(o.id)} onChange={(e) => choose(o.id, e.target.checked)} /><span>{say(o)}</span></label>)}</fieldset>
        <h3>2. Choose your proof</h3>
        <p>{p.proof}</p>
        <div className="qpicks">{offer.map((id) => <button key={id} aria-pressed={ci.includes(id)} disabled={!ci.includes(id) && ci.length >= MAX_CITES} onClick={() => cite(id)}><b>{ci.includes(id) && '✓ '}{nameOf(ev(id))}</b><span>{ev(id).plain ?? ev(id).text}</span></button>)}</div>
        <div className="row qcheck"><button className="primary" disabled={!ch.length || !ci.length} onClick={() => { setChecked(true); sfx(ok ? 'right' : 'wrong'); }}>Check this part</button><button aria-expanded={tell} onClick={() => setTell(!tell)}>Show me the answer</button></div>
        {checked && <p className="qnote" role="status">{right ? <><b>Your answer is right, but it needs different proof.</b> {p.proof}</> : <><b>Your answer is not right yet.</b> {p.wrong}</>}</p>}
        {tell && <p className="qnote" role="status">{p.answer}</p>}
      </>}
    </section>);
}

/** The report as plain questions, one at a time, with everything written so far on one page at the end. */
export function PlainReport() {
  const { c, s, act, guide, setGuide, setFull } = useGame();
  const [mine, setMine] = useState<string | null>(null);
  const parts = partsOf(c.id);
  const now = guide.on ? current(c.id, guide) : undefined;
  const own = parts.find((t) => t.id === mine);
  const step = own ?? (now?.part ? now : undefined);
  const blank = c.report.filter((r) => !(s.report.choices[r.id] ?? []).length).length;
  const back = c.report.filter((r) => s.lastResult?.find((x) => x.id === r.id)?.verdict === 'returned' && assessSection(s, r) !== 'proven');
  return (
    <div className="questions">
      <h1>Your report</h1>
      {step ? <><Part key={step.id} t={step} next={own ? 'Back to the list' : 'Next'} onNext={own ? () => setMine(null) : () => setGuide({ ...guide, seen: [...guide.seen, step.id] })} />
        {own && <button onClick={() => setMine(null)}>Back to the list</button>}</>
        : <section className="qcard paper" aria-label="Your answers">
          {back.length > 0 && <p className="qnote" role="status"><b>{back.length === 1 ? 'One part came back.' : `${back.length} parts came back.`}</b> Press “Change it” beside anything marked “Look again”, then hand the report in again.</p>}
          <ol className="qreport">{parts.map((t) => {
            const r = c.report.find((x) => x.id === t.part!.id)!;
            const ch = r.options.filter((o) => (s.report.choices[r.id] ?? []).includes(o.id));
            return <li key={r.id}><div><span className="qask">{r.ask}</span>{ch.length ? ch.map((o) => <b key={o.id}>{o.plain ?? o.text}</b>) : <i>Not answered yet</i>}{back.includes(r) && <span className="tag red">Look again</span>}</div><button aria-label={`${ch.length ? 'Change it' : 'Answer it'}: ${r.ask}`} onClick={() => setMine(t.id)}>{ch.length ? 'Change it' : 'Answer it'}</button></li>;
          })}</ol>
          <div className="row"><button className="primary" data-g="submit" disabled={blank > 0} onClick={() => { act({ type: 'submit' }, true); scrollTo(0, 0); }}>Hand in the report</button>{blank > 0 && <span>{blank} {blank === 1 ? 'part is' : 'parts are'} still to do.</span>}</div>
        </section>}
      <p className="fine"><button className="link" onClick={() => setFull(true)}>Show the full report</button></p>
    </div>
  );
}
