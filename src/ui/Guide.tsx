import { useEffect, useRef, useState } from 'react';
import { ahead, chapters, current, isDone, type Step } from '../guide';
import { lessons } from '../curriculum/curriculum';
import { TOOLS, useGame, type Tool } from './ctx';
import { sfx } from './sound';
import { Words } from './Words';

/** Lights up the controls that a step is about. */
const glow = (names: string[]) => names.map((n) => `[data-g="${n}"]`).join(',');

function Command({ t }: { t: Step }) {
  const { act, s, tool } = useGame();
  const kind = t.shell ?? 'linux';
  const ready = tool === t.tool && (kind === 'linux' || s.machine.screen === 'winre');
  return (
    <div className="gcmd">
      <code>{t.cmd}</code>
      <dl>{t.parts!.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      <button disabled={!ready} onClick={() => act({ type: kind, line: t.cmd! })}>Run it for me</button>
    </div>
  );
}
function Ask({ t, onRight }: { t: Step; onRight: () => void }) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="gask"><p><b>{t.ask!.q}</b></p>
      {t.ask!.options.map((o, i) => <div key={i}><button aria-pressed={pick === i} className={pick === i ? (o.ok ? 'right' : 'wrong') : ''} onClick={() => { setPick(i); sfx(o.ok ? 'right' : 'wrong'); if (o.ok) onRight(); }}>{o.text}</button>{pick === i && <p className="gnote" role="status">{o.note}</p>}</div>)}
    </div>
  );
}
function Body({ t }: { t: Step }) {
  const { c, s, tool, go, guide, setGuide } = useGame();
  const [right, setRight] = useState(false);
  const [help, setHelp] = useState(0);
  const [lost, setLost] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const done = isDone(c, s, t);
  const here = !t.tool || tool === t.tool;
  const place = TOOLS.find((x) => x.id === t.tool);
  const seen = (ids: string[]) => setGuide({ ...guide, seen: [...guide.seen, ...ids] });
  const skip = ahead(c, s, guide);
  const targets = (t.target ?? '').split(' ').filter(Boolean);
  useEffect(() => { top.current?.closest('.guide')?.scrollTo(0, 0); }, [done]);
  const point = () => {
    const el = targets.map((n) => document.querySelector<HTMLElement>(`[data-g="${n}"]`)).find(Boolean);
    setLost(!el);
    el?.scrollIntoView({ block: innerWidth > 1180 ? 'center' : 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    (el?.matches('button,input,[tabindex]') ? el : el?.querySelector<HTMLElement>('input,select,button'))?.focus({ preventScroll: true });
  };
  return (
    <div ref={top}>
      {!done && <style>{here ? (targets.length ? `${glow(targets)}{outline:3px solid #ffcf7a!important;outline-offset:3px;animation:beckon 1.6s ease-in-out infinite}${targets.map((n) => `[data-g="${n}"] rect`).join(',')}{stroke:#ffcf7a;stroke-width:4;stroke-dasharray:none}` : '') : `[data-g="tool:${t.tool}"]{outline:3px solid #ffcf7a;outline-offset:-3px}`}</style>}
      <h2>{t.title}</h2>
      {!here && !done ? <><p>The next step is in the {place!.name.toLowerCase()}.</p><button className="primary" onClick={() => go(t.tool as Tool)}>Go to the {place!.name.toLowerCase()}</button></>
        : !done ? <>
          <p className="gdo"><Words>{t.do}</Words></p>
          {t.cmd && <Command t={t} />}
          <div className="row">
            {t.button && <button className="primary" onClick={() => seen([t.id])}>{t.button}</button>}
            {targets.length > 0 && <button onClick={point}>Show me where</button>}
            {t.stuck && help < t.stuck.length && <button onClick={() => setHelp(help + 1)}>{help ? 'Tell me exactly' : 'I’m stuck'}</button>}
          </div>
          {lost && <p className="gnote" role="status">That control is not on the screen yet. {t.shell === 'winre' ? 'Start the computer from the recovery stick first.' : 'Do the earlier part of this step first.'}</p>}
          {t.stuck?.slice(0, help).map((h) => <p key={h} className="gnote" role="status">{h}</p>)}
          <p className="gwhy"><b>Why?</b> <Words>{t.why}</Words></p>
        </> : <div role="status">
          <p className="gdone">✓ Done. What that means:</p>
          <p className="gdo"><Words>{t.see!}</Words></p>
          {t.ask && <Ask t={t} onRight={() => setRight(true)} />}
          <div className="row">
            {(!t.ask || right) && <button className="primary" onClick={() => seen([t.id])}>Next step</button>}
            {t.lesson && <button onClick={() => go('library', t.lesson)}>Read more: {lessons.find((l) => l.id === t.lesson)!.title}</button>}
          </div>
        </div>}
      {skip.length > 2 && <p className="fine">You have already done the next {skip.length} steps. <button className="link" onClick={() => seen(skip)}>Skip to something new</button></p>}
    </div>
  );
}
export function Guide({ news }: { news: string[] }) {
  const { guide, setGuide } = useGame();
  const [folded, setFolded] = useState(false);
  const t = current(guide);
  const n = t ? chapters.findIndex((x) => x.steps.includes(t)) : -1;
  const ch = chapters[n];
  return (
    <aside className={`guide ${folded ? 'folded' : ''}`} aria-label="Your guide">
      <div className="ghead">
        <p>{t ? <><b>{ch.title}</b> Part {n + 1} of {chapters.length}, step {ch.steps.indexOf(t) + 1} of {ch.steps.length}</> : <b>Your guide</b>}</p>
        <button className="gfold" aria-expanded={!folded} onClick={() => setFolded(!folded)}>{folded ? 'Open' : 'Fold'}</button>
      </div>
      {!folded && <>
        <div className="gbar" aria-hidden="true">{chapters.map((x, i) => <i key={x.title} className={i < n || !t ? 'full' : i === n ? 'now' : ''} />)}</div>
        {t ? <Body key={t.id} t={t} /> : <><h2>You have finished the guide</h2><p>Look round as long as you like. The library is a good place to go next.</p></>}
        <div role="status">{news.map((x) => <p key={x} className="gnews">New in your notebook: <b>{x}</b></p>)}</div>
        <p className="fine"><button className="link" onClick={() => setGuide({ ...guide, on: false })}>Turn the guide off</button></p>
      </>}
    </aside>
  );
}
