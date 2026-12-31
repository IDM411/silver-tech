import { useEffect, useState } from 'react';
import { cases } from '../cases';
import type { CaseDef, Difficulty } from '../engine/types';
import type { Saved } from './App';
import { Scene } from './Scene';
import { SoundControls } from './Sound';
import type { Levels } from './sound';

const LEVELS: { id: Difficulty; name: string; text: string }[] = [
  { id: 'apprentice', name: 'Apprentice Detective', text: 'New to computers? Start here. A guide stays with you, gives you one step at a time and explains every word.' },
  { id: 'investigator', name: 'Investigator', text: 'For players who know some computing. Hints when you ask for them, and the guide can be switched on.' },
  { id: 'consulting', name: 'Consulting Detective', text: 'No hints. Curt feedback. Reports need more evidence.' },
  { id: 'master', name: 'Master Detective', text: 'As Consulting, but theories are not suggested and a returned report does not say where it fails.' },
];
type Props = { levels: Levels; setLevels: (l: Levels) => void } & (
  | { intro: CaseDef; onBegin: () => void }
  | { intro?: undefined; saves: Record<string, Saved>; picked: string; onPick: (id: string) => void; onContinue: (id: string) => void; onNew: (id: string, d: Difficulty) => void; onImport: (t: string) => boolean });

export function Title(p: Props) {
  const [level, setLevel] = useState<Difficulty>('apprentice');
  const [code, setCode] = useState('');
  const [bad, setBad] = useState(false);
  const [sure, setSure] = useState(false);
  const [line, setLine] = useState(0);
  useEffect(() => {
    if (!p.intro) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setLine(99); return; }
    const t = setInterval(() => setLine((l) => l + 1), 2600);
    return () => clearInterval(t);
  }, [p.intro]);

  if (p.intro) {
    const c = p.intro;
    return (
      <main className="title intro">
        <Scene />
        <article className="letter">
          <h1>{c.title}</h1>
          <p className="when">Case {c.number}, {c.date}</p>
          {c.briefing.map((b, i) => <p key={i} className={i <= line ? 'in' : 'wait'}>{b}</p>)}
          <button className="primary" onClick={p.onBegin}>Take the case</button>
        </article>
      </main>
    );
  }
  // The case picked last, or else the first that is not closed.
  const c = cases.find((x) => x.id === p.picked) ?? cases.find((x) => p.saves[x.id]?.game.phase !== 'closed') ?? cases[0];
  const saved = p.saves[c.id]?.game;
  const state = (id: string) => { const g = p.saves[id]?.game; return !g ? 'New' : g.phase === 'closed' ? 'Closed' : 'In progress'; };
  return (
    <main className="title">
      <Scene />
      <div className="plate">
        <h1>The Digital Detective</h1>
        <div className="shelf" role="group" aria-label="Cases">{cases.map((x) => <button key={x.id} aria-pressed={x.id === c.id} onClick={() => { p.onPick(x.id); setSure(false); }}><small>Case {x.number}. {state(x.id)}</small><b>{x.title}</b></button>)}</div>
        <p className="lede">{c.teaser}</p>
        {saved && (
          <p className="resume"><button className="primary" onClick={() => p.onContinue(c.id)}>Continue the case</button>
            <span>{saved.phase === 'closed' ? 'Closed' : `${saved.evidence.length} items in the notebook`}, {LEVELS.find((l) => l.id === saved.difficulty)!.name}</span></p>
        )}
        <fieldset>
          <legend>{saved ? 'Or begin again as' : 'Begin as'}</legend>
          {LEVELS.map((l) => (
            <label key={l.id} className={level === l.id ? 'on' : ''}>
              <input type="radio" name="level" checked={level === l.id} onChange={() => setLevel(l.id)} />
              <span><b>{l.name}</b>{l.text}</span>
            </label>
          ))}
        </fieldset>
        {saved && !sure
          ? <button onClick={() => setSure(true)}>Begin a new investigation</button>
          : <button className={saved ? 'danger' : 'primary'} onClick={() => p.onNew(c.id, level)}>{saved ? 'Discard the old one and begin' : 'Begin the investigation'}</button>}
        <details>
          <summary>Load a save code</summary>
          <label htmlFor="code">Paste the code from another browser</label>
          <textarea id="code" rows={3} value={code} onChange={(e) => { setCode(e.target.value); setBad(false); }} />
          <button onClick={() => { let t = ''; try { t = new TextDecoder().decode(Uint8Array.from(atob(code.trim()), (x) => x.charCodeAt(0))); } catch { /* reported below */ } if (!p.onImport(t)) setBad(true); }}>Load</button>
          {bad && <p role="alert">That code is damaged or belongs to another version.</p>}
        </details>
        <p className="fine">{c.length}. You can stop at any time. Progress is saved in this browser.</p>
        <SoundControls levels={p.levels} setLevels={p.setLevels} />
      </div>
    </main>
  );
}
