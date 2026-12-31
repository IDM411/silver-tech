import { NewTrophy } from './Trophies';
import { useState } from 'react';
import { challenges, hard, MAX_CITES, objectiveDone, theoryStatus } from '../engine/engine';
import { clockAt } from '../sim/time';
import { lessons } from '../curriculum/curriculum';
import { standing, useGame } from './ctx';
import { EvidenceOptions, grouped, nameOf } from './evidence';
import { PlainReport } from './PlainReport';
import { Words } from './Words';

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export function CaseFile() {
  const { c, s, act, go, places, guide } = useGame();
  const [open, setOpen] = useState('');
  const [copied, setCopied] = useState('');
  const docs = c.exhibits.filter((x) => x.needs.every((n) => s.obs.includes(n)));
  const doc = docs.find((d) => d.id === open);
  const loose = c.loose.filter((l) => l.needs.every((n) => s.obs.includes(n)));
  const code = () => { const b = new TextEncoder().encode(JSON.stringify({ game: s, places, guide })); let t = ''; b.forEach((x) => { t += String.fromCharCode(x); }); return btoa(t); };
  return (
    <div className="split casefile">
      <article className="paper">
        <h1>{c.title}</h1>
        <p className="when">Case {c.number}, {c.campaign}. {s.phase === 'closed' ? 'Completed' : 'Active'}</p>
        {c.briefing.map((b, i) => <p key={i}>{b}</p>)}
        <h2>What has to be shown</h2>
        <ul className="checks">{c.objectives.map((o) => { const d = s.phase === 'closed' || objectiveDone(c, s, o); return <li key={o.id} className={d ? 'done' : ''}><span aria-hidden="true">{d ? '✓' : '○'}</span>{o.text}<span className="sr">{d ? ', shown' : ', not yet shown'}</span></li>; })}</ul>
      </article>
      <aside>
        <h2>Documents received</h2>
        {!docs.length && <p>Nothing yet. Witnesses can send records if you ask the right question.</p>}
        <div className="col">{docs.map((d) => <button key={d.id} data-g={`doc:${d.id}`} aria-pressed={open === d.id} onClick={() => { setOpen(d.id); act({ type: 'exhibit', id: d.id }); }}>{d.title}</button>)}</div>
        {doc && <div className="paper doc"><h3>{doc.title}</h3><p>{doc.note}</p><div className="scroll"><table><thead><tr>{doc.rows[0].map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{doc.rows.slice(1).map((r, i) => <tr key={i}>{r.map((x, j) => <td key={j}>{x}</td>)}</tr>)}</tbody></table></div></div>}
        <h2>Unresolved</h2>
        {loose.length ? <ul className="plain">{loose.map((l) => <li key={l.id}>{l.text}</li>)}</ul> : <p>No loose threads so far.</p>}
        <h2>Custody record</h2>
        <ol className="custody">{s.custody.map((x, i) => { const t = clockAt(c, x.minutes); return <li key={i}><b>{t.day} {t.time}</b> {x.text}</li>; })}</ol>
        <h2>Save code</h2>
        <p>Carry this case to another browser.</p>
        <button onClick={() => { const t = code(); navigator.clipboard?.writeText(t).then(() => setCopied('Copied.'), () => setCopied(t)) ?? setCopied(t); }}>Copy the save code</button>
        {copied && (copied === 'Copied.' ? <p role="status">Copied.</p> : <label>Select and copy this<textarea readOnly rows={4} value={copied} onFocus={(e) => e.target.select()} /></label>)}
        {s.phase === 'active' && <p><button className="link" onClick={() => go('report')}>Go to the report</button></p>}
      </aside>
    </div>
  );
}

export function Notebook() {
  const { c, s, act, go } = useGame();
  const [text, setText] = useState('');
  return (
    <div className="notebook">
      <h1>Notebook</h1>
      <div className="pages">
        <section className="paper">
          {!s.evidence.length && <p>Discoveries are written here as you make them.</p>}
          {grouped(c, s).map(({ id: g, title: name, items }) => <div key={g}><h2>{name}</h2>{items.map((e) => { const st = standing(c, s, e); const l = lessons.find((x) => x.id === e.concept); return (
            <article key={e.id} className="entry"><h3>{nameOf(e)} <span className={`tag ${st.tone}`}>{st.label}</span></h3><p><Words>{e.text}</Words></p><p className="fine">{e.source}. <button className="link" onClick={() => go('board', e.id)}>Use on the board</button>{l && <> <button className="link" onClick={() => go('library', l.id)}>Look up: {l.title}</button></>}</p></article>); })}</div>)}
        </section>
        <section className="paper lined">
          <h2>Your own notes</h2>
          <form onSubmit={(e) => { e.preventDefault(); act({ type: 'note', text }); setText(''); }}><label htmlFor="note">Write something down</label><textarea id="note" rows={3} value={text} onChange={(e) => setText(e.target.value)} /><button disabled={!text.trim()}>Add the note</button></form>
          <ul className="plain">{s.notes.map((n, i) => <li key={i}>{n} <button className="link" onClick={() => act({ type: 'dropNote', index: i })} aria-label={`Strike out note ${i + 1}`}>Strike out</button></li>)}</ul>
          <h2>Theories settled</h2>
          <ul className="plain">{c.theories.filter((t) => theoryStatus(c, s, t.id) !== 'open').map((t) => <li key={t.id}><b>{t.statement}</b> {theoryStatus(c, s, t.id) === 'ruledout' ? 'Ruled out.' : 'Established.'}</li>)}</ul>
        </section>
      </div>
    </div>
  );
}

export function Report() {
  const { c, s, act, go, full, setFull } = useGame();
  if (s.phase === 'defence') return <Defence />;
  if (s.phase === 'closed') return <Closed />;
  if (!full) return <PlainReport />;
  const missing = c.report.filter((r) => !(s.report.choices[r.id] ?? []).length).length;
  return (
    <div className="report">
      <h1>{c.reportTitle}</h1>
      <p className="intro">State a conclusion in each section and cite up to {MAX_CITES} items that prove it. {hard(s.difficulty) && 'At this level some sections need more than the obvious two. '}A right answer with the wrong evidence will come back.</p>
      {!hard(s.difficulty) && <div className="row"><button onClick={() => setFull(false)}>Show one part at a time</button></div>}
      {c.report.map((r) => {
        const ch = s.report.choices[r.id] ?? [];
        const ci = s.report.cites[r.id] ?? [];
        const res = s.lastResult?.find((x) => x.id === r.id);
        return (
          <section key={r.id} data-g={`sect:${r.id}`} className="paper sect" aria-labelledby={`r-${r.id}`}>
            <h2 id={`r-${r.id}`}>{r.title}</h2>
            <fieldset><legend>{r.prompt}{r.multi && ' Choose all that apply.'}</legend>
              {r.options.map((o) => <label key={o.id}><input type={r.multi ? 'checkbox' : 'radio'} name={r.id} checked={ch.includes(o.id)} onChange={(e) => act({ type: 'draft', section: r.id, choices: r.multi ? (e.target.checked ? [...ch, o.id] : ch.filter((x) => x !== o.id)) : [o.id] })} /><span>{o.text}</span></label>)}</fieldset>
            <div className="cites"><h3>Evidence cited</h3>
              {ci.map((id) => { const n = c.evidence.find((e) => e.id === id)!.title; return <button key={id} className="chip" aria-label={`Remove ${n}`} onClick={() => act({ type: 'draft', section: r.id, cites: ci.filter((x) => x !== id) })}>{n} ×</button>; })}
              {ci.length < MAX_CITES && <select aria-label={`Cite evidence for ${r.title}`} value="" onChange={(e) => e.target.value && act({ type: 'draft', section: r.id, cites: [...ci, e.target.value] })}><option value="">{s.evidence.length ? 'Cite an item' : 'No evidence yet'}</option><EvidenceOptions c={c} s={s} without={ci} /></select>}
            </div>
            {res && s.difficulty !== 'master' && <p className={`margin ${res.verdict}`}><b>Pell:</b> {res.verdict === 'proven' ? r.proven : r.returned}</p>}
          </section>);
      })}
      <div className="row"><button className="primary" data-g="submit" onClick={() => { act({ type: 'submit' }); scrollTo(0, 0); }}>Submit the report</button>
        <span>{missing ? `${missing} ${missing === 1 ? 'section is' : 'sections are'} still blank.` : 'Every section has an answer.'}</span></div>
      {s.returned > 0 && <p>Returned {times(s.returned)}. <button className="link" onClick={() => go('board')}>Go back to the board</button></p>}
    </div>
  );
}

function Defence() {
  const { c, s, act, full } = useGame();
  const list = challenges(c, s);
  const q = list.find((x) => !s.defended[x.id])!;
  return (
    <div className="defence paper"><h1>The report is challenged</h1>
      <p className="when">Question {list.indexOf(q) + 1} of {list.length}</p>
      <p className="counsel">{full ? q.ask : q.plain}</p>
      {q.options.map((o) => { const tried = s.tried.includes(`${q.id}.${o.id}`); return <div key={o.id} className="answer"><button disabled={tried} onClick={() => act({ type: 'defend', challenge: q.id, option: o.id })}>{full ? o.text : o.plain}</button>{tried && <p>{o.reply}</p>}</div>; })}
    </div>
  );
}
function Closed() {
  const { c, s, go, cases, leave } = useGame();
  const next = cases[cases.findIndex((x) => x.id === c.id) + 1];
  const out = c.theories.filter((t) => !t.truth && theoryStatus(c, s, t.id) === 'ruledout').length;
  const wrong = c.theories.filter((t) => !t.truth).length;
  const clean = !s.returned && !s.stumbles && !s.machine.original.altered;
  return (
    <div className="closed">
      <article className="paper letterend"><h1>Case {c.number} is closed</h1>
        {c.epilogue.letter.map((p, i) => <p key={i}>{p}</p>)}
        {s.machine.original.altered && <p>{c.epilogue.altered}</p>}
        <NewTrophy id={c.id} />
      </article>
      <aside>
        <h2>{clean ? 'Proven without a fault' : 'Proven'}</h2>
        <ul className="plain">
          <li>{s.returned ? `The report was returned ${times(s.returned)} before it was accepted.` : 'The report was accepted the first time.'}</li>
          <li>{s.stumbles ? `Counsel caught you out ${times(s.stumbles)}.` : 'You answered every challenge at the first attempt.'}</li>
          {!c.net && <li>{s.machine.original.altered ? 'The original drive was altered at the bench.' : 'The original drive is exactly as it was received.'}</li>}
          <li>You ruled out {out} of {wrong} false theories.</li>
        </ul>
        <h2>Before you forget</h2>
        <p>You will not remember those commands from typing them once. Practise them now with less help each time. It takes a few minutes.</p>
        <div className="row"><button className="primary" onClick={() => go('library', 'practice')}>Practise what you used</button><button onClick={() => go('library', 'path')}>See your path</button></div>
        {next && <><h2>The next case</h2><p>{next.teaser}</p><button onClick={() => leave(next.id)}>{`Go to Case ${next.number}: ${next.title}`}</button></>}
      </aside>
    </div>
  );
}
