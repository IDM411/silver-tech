import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as rules from '../clockmaker';
import { DISCS, LATER, manual, next, POWER, RESCUE, type Result, type Step } from '../clockmaker';
import type { BenchProps, Play } from './Engine';
import { arr, CABLES, FAULTS, isCable, isPart, isSlot, PARTS, runs, SLOTS, slotOf, spare, type CableId, type Do, type HddId, type PartId, type Pc, type SlotId } from '../sim/pc';
import { scene, type Scene3 } from './PcScene';
import { sfx } from './sound';

const NAME: Record<string, string> = { 'do:panel': 'Side panel', 'do:power': 'Power button', 'do:psu': 'Switch on the power supply', 'do:mains': 'Mains plug', 'do:strap': 'Wrist strap', 'do:video': 'Cable of the screen' };
const nameOf = (id: string) => { const [k, v] = id.split(':'); return k === 'part' && isPart(v) ? PARTS[v].name : k === 'slot' && isSlot(v) ? SLOTS[v].name : k === 'cable' && isCable(v) ? CABLES[v].name : NAME[id] ?? ''; };
const all = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];
const low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const Row = ({ title, children }: { title: string; children: ReactNode }) => <div className="pcrow" role="group" aria-label={title}><h3>{title}</h3><div className="picks">{children}</div></div>;

