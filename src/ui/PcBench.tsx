import { useCallback, useEffect, useRef, useState } from 'react';
import { act, CABLES, isCable, isPart, isSlot, PARTS, runs, SLOTS, slotOf, wants, type Call, type CableId, type Do, type PartId, type Pc, type SlotId } from '../sim/pc';
import { scene, type Scene3 } from './PcScene';
import { sfx } from './sound';

const NAME: Record<string, string> = { 'do:panel': 'Side panel', 'do:power': 'Power button', 'do:psu': 'Switch on the power supply', 'do:mains': 'Mains plug', 'do:strap': 'Wrist strap' };
const nameOf = (id: string) => { const [k, v] = id.split(':'); return k === 'part' && isPart(v) ? PARTS[v].name : k === 'slot' && isSlot(v) ? SLOTS[v].name : k === 'cable' && isCable(v) ? CABLES[v].name : NAME[id] ?? ''; };
const all = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];

/** A computer to open, take apart, put together and switch on. Everything in the picture can also be done with the buttons below it. */
export function PcBench({ call, work, solved }: { call: Call; work: (ok: boolean) => void; solved: boolean }) {
  const [pc, setPc] = useState<Pc>(call.start);
  const [held, setHeld] = useState<PartId | null>(null);
  const [say, setSay] = useState<{ t: string; bad?: boolean }>({ t: call.id === 'build' ? 'Start by taking off the side panel. Click it, or use the buttons below the picture.' : 'Try it first: press the power button and look at what it does.' });
  const [tell, setTell] = useState('');
  const [over, setOver] = useState('');
  const [hint, setHint] = useState(false);
  const [flat, setFlat] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), three = useRef<Scene3 | null>(null);

  const doing = (a: Do, from = pc) => {
    const r = act(from, a);
    if (r.no) { setSay({ t: r.no, bad: true }); work(false); return; }
    setPc(r.pc); if (r.say) setSay({ t: r.say });
    if (a.do === 'put' || a.do === 'take') setHeld(null);
    if (a.do !== 'power') { sfx(a.do === 'panel' ? 'panel' : a.do === 'put' || a.do === 'take' || a.do === 'mains' || a.do === 'push' ? 'clunk' : 'click'); if (!r.pc.on) setTell(''); return; }
    if (from.on) { sfx('click'); setTell(''); return; }
    const x = runs(from), more = x.good ? wants(from) : '';
    setTell(more || x.tell); setSay({ t: more || x.tell, bad: !x.good || !!more });
    sfx(x.good ? 'start' : x.fans ? 'hum' : 'click');
    if (x.good && !more) work(true);
    // Somebody who looks for a fault has to see it first. Somebody who builds should be ready before the button is pressed.
    else if (call.id === 'build') work(false);
  };
  const pick = (id: string) => {
    const [k, v] = id.split(':');
    if (k === 'lift' && isPart(v)) { setHeld(v); setSay({ t: PARTS[v].look }); return; }
    if (k === 'do') { doing({ do: v as 'panel' }); return; }
    if (k === 'cable' && isCable(v)) { doing({ do: 'cable', cable: v }); return; }
    const spot = k === 'slot' && isSlot(v) ? v : k === 'part' && isPart(v) ? slotOf(pc, v) : undefined;
    if (held && spot) { doing({ do: 'put', part: held, slot: spot }); return; }
    if (k === 'part' && isPart(v) && !spot) { const drop = held === v; setHeld(drop ? null : v); setSay({ t: drop ? 'You put it back on the mat.' : `${PARTS[v].look} Now click the place where it goes.` }); sfx('page'); return; }
    if (spot && pc.in[spot]) { const part = pc.in[spot]!; if (pc.loose.includes(spot)) setSay({ t: `${PARTS[part].name}. Look closely: it sits a little higher than it should. Use “Press it in” below.` }); else setSay({ t: `${PARTS[part].name}. ${PARTS[part].look}` }); return; }
    if (spot) setSay({ t: `${SLOTS[spot].name}. It is empty.` });
  };
  const live = useRef({ pick, drop: (_: PartId, __: string) => {} });
  live.current = { pick, drop: (part, id) => { const [k, v] = id.split(':'); const spot = k === 'slot' && isSlot(v) ? v : k === 'part' && isPart(v) ? slotOf(pc, v) : undefined; if (spot) doing({ do: 'put', part, slot: spot }); else { setHeld(null); setSay({ t: 'You put it back on the mat.' }); } } };
  useEffect(() => {
    const s = scene(canvas.current!, { pick: (id) => live.current.pick(id), drop: (a, b) => live.current.drop(a, b), hover: (id) => setOver(id ? nameOf(id) : '') });
    if (!s) { setFlat(true); return; } three.current = s; return () => { s.dispose(); three.current = null; };
  }, []);
  useEffect(() => { three.current?.draw(pc, held); }, [pc, held]);

  const run = runs(pc), loose = all(PARTS).filter((p) => !slotOf(pc, p) && (call.id === 'build' || call.start.in && !['cpu1700', 'ram4'].includes(p))), used = all(SLOTS).filter((s) => pc.in[s]);
  const Row = useCallback(({ title, children }: { title: string; children: React.ReactNode }) => <div className="pcrow"><h3>{title}</h3><div className="picks">{children}</div></div>, []);
  const show = pc.on ? run : pc.mains && tell && run.picture ? run : null;
  return <>
    <p className="ticket"><b>{call.who}.</b> {call.ask}</p>
    <div className="pcstage">
      <canvas ref={canvas} className="pc3d" hidden={flat} aria-label="The computer on the bench. The buttons below do everything that you can do in this picture." role="img" />
      {flat && <p className="qnote">This browser cannot show the three-dimensional picture. The buttons below do everything.</p>}
      {!flat && <span className="pcname" aria-hidden="true">{over || (held ? `In your hand: ${PARTS[held].name}` : 'Drag to turn it')}</span>}
      {!flat && <div className="pcviews" role="group" aria-label="View"><button onClick={() => three.current?.view('all')}>Whole bench</button><button onClick={() => three.current?.view('board')}>The board</button><button onClick={() => three.current?.view('back')}>The back</button><button aria-label="Closer" onClick={() => three.current?.zoom(0.8)}>+</button><button aria-label="Further away" onClick={() => three.current?.zoom(1.25)}>−</button></div>}
    </div>
    <div className={`pcsay ${say.bad ? 'bad' : ''}`} role="status">{say.t}</div>
    <div className="pcscreen" role="region" aria-label="Screen of the computer"><pre>{show?.picture ? show.screen.join('\n') : 'No signal'}</pre>{pc.on && run.lamp && <p><i className={`lamp ${run.lamp}`} /> On the board the lamp marked {run.lamp} is lit.</p>}</div>
    <Row title="Power and case"><button className={solved ? '' : 'primary'} onClick={() => doing({ do: 'power' })}>{pc.on ? 'Switch it off' : 'Press the power button'}</button><button aria-pressed={pc.mains} onClick={() => doing({ do: 'mains' })}>{pc.mains ? 'Pull out the mains plug' : 'Plug it into the wall'}</button><button aria-pressed={pc.psu} onClick={() => doing({ do: 'psu' })}>{`Switch at the back: ${pc.psu ? 'on' : 'off'}`}</button><button aria-pressed={!pc.panel} onClick={() => doing({ do: 'panel' })}>{pc.panel ? 'Take off the side panel' : 'Put the side panel on'}</button><button aria-pressed={pc.strap} onClick={() => doing({ do: 'strap' })}>{pc.strap ? 'Take off the wrist strap' : 'Put on the wrist strap'}</button></Row>
    {!pc.panel && <>
      {held ? <Row title={`${PARTS[held].name}: where does it go?`}>{all(SLOTS).filter((s) => !pc.in[s]).map((s) => <button key={s} onClick={() => doing({ do: 'put', part: held, slot: s })}>{SLOTS[s].name}</button>)}<button className="link" onClick={() => pick(`part:${held}`)}>Put it back on the mat</button></Row>
        : loose.length > 0 && <Row title="On the mat">{loose.map((p) => <button key={p} onClick={() => pick(`part:${p}`)}>{PARTS[p].name}</button>)}</Row>}
      <Row title="Plugs and paste">{all(CABLES).map((k: CableId) => <button key={k} aria-pressed={pc.cables.includes(k)} onClick={() => doing({ do: 'cable', cable: k })}>{`${CABLES[k].name}: ${pc.cables.includes(k) ? 'in' : 'out'}`}</button>)}<button aria-pressed={pc.paste} onClick={() => doing({ do: 'paste' })}>{pc.in.cooler ? 'Look at the paste' : pc.paste ? 'Wipe off the thermal paste' : 'Put thermal paste on the processor'}</button></Row>
      {used.length > 0 && <div className="pcrow"><h3>In the computer</h3><ul className="fitted">{used.map((s: SlotId) => <li key={s}><span><b>{PARTS[pc.in[s]!].name}</b><small>{SLOTS[s].name}{pc.loose.includes(s) ? '. It sits a little high' : ''}</small></span><button aria-label={`Press in: ${PARTS[pc.in[s]!].name}`} onClick={() => doing({ do: 'push', slot: s })}>Press it in</button><button aria-label={`Take out: ${PARTS[pc.in[s]!].name}`} onClick={() => doing({ do: 'take', slot: s })}>Take it out</button></li>)}</ul></div>}
    </>}
    <details className="manual"><summary>The board's manual</summary><dl className="how"><div><dt>Processor</dt><dd>Socket AM5.</dd></div><div><dt>Memory</dt><dd>DDR5, long sticks (DIMM). With two sticks, use slots A2 and B2.</dd></div><div><dt>Power</dt><dd>Two plugs go into the board: a wide one with 24 pins, and one with 8 pins in the corner for the processor. A graphics card may need a third.</dd></div><div><dt>Four small lamps</dt><dd>When it starts, they light up one after the other. If one stays lit, look there: CPU is the processor, DRAM the memory, VGA the graphics card, BOOT the drive.</dd></div></dl></details>
    {!solved && (hint ? <p className="qnote" role="status">{call.hint}</p> : <button className="link" onClick={() => { setHint(true); work(false); }}>I am stuck. Give me a hint</button>)}
    {solved && call.was && <p className="qnote"><b>What it was.</b> {call.was}</p>}
  </>;
}
