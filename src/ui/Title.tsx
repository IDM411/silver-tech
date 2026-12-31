import { useEffect, useRef, useState } from 'react';
import { books, type Reading } from '../books';
import { cases } from '../cases';
import type { CaseDef, Difficulty } from '../engine/types';
import type { Profile } from '../curriculum/curriculum';
import { rankOf } from '../curriculum/ranks';
import type { Saved } from './App';
import { Scene } from './Scene';
import { Badge, toNext } from './SkillTree';
import { SoundControls } from './SoundControls';
import { slide, type Levels } from './sound';
import { Thing, TROPHIES } from './Trophies';

const LEVELS: { id: Difficulty; name: string; text: string }[] = [
  { id: 'apprentice', name: 'Apprentice Detective', text: 'New to computers? Start here. A guide stays with you, gives you one step at a time and explains every word.' },
  { id: 'investigator', name: 'Investigator', text: 'For players who know some computing. Hints when you ask for them, and the guide can be switched on.' },
  { id: 'consulting', name: 'Consulting Detective', text: 'No hints. Curt feedback. Reports need more evidence.' },
  { id: 'master', name: 'Master Detective', text: 'As Consulting, but theories are not suggested and a returned report does not say where it fails.' },
];
type Props = { levels: Levels; setLevels: (l: Levels) => void } & (
  | { intro: CaseDef; onBegin: () => void; onBack: () => void }
  | { intro?: undefined; profile: Profile; saves: Record<string, Saved>; picked: string; readings: Record<string, Reading>; onRead: (id: string, again?: boolean) => void; onStudy: (what: string) => void; onContinue: (id: string) => void; onNew: (id: string, d: Difficulty) => void; everything: () => string; onImport: (t: string, sure: boolean) => 'ask' | 'done' | null });

