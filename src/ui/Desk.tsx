import { hard, nextHint, objectiveDone } from '../engine/engine';
import { TOOLS, toolsOf, useGame, type Tool } from './ctx';
import { Scene } from './Scene';

// Where each tool sits in the picture, as percentages of its width and height.
const SPOTS: Record<Exclude<Tool, 'desk'>, [number, number, number, number]> = {
  board: [32.5, 7.5, 40, 41.5], library: [79.5, 6.5, 20.5, 45], people: [3, 6, 24, 50], terminal: [34.5, 49.5, 22, 34],
  bench: [58.6, 47.2, 11, 30.5], report: [76.4, 61.5, 13.5, 19.5], case: [11.5, 75, 18, 21], notebook: [60.5, 81, 16, 17], files: [33.5, 85, 17.5, 13.5], office: [34.5, 49.5, 22, 34], network: [58.6, 47.2, 11, 30.5],
};
export function Desk() {
  const { c, s, go, act, guide } = useGame();
  const hint = nextHint(c, s);
  const open = c.objectives.filter((o) => !objectiveDone(c, s, o));
  const asked = hint && s.hintsUsed.includes(hint.id);
  return (
    <div className="deskwrap">
      <h1 className="sr">Your desk at 9 Quillon Row</h1>
      <div className="room">
        <Scene />
        {toolsOf(c).map((t) => { const [l, y, w, h] = SPOTS[t.id as keyof typeof SPOTS]; return (
          <button key={t.id} className={`spot s-${t.id}`} data-g={`tool:${t.id}`} style={{ left: `${l}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} onClick={() => go(t.id)}>
            <span><b>{t.name}</b><small>{t.hint}</small></span>
          </button>); })}
      </div>
      <section className="blotter">
        <div>
          <h2>{s.phase === 'closed' ? 'Case closed' : s.phase === 'defence' ? 'Counsel is waiting' : 'Still to be shown'}</h2>
          {s.phase === 'active' ? (open.length ? <ul>{open.map((o) => <li key={o.id}>{o.text}</li>)}</ul> : <p>Everything has been shown. Write it up.</p>)
            : <p>{s.phase === 'closed' ? 'The file is on the shelf, with one thread left hanging.' : 'Your report has been accepted and now has to be defended.'} <button className="link" onClick={() => go('report')}>Open the report</button></p>}
        </div>
        <div className="pell">
          {s.phase === 'active' && !hard(s.difficulty) && !guide.on && hint && (s.difficulty === 'apprentice' || asked ? (
            <><h2>A word from Pell</h2><p>{hint.text}</p>
              {asked ? <p className="nudge">{hint.nudge}</p> : <button onClick={() => act({ type: 'hint', id: hint.id })}>Tell me more</button>}{' '}
              <button onClick={() => go(hint.tool as Tool)}>Go to {TOOLS.find((t) => t.id === hint.tool)!.name.toLowerCase()}</button></>
          ) : <><h2>Pell is at her desk</h2><p>She will give you a hint if you ask for one.</p><button onClick={() => act({ type: 'hint', id: hint.id })}>Ask for a hint</button></>)}
          {hard(s.difficulty) && s.phase === 'active' && <><h2>Pell has gone out</h2><p>There is a note under the lamp: “You asked for it to be difficult.”</p></>}
        </div>
      </section>
    </div>
  );
}
