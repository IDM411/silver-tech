import { useEffect, useState } from 'react';
import { lessons, matrix, PROOFS, reviewState, unlocked, type Check, type Lesson } from '../curriculum/curriculum';
import { useGame } from './ctx';
import { sfx } from './sound';
import { Pairs, Path, Practice } from './Practice';
import { glossary, Words } from './Words';

function Question({ q, lesson, title }: { q: Check; lesson: string; title: string }) {
  const { prove, profile } = useGame();
  const [pick, setPick] = useState<number | null>(null);
  const done = !!profile.proofs[lesson]?.[q.kind];
  return (
    <div className="question"><h3>{title}{done && <span className="tag green">Answered</span>}</h3><p>{q.ask}</p>
      {q.options.map((o, i) => <div key={i}><button aria-pressed={pick === i} className={pick === i ? (o.ok ? 'right' : 'wrong') : ''} onClick={() => { setPick(i); sfx(o.ok ? 'right' : 'wrong'); if (o.ok) prove(lesson, q.kind); }}>{o.text}</button>{pick === i && <p className="note" role="status">{o.note}</p>}</div>)}
    </div>
  );
}
function Figure({ l }: { l: Lesson }) {
  return <figure className="fig"><figcaption>{l.figure.caption}</figcaption>
    {l.figure.type === 'bar'
      ? <div className="partbar">{l.figure.rows.map((r) => <div key={r.name} style={{ flexGrow: r.w }}><b>{r.name}</b><span>{r.note}</span></div>)}</div>
      : l.figure.rows.map((r) => <div key={r.name} className="steps"><b>{r.name}</b><ol>{r.steps!.map((x, i) => <li key={i}>{x}</li>)}</ol></div>)}
  </figure>;
}
export function Library() {
  const { met, cases, focus, profile } = useGame();
  const [id, setId] = useState(focus && lessons.some((l) => l.id === focus) ? focus : lessons.find((l) => unlocked(l, met))?.id ?? '');
  const [view, setView] = useState<'read' | 'practice' | 'path' | 'words' | 'record' | 'matrix'>(focus === 'practice' || focus === 'path' ? focus : 'read');
  useEffect(() => { if (focus === 'practice' || focus === 'path') setView(focus); }, [focus]);
  const l = lessons.find((x) => x.id === id);
  const now = Date.now();
  const rows = matrix();
  const n = (k: string) => rows.filter((r) => r.state === k).length;
  return (
    <div className="library">
      <h1>Library</h1>
      <div className="row" role="group" aria-label="Library sections"><button aria-pressed={view === 'practice'} onClick={() => setView('practice')}>Practice</button><button aria-pressed={view === 'path'} onClick={() => setView('path')}>Your path</button><button aria-pressed={view === 'read'} onClick={() => setView('read')}>Books</button><button aria-pressed={view === 'words'} onClick={() => setView('words')}>Plain words</button><button aria-pressed={view === 'record'} onClick={() => setView('record')}>Your competence</button><button aria-pressed={view === 'matrix'} onClick={() => setView('matrix')}>A+ objectives</button></div>
      {view === 'read' && <div className="split lib">
        <nav aria-label="Books" className="spines">{lessons.map((x, i) => { const u = unlocked(x, met); return <button key={x.id} className={`spine b${i % 4}`} disabled={!u} aria-pressed={id === x.id} onClick={() => setId(x.id)}><b>{x.title}</b>{!u && <small>You have not needed this yet</small>}{reviewState(profile, x.id, now) === 'due' && <small>Review is due</small>}</button>; })}</nav>
        {l && unlocked(l, met) ? <article className="paper lesson" key={l.id}><h2>{l.title}</h2>
          {l.prerequisites.length > 0 && <p className="fine">Builds on {l.prerequisites.map((p) => lessons.find((x) => x.id === p)!.title).join(' and ')}.</p>}
          {l.body.map((b, i) => <p key={i}><Words>{b}</Words></p>)}<Figure l={l} />
          <h3>Easy to get wrong</h3><ul>{l.misconceptions.map((m) => <li key={m}>{m}</li>)}</ul>
          <Question q={l.checks[0]} lesson={l.id} title="In plain terms" /><Question q={l.checks[1]} lesson={l.id} title="Somewhere else" />
          {(() => { const r = reviewState(profile, l.id, now); return r === 'due' || r === 'done' ? <Question q={l.checks[2]} lesson={l.id} title="What has stayed with you" /> : <p className="fine">{r === 'waiting' ? 'A third question opens a day after you answered these two.' : 'Answer both questions, and a third will open a day later.'}</p>; })()}
          <p className="fine">Serves part of A+ {l.objectives.map((o) => `220-${o.id.replace('-', ' ')}`).join(', ')}.</p>
        </article> : <p>Books open as the investigation gives you a reason to read them.</p>}
      </div>}
      {view === 'practice' && <Practice />}
      {view === 'path' && <Path />}
      {view === 'words' && <><Pairs /><br /><div className="paper"><h2>Plain words</h2><p>Short meanings for the words you will meet. Anywhere in the game, click a word with a dotted line to see its meaning on the spot.</p><dl className="how">{[...glossary].sort((a, b) => a.word.localeCompare(b.word)).map((g) => <div key={g.word}><dt>{g.word}</dt><dd>{g.plain}</dd></div>)}</dl></div></>}
      {view === 'record' && <div className="paper"><h2>What you have shown you can do</h2><p>Each mark is earned by doing the thing it names. This record is kept in this browser, apart from any one case.</p>
        <div className="scroll"><table className="record"><thead><tr><th>Subject</th>{PROOFS.map((p) => <th key={p.id} title={p.how}>{p.name}</th>)}</tr></thead><tbody>{lessons.map((x) => <tr key={x.id}><th scope="row" className="name">{x.title}</th>{PROOFS.map((p) => <td key={p.id}>{profile.proofs[x.id]?.[p.id] ? <span className="yes">Shown</span> : <span className="no">Not yet</span>}</td>)}</tr>)}</tbody></table></div>
        <dl className="how">{PROOFS.map((p) => <div key={p.id}><dt>{p.name}</dt><dd>{p.how}</dd></div>)}</dl></div>}
      {view === 'matrix' && <div className="paper"><h2>{n('covered')} of {rows.length} A+ objectives are fully covered</h2><p>The {cases.length} cases teach part of {n('partial')}. The other {n('planned')} have no content yet. An objective counts as covered only when every published bullet is taught, used in two cases and tested. The table is worked out from the lessons themselves.</p>
        <div className="scroll tall" tabIndex={0} role="region" aria-label="Objective matrix"><table className="matrix"><thead><tr><th>Objective</th><th>State</th><th>Taught so far</th><th>Lessons</th></tr></thead><tbody>{rows.map((r) => <tr key={r.objective.id} className={r.state}><td><b>{r.objective.exam} {r.objective.number}</b> {r.objective.title}</td><td>{r.state === 'planned' ? 'Planned' : r.state === 'partial' ? 'Partial' : 'Covered'}</td><td>{r.bullets.join(', ')}</td><td>{r.lessons.map((i) => lessons.find((x) => x.id === i)!.title).join('; ')}</td></tr>)}</tbody></table></div></div>}
    </div>
  );
}