export function Title(p: Props) {
  const [level, setLevel] = useState<Difficulty>('apprentice');
  const [code, setCode] = useState('');
  const [load, setLoad] = useState<'ask' | 'bad' | null>(null);
  const [copied, setCopied] = useState('');
  const [over, setOver] = useState<string | null>(null);
  const [again, setAgain] = useState('');
  const [thing, setThing] = useState<string | null>(null);
  const [line, setLine] = useState(0);
  const rack = useRef<HTMLDivElement>(null);
  /** Points the lamp at a place on the shelf. The style sheet does the rest. */
  const shine = (x: number, y: number) => {
    const el = rack.current; if (!el) return;
    el.style.setProperty('--lx', `${x}px`); el.style.setProperty('--ly', `${y}px`);
    for (const b of el.querySelectorAll<HTMLElement>('.row3d .vol')) { const d = (x - b.offsetLeft - b.offsetWidth / 2) / 260; b.style.setProperty('--side', String(Math.max(-1, Math.min(1, d)))); }
  };
  /** Without a mouse over the shelf, the lamp stays on the chosen book. */
  const rest = () => { const b = rack.current?.querySelectorAll<HTMLElement>('.hits .vol')[lit.current]; if (b) shine(b.offsetLeft + b.offsetWidth / 2, b.offsetTop + b.offsetHeight / 2); };
  const lit = useRef(0);
  useEffect(() => { if (!rack.current?.matches(':hover')) rest(); }, [over]);
  useEffect(() => { rest(); addEventListener('resize', rest); return () => removeEventListener('resize', rest); }, []);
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
          <div className="row"><button className="primary" onClick={p.onBegin}>Take the case</button><button onClick={p.onBack}>Back to the shelf</button></div>
        </article>
      </main>
    );
  }
  const bring = (sure: boolean) => {
    let t = ''; try { t = new TextDecoder().decode(Uint8Array.from(atob(code.trim()), (x) => x.charCodeAt(0))); } catch { /* reported below */ }
    const r = p.onImport(t, sure); setLoad(r === 'ask' ? 'ask' : r ? null : 'bad');
  };
  const state = (id: string) => { const g = p.saves[id]?.game, r = p.readings[id]; return !g && !r ? 'New' : g?.phase === 'closed' || r?.closed ? 'Closed' : 'Open'; };
  const shelf = [...cases, ...books].map((x) => ({ id: x.id, number: x.number, title: x.title, teaser: x.teaser, state: state(x.id) }));
  const isCase = (id: string) => cases.some((x) => x.id === id);
  const open = (id: string) => { if (!isCase(id)) p.onRead(id); else if (p.saves[id]) p.onContinue(id); else p.onNew(id, level); };
  // The book touched last, or else the first that is not closed.
  const c = shelf.find((x) => x.id === (over ?? p.picked)) ?? shelf.find((x) => x.state !== 'Closed') ?? shelf[0];
  lit.current = shelf.indexOf(c);
  const begun = shelf.filter((x) => x.state !== 'New');
  const rank = rankOf(p.profile), won = shelf.filter((x) => x.state === 'Closed' || p.profile.closed?.includes(x.id)), held = won.find((x) => x.id === thing);
  const chosen = begun.find((x) => x.id === again);
  return (
    <main className="title">
      <Scene />
      <div className="plate wide">
        <header className="cornice">
          <div><h1>The Digital Detective</h1><p className="lede">Take a book from the shelf and its case begins. New to computers? Start with 001.</p></div>
          <button className="myrank" onClick={() => p.onStudy('path')}><Badge at={rank.at} /><span><b>{rank.name}</b><small>{toNext(p.profile)}</small><span className="more">See the skill tree</span></span></button>
        </header>
        <div className="stack">
        <div className="shelfcard"><p id="teaser" className="teaser"><b><span>{c.number}.</span> {c.title}.</b> {c.teaser}</p>{c.state === 'Open' && <button className="primary" onClick={() => open(c.id)}>Continue the case</button>}</div>
        <div className="shelf" role="group" aria-label="Cases" ref={rack} onPointerMove={(e) => { if (e.pointerType === 'mouse') { const r = e.currentTarget.getBoundingClientRect(); shine(e.clientX - r.left, e.clientY - r.top); } }} onPointerLeave={() => { setOver(null); rest(); }}>
          {[0, 4, 8, 12].map((k) => { const four = shelf.slice(k, k + 4).map((x, n) => ({ ...x, look: `vol v${(k + n) % 5} h${(k + n) % 3} ${x.title.length > 14 ? 'thick' : 'thin'} ${x.state.toLowerCase()}` })); return (
            <div className="half" key={k}>
              {/* What is seen: the shadows on the board, and then the books. */}
              <div className="row3d" aria-hidden="true">{four.map((x) => <div key={x.id} className={`${x.look}${over === x.id ? ' up' : ''}`}><span className="floor" /></div>)}</div>
              <div className="row3d" aria-hidden="true">{four.map((x) => <div key={x.id} className={`${x.look}${over === x.id ? ' up' : ''}`}><span className="bk"><span className="top" /><span className="side" /><span className="side far" /><span className="sp"><small>{x.number}</small><b>{x.title}</b><i>{x.state}</i></span></span></div>)}</div>
              {/* What is clicked: plain buttons that never move. */}
              <div className="hits">{four.map((x) => <button key={x.id} className={x.look} aria-describedby="teaser" onPointerEnter={(e) => { if (e.pointerType === 'mouse') { setOver(x.id); slide(); } }} onFocus={() => setOver(x.id)} onClick={() => open(x.id)}><span className="sr">{`${x.number} ${x.title} ${x.state}`}</span></button>)}</div>
            </div>); })}
        </div>
        </div>
        <div className="trophies" role="group" aria-label="Trophies" onPointerLeave={() => setThing(null)}>{shelf.map((x) => (won.includes(x) ? <button key={x.id} aria-label={TROPHIES[x.id].name} aria-describedby="object" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setThing(x.id); }} onFocus={() => setThing(x.id)} onBlur={() => setThing(null)} onClick={() => setThing(x.id)}><Thing id={x.id} /></button> : <span key={x.id} className="gap" title={`Close Case ${x.number} to fill this place`}><i>{x.number}</i></span>))}</div>
        {won.length > 0 && <p id="object" className="object">{held ? <><b>{TROPHIES[held.id].name}.</b> {TROPHIES[held.id].from} <i>{`Case ${held.number}, ${held.title}.`}</i></> : 'Each case that you close leaves one object here. Point at one, or tap it, to see what it is.'}</p>}
        <div className="row"><button onClick={() => p.onStudy('practice')}>Practice</button><button onClick={() => p.onStudy('path')}>Your path</button><button onClick={() => p.onStudy('handbook')}>Handbook</button><SoundControls levels={p.levels} setLevels={p.setLevels} /></div>
        <details>
          <summary>How much help do you want?</summary>
          <fieldset>
            <legend>For Cases 001 and 002, when you begin them</legend>
            {LEVELS.map((l) => (
              <label key={l.id} className={level === l.id ? 'on' : ''}>
                <input type="radio" name="level" checked={level === l.id} onChange={() => setLevel(l.id)} />
                <span><b>{l.name}</b>{l.text}</span>
              </label>
            ))}
          </fieldset>
        </details>
        {begun.length > 0 && <details>
          <summary>Start a book again</summary>
          <label htmlFor="again">Which one?</label>
          <select id="again" value={again} onChange={(e) => setAgain(e.target.value)}><option value="">Choose a book</option>{begun.map((x) => <option key={x.id} value={x.id}>{`${x.number}. ${x.title}`}</option>)}</select>
          {chosen && <p>You will lose your place in this book. What you have practised is kept. <button className="danger" onClick={() => (isCase(chosen.id) ? p.onNew(chosen.id, level) : p.onRead(chosen.id, true))}>Begin it again</button></p>}
        </details>}
        <details>
          <summary>Move your progress</summary>
          <p>Take every book, your practice and your place in each case to another browser or computer.</p>
          <button onClick={() => { const c = p.everything(); navigator.clipboard?.writeText(c).then(() => setCopied('Copied.'), () => setCopied(c)) ?? setCopied(c); }}>Copy all my progress</button>
          {copied && (copied === 'Copied.' ? <p role="status">Copied. Now paste it in the other place.</p> : <label>Select and copy this<textarea readOnly rows={3} value={copied} onFocus={(e) => e.target.select()} /></label>)}
          <label htmlFor="code">Paste a code from another browser</label>
          <textarea id="code" rows={3} value={code} onChange={(e) => { setCode(e.target.value); setLoad(null); }} />
          {load === 'ask' ? <p role="alert">This will replace the progress that is saved here. <button className="danger" onClick={() => bring(true)}>Replace it</button></p> : <button onClick={() => bring(false)}>Load</button>}
          {load === 'bad' && <p role="alert">That code is damaged or belongs to another version.</p>}
        </details>
        <p className="fine">Cases 001 and 002 are long, with a whole office to search. The others are shorter. You can stop at any time. Progress is saved in this browser.</p>
      </div>
    </main>
  );
}