/** A computer to open, take apart, put together and switch on. Everything in the picture can also be done with the buttons beside it. */
export function PcBench({ at, m, guided, doing: does, first, children }: BenchProps) {
  const pc: Pc = m.pc, doing = does as (s: Step) => Result, [held, setHeld] = useState<PartId | null>(null), [sel, setSel] = useState<SlotId | null>(null);
  const [say, setSay] = useState<{ t: string; bad?: boolean; got?: string[] }>({ t: first });
  const [over, setOver] = useState(''), [flat, setFlat] = useState(false), [view, setView] = useState<'all' | 'board' | 'back'>('all');
  const canvas = useRef<HTMLCanvasElement>(null), three = useRef<Scene3 | null>(null);
  const now = guided ? next(pc) : null;

  const send = (s: Step) => {
    const was = pc, r = doing(s), p = r.m.pc; if (r.say) setSay({ t: r.say, bad: r.bad, got: r.got });
    if (s.act !== 'pc') { sfx(r.bad ? 'wrong' : r.got?.length ? 'found' : 'page'); if (s.act === 'back') { setHeld(null); setSel(null); } return; }
    const a = s.a, no = p === was && r.bad;
    if (!no && (a.do === 'put' || a.do === 'take')) { setHeld(null); setSel(a.do === 'put' ? a.slot : null); }
    if (no) sfx('wrong');
    else if (r.got?.length) sfx('found');
    else if (a.do === 'power') sfx(!p.on ? 'click' : runs(p).good ? 'start' : runs(p).lamp === 'DRAM' ? 'beep' : 'hum');
    else if (a.do === 'chart') sfx(p.on ? 'start' : 'click');
    else sfx(a.do === 'panel' ? 'panel' : ['put', 'take', 'mains', 'push', 'cable'].includes(a.do) ? 'clunk' : 'click');
  };
  const go = (a: Do) => send({ act: 'pc', a });
  const lift = (id: PartId) => { const down = held === id; setHeld(down ? null : id); setSel(null); setSay({ t: down ? 'You put it back on the mat.' : `${PARTS[id].look} ${PARTS[id].does}` }); sfx('page'); };
  const choose = (s: SlotId) => { const id = pc.in[s]; setHeld(null); setSel(s); setSay({ t: id ? `${PARTS[id].name}. ${PARTS[id].does}` : `${SLOTS[s].name}. It is empty.` }); sfx('page'); };
  const pick = (id: string) => {
    const [k, v] = id.split(':');
    if (k === 'lift' && isPart(v)) { setHeld(v); setSel(null); setSay({ t: PARTS[v].look }); return; }
    if (id === 'do:video') { go({ do: 'video', to: pc.video === 'card' ? 'board' : 'card' }); return; }
    if (k === 'do') { go({ do: v as 'panel' }); return; }
    if (k === 'cable' && isCable(v)) { go({ do: 'cable', cable: v }); return; }
    const spot = k === 'slot' && isSlot(v) ? v : k === 'part' && isPart(v) ? slotOf(pc, v) : undefined;
    if (held && spot) go({ do: 'put', part: held, slot: spot }); else if (k === 'part' && isPart(v) && !spot) lift(v); else if (spot) choose(spot);
  };
  const live = useRef({ pick, drop: (_: PartId, __: string) => {} });
  live.current = { pick, drop: (part, id) => { const [k, v] = id.split(':'); const spot = k === 'slot' && isSlot(v) ? v : k === 'part' && isPart(v) ? slotOf(pc, v) : undefined; if (spot) go({ do: 'put', part, slot: spot }); else { setHeld(null); setSay({ t: 'You put it back on the mat.' }); } } };
  useEffect(() => {
    const s = scene(canvas.current!, { pick: (id) => live.current.pick(id), drop: (a, b) => live.current.drop(a, b), hover: (id) => setOver(id ? nameOf(id) : '') });
    if (!s) { setFlat(true); return; } three.current = s; return () => { s.dispose(); three.current = null; };
  }, []);
  useEffect(() => { three.current?.draw(pc, held); }, [pc, held]);
  useEffect(() => { three.current?.view(view); }, [view]);

  const run = runs(pc), loose = spare(pc), used = all(SLOTS).filter((s) => pc.in[s]), a = arr(pc), hdds = pc.mat.filter((x) => PARTS[x].kind === 'hdd') as HddId[];
  // In the guided chapter the button that is meant is marked. It is still the player who finds and presses it.
  const mark = (key: string) => { if (!now) return ''; const [k, x, y] = now.key.split(':'); return key === now.key || (k === 'put' && (held === x ? key === `into:${y}` : key === (held ? 'down' : `lift:${x}`))) || (k === 'take' && (sel === x ? key === `take:${x}` : key === `sel:${x}`)) ? 'nowkey' : ''; };
  const B = ({ k, on, does, children: c }: { k: string; on?: boolean; does: () => void; children: ReactNode }) => <button className={mark(k)} aria-pressed={on} onClick={does}>{c}</button>;
  return <div className="benchtwo">
    <div className="benchsee">
      <div className="pcstage">
        <canvas ref={canvas} className="pc3d" hidden={flat} aria-label="The computer on the bench. The buttons on this page do everything that you can do in this picture." role="img" />
        {flat && <p className="nothree">This browser cannot show the three-dimensional picture. The buttons on this page do everything.</p>}
        {!flat && <span className="pcname" aria-hidden="true">{over || (held ? `In your hand: ${low(PARTS[held].name)}` : 'Drag to turn it. Click a thing to use it')}</span>}
        {!flat && <div className="pcviews" role="group" aria-label="View">{([['all', 'Whole bench'], ['board', 'The board'], ['back', 'The back']] as const).map(([v, n]) => <button key={v} onClick={() => { setView(v); three.current?.view(v); }}>{n}</button>)}<button aria-label="Closer" onClick={() => three.current?.zoom(0.8)}>+</button><button aria-label="Further away" onClick={() => three.current?.zoom(1.25)}>−</button><button aria-label="Turn left" onClick={() => three.current?.turn(-0.4)}>◂</button><button aria-label="Turn right" onClick={() => three.current?.turn(0.4)}>▸</button></div>}
      </div>
      <div className={`pcsay ${say.bad ? 'bad' : ''}`} role="status"><p>{say.t}</p>{!!say.got?.length && <p className="noted">You write this in your notebook.</p>}</div>
      <div className="pcscreen" role="region" aria-label="Screen of the computer" tabIndex={0}><pre>{pc.on && run.picture ? run.screen.join('\n') : pc.on ? 'No signal' : 'The screen is dark.'}</pre>{pc.on && run.lamp && <p><i className={`lamp ${run.lamp}`} /> On the board the lamp marked {run.lamp} is lit.</p>}</div>
    </div>
    <div className="benchdo">
      {now && <div className="nowcard" role="region" aria-label="What to do now"><p className="qlabel">Do this now</p><h3>{now.text}</h3><p>{now.why}</p><p className="fine">The button for it has a gold edge. You can also click the thing in the picture.</p></div>}
      {children}
      <Row title="Outside"><B k="do:power" does={() => go({ do: 'power' })}>{pc.on ? 'Switch it off' : 'Press the power button'}</B><B k="do:mains" does={() => go({ do: 'mains' })}>{pc.mains ? 'Pull out the mains plug' : 'Put the mains plug in'}</B><B k="do:panel" does={() => go({ do: 'panel' })}>{pc.panel ? 'Take off the side panel' : 'Put the side panel on'}</B><B k="do:strap" on={pc.strap} does={() => go({ do: 'strap' })}>{pc.strap ? 'Wrist strap: on' : 'Wrist strap: off'}</B><B k="do:psu" does={() => go({ do: 'psu' })}>Flip the switch at the back</B><B k="video:card" does={() => go({ do: 'video', to: 'card' })}>Plug the screen into the graphics card</B><B k="video:board" does={() => go({ do: 'video', to: 'board' })}>Plug the screen into the board</B>{(at === POWER || at === LATER) && <B k="do:socket" does={() => go({ do: 'socket' })}>Use another socket in the wall</B>}</Row>
      {(at >= POWER) && <Row title={pc.on ? 'While it runs' : 'While it runs (it is off now)'}>
        {(at === POWER || at === LATER) && <button onClick={() => go({ do: 'chart' })}>Draw the chart, so that it works hard</button>}
        {at === DISCS && <button onClick={() => send({ act: 'log' })}>Read the engine’s own log</button>}
        {at === RESCUE && <button onClick={() => go({ do: 'copy' })}>Copy the counting to the rescue stick (15 minutes)</button>}
        {at === RESCUE && a.state !== 'none' && <button onClick={() => go({ do: 'mirror' })}>Let it copy one disc to the other (2 hours)</button>}
      </Row>}
      {(at === DISCS || at === RESCUE) && <Row title="Ask a disc about its health">{hdds.map((h) => <button key={h} onClick={() => go({ do: 'health', disc: h })}>{PARTS[h].name}</button>)}{at === DISCS && <button onClick={() => send({ act: 'read' })}>Read the end of disc 2 with the small adapter</button>}</Row>}
      {pc.panel ? <p className="fine">The side panel is on. The parts are behind it.</p> : <>
        {held ? <Row title={`${PARTS[held].name}: where does it go?`}>{all(SLOTS).filter((s) => !pc.in[s]).map((s) => <B key={s} k={`into:${s}`} does={() => go({ do: 'put', part: held, slot: s })}>{SLOTS[s].name}</B>)}<B k="down" does={() => lift(held)}>Put it back on the mat</B></Row>
          : loose.length > 0 && <Row title="On the mat">{loose.map((p) => <B key={p} k={`lift:${p}`} does={() => lift(p)}>{PARTS[p].name}</B>)}</Row>}
        <Row title="In the computer">{used.map((s) => <B key={s} k={`sel:${s}`} on={sel === s} does={() => choose(s)}>{`${PARTS[pc.in[s]!].name}${SLOTS[s].kind === 'ram' ? ` (${s.toUpperCase()})` : ''}`}</B>)}</Row>
        {sel && pc.in[sel] && <Row title={`${PARTS[pc.in[sel]!].name}: what do you do?`}><button onClick={() => go({ do: 'look', slot: sel })}>Look closely</button><button onClick={() => go({ do: 'push', slot: sel })}>Press it in</button><B k={`take:${sel}`} does={() => go({ do: 'take', slot: sel })}>Take it out</B></Row>}
        <Row title="Plugs and paste">{all(CABLES).filter((k: CableId) => !k.startsWith('sata') || (hdds.length > 0 && !pc.sealed)).map((k) => <B key={k} k={`cable:${k}`} does={() => go({ do: 'cable', cable: k })}>{CABLES[k].name}</B>)}<B k="do:paste" does={() => go({ do: 'paste' })}>Thermal paste</B></Row>
      </>}
      <details className="manual"><summary>The board’s manual</summary><dl className="how">{manual.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></details>
    </div>
  </div>;
}

/** Case 007 for the screens. */
export const clockmaker = {
  ...rules, id: rules.ID, faults: FAULTS, Bench: PcBench, tests: '1201-5.1', early: ['bryony'],
  first: ['Everything is on the table in front of you. Do one thing at a time.', 'It is dark and silent. Before you change anything, see for yourself what it does.', 'The same darkness as before. See for yourself first.', 'Start it, and let it draw the chart.', 'It is off. Start it, and it will tell you what it knows.', 'It is off, so the clicking has stopped for now. Think before you start it.', '', 'It belongs to the harbour office, and nobody there knows anything about it. Begin at the beginning.'],
  ready: { [rules.BUILD]: 'It is running. You built this.', [rules.DISCS]: 'You have learned what you can here.', [RESCUE]: 'Three copies, in two places. That will do.' },
  known: [{ from: 0, name: 'Ansel Thorne', is: 'Clockmaker. He built the engine. He died in March, at 91.' }, { from: rules.DEED, name: 'Meridian Harbour', is: 'The company that is building at the harbour wall.' }],
  back: { [RESCUE]: 'Begin this evening again' }, again: { button: 'Take another strange computer', offer: 'Another computer with another fault is waiting, if you want to try again.' }, rebuilt: 'The new one is about a computer that you repair yourself.',
  opening: (at: number, m: rules.More) => (at === LATER && m.bare.length ? `Before you go, Bryony calls. A part that you once held without the wrist strap has begun to fail: ${low(PARTS[m.bare[0] as PartId].name)}. She is paying for a new one. Nobody saw a spark. Nobody ever does.` : ''),
  careful: (m: rules.More) => (m.pc.bare.length ? 'You worked without the wrist strap this time. Nothing happened that you could see. That is the trouble with it: a small spark can hurt a part, and it fails weeks later.' : ''),
} as unknown as Play;
