import { useEffect, useRef, useState } from 'react';
import { ahead, current, guideOf, isDone, reached, type Step } from '../guide';
import { lessons } from '../curriculum/curriculum';
import { pairs } from '../curriculum/practice';
import { TOOLS, useGame, type Tool } from './ctx';
import { Alike } from './Practice';
import { sfx } from './sound';
import { Words } from './Words';

/** Lights up the controls that a step is about. */
const glow = (names: string[]) => names.map((n) => `[data-g="${n}"]`).join(',');

function Command({ t }: { t: Step }) {
  const { c, act, s, tool } = useGame();
  const [shown, setShown] = useState(!t.recall);
  const pc = c.net?.pcs.find((p) => p.id === t.shell);
  const ready = tool === t.tool && (pc ? s.net!.pc === pc.id : t.shell !== 'winre' || s.machine.screen === 'winre');
  const run = () => act(pc ? { type: 'net', pc: pc.id, line: t.cmd! } : { type: t.shell === 'winre' ? 'winre' : 'linux', line: t.cmd! });
  return (
    <div className="gcmd">
      {pc && !ready && tool === t.tool && <p className="gnote">First choose “{pc.name}” above the black window.</p>}
      {!shown ? <><p className="gnote">{t.recall}</p><button onClick={() => setShown(true)}>Show me the line</button></> : <>
        <code>{t.cmd}</code>
        <dl>{t.parts!.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        <button disabled={!ready} onClick={run}>Run it for me</button></>}
    </div>
  );
}
export function Ask({ t, onRight }: { t: Step; onRight: () => void }) {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <div className="gask"><p><b>{t.ask!.q}</b></p>
      {t.ask!.options.map((o, i) => <div key={i}><button aria-pressed={pick === i} className={pick === i ? (o.ok ? 'right' : 'wrong') : ''} onClick={() => { setPick(i); sfx(o.ok ? 'right' : 'wrong'); if (o.ok) onRight(); }}>{o.text}</button>{pick === i && <p className="gnote" role="status">{o.note}</p>}</div>)}
    </div>
  );
}
/** The question itself is on the board or in the report, so the panel only points there. */
function Onscreen({ t, done }: { t: Step; done: boolean }) {
  const { full, setFull } = useGame();
  if (full) return <><p className="gdo">This step is a question. The full {t.part ? 'report' : 'cork board'} is open instead.</p><button className="primary" onClick={() => setFull(false)}>Show me the question</button></>;
  if (t.part) return <p className="gdo">First choose your answer. Then choose your proof, and press “Check this part”.</p>;
  return <p className="gdo">{done ? 'Well done. Read what it means, then press “Next” under it.' : 'First choose the proof. Then say yes or no.'}</p>;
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
    el?.scrollIntoView({ block: innerWidth > 1180 && el.offsetHeight < innerHeight * 0.6 ? 'center' : 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    (el?.matches('button,input,[tabindex]') ? el : el?.querySelector<HTMLElement>('input,select,button'))?.focus({ preventScroll: true });
  };
  return (
    <div ref={top}>
      {!done && <style>{here ? (targets.length ? `${glow(targets)}{outline:3px solid #ffcf7a!important;outline-offset:3px;animation:beckon 1.6s ease-in-out infinite}${targets.map((n) => `[data-g="${n}"] rect`).join(',')}{stroke:#ffcf7a;stroke-width:4;stroke-dasharray:none}` : '') : `[data-g="tool:${t.tool}"]{outline:3px solid #ffcf7a;outline-offset:-3px}`}</style>}
      <h2>{t.link ? 'Answer the question on the board' : t.title}</h2>
      {!here && !done ? <><p>The next step is in the {place!.name.toLowerCase()}.</p><button className="primary" onClick={() => go(t.tool as Tool)}>Go to the {place!.name.toLowerCase()}</button></>
        : t.link || t.part ? <><Onscreen t={t} done={done} />{(!done || t.part) && <p className="gwhy"><b>{t.part ? 'Remember:' : 'Why?'}</b> <Words>{t.why}</Words></p>}</>
        : !done ? <>
          {t.do && <p className="gdo"><Words>{t.do}</Words></p>}
          {t.cmd && <Command t={t} />}
          {t.track && <ul className="gtrack">{t.track.map(([n, k]) => { const ok = reached(c, s, k); return <li key={k} className={ok ? 'ok' : ''}><span aria-hidden="true">{ok ? '✓' : '○'}</span> {n}<span className="sr">{ok ? ', done' : ', still to do'}</span></li>; })}</ul>}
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
          {t.pair && <Alike p={pairs.find((x) => x.id === t.pair)!} />}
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
  const { c, guide, setGuide, go, cases: all, leave } = useGame();
  const { chapters } = guideOf(c.id);
  const next = all[all.findIndex((x) => x.id === c.id) + 1];
  const [folded, setFolded] = useState(false);
  const t = current(c.id, guide);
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
        {t ? <Body key={t.id} t={t} /> : <><h2>You have finished the guide</h2><p>Next, practise the commands with less help each time, so that they stay with you.</p><button className="primary" onClick={() => go('library', 'practice')}>Go to practice</button>{next && <p className="gwhy"><button className="link" onClick={() => leave(next.id)}>Go on to Case {next.number}: {next.title}</button></p>}<p className="gwhy"><button className="link" onClick={() => go('library', 'path')}>See the path from beginner to professional</button></p></>}
        <div role="status">{news.map((x) => <p key={x} className="gnews">New in your notebook: <b>{x}</b></p>)}</div>
        <p className="fine"><button className="link" onClick={() => setGuide({ ...guide, on: false })}>Turn the guide off</button></p>
      </>}
    </aside>
  );
}
