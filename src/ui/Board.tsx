import { useEffect, useMemo, useState } from 'react';
import { Background, ConnectionMode, Controls, Handle, Position, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, type Connection, type Edge, type Node, type NodeProps } from '@xyflow/react';
import { isRootCause, offered, theoryStatus } from '../engine/engine';
import type { Relation } from '../engine/types';
import { standing, useGame } from './ctx';

type Card = Node<{ title: string; label: string; tone: string; drop: () => void }, 'evidence' | 'theory'>;
const EvidenceCard = ({ data }: NodeProps<Card>) => (
  <div className="ecard"><Handle type="source" position={Position.Bottom} id="s" /><button className="x nodrag" onClick={data.drop} aria-label={`Take ${data.title} off the board`}>×</button><b>{data.title}</b><span className={`tag ${data.tone}`}>{data.label}</span></div>);
const TheoryCard = ({ data }: NodeProps<Card>) => (
  <div className={`tcard ${data.tone}`}><Handle type="target" position={Position.Top} id="t" /><button className="x nodrag" onClick={data.drop} aria-label="Take this theory off the board">×</button><b>{data.title}</b><span className={`tag ${data.tone}`}>{data.label}</span></div>);
const types = { evidence: EvidenceCard, theory: TheoryCard };
const COL = { holds: { supports: '#7fb08d', contradicts: '#d8596a' }, fits: { supports: '#d99a3c', contradicts: '#d99a3c' } };

function Canvas() {
  const { c, s, act, places, setPlaces, focus } = useGame();
  const flow = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState<Card>([]);
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null);
  const [from, setFrom] = useState(focus && s.evidence.includes(focus) ? focus : '');
  const [to, setTo] = useState('');
  const theories = offered(c, s);
  const claims = c.evidence.filter((e) => e.kind === 'claim' && s.evidence.includes(e.id));
  const nameOf = (id: string) => c.theories.find((t) => t.id === id)?.statement ?? c.evidence.find((e) => e.id === id)?.title ?? id;
  const status = (id: string) => { const t = c.theories.find((x) => x.id === id)!; const st = theoryStatus(c, s, id); return isRootCause(c, s, t) ? { label: 'Root cause', tone: 'green' } : st === 'established' ? { label: 'Established', tone: 'green' } : st === 'ruledout' ? { label: 'Ruled out', tone: 'grey' } : { label: 'Hypothesis', tone: 'amber' }; };

  const spot = (kind: 'e' | 't', p: typeof places) => {
    const n = Object.keys(p).filter((id) => (c.theories.some((t) => t.id === id) ? 't' : 'e') === kind).length;
    return kind === 'e' ? { x: 30 + (n % 5) * 215, y: 30 + Math.floor(n / 5) * 120 + (n % 2) * 16 } : { x: 40 + (n % 4) * 270, y: 330 + Math.floor(n / 4) * 160 };
  };
  const put = (ids: string[], at?: { x: number; y: number }) => {
    const p = { ...places };
    for (const id of ids) if (!p[id]) p[id] = at ?? spot(c.theories.some((t) => t.id === id) ? 't' : 'e', p);
    setPlaces(p);
  };
  const drop = (id: string) => { const p = { ...places }; delete p[id]; setPlaces(p); if (s.pins.includes(id)) act({ type: 'unpin', theory: id }); else s.ties.filter((t) => t.from === id || t.to === id).forEach((t) => act({ type: 'untie', from: t.from, to: t.to })); };

  useEffect(() => {
    setNodes((old) => Object.entries(places).flatMap(([id, position]): Card[] => {
      const prev = old.find((n) => n.id === id);
      const e = c.evidence.find((x) => x.id === id);
      if (e) { if (!s.evidence.includes(id)) return []; const st = standing(c, s, e); return [{ ...prev, id, type: 'evidence', position, data: { title: e.title, ...st, drop: () => drop(id) } }]; }
      const t = c.theories.find((x) => x.id === id);
      return t ? [{ ...prev, id, type: 'theory', position, data: { title: t.statement, ...status(id), drop: () => drop(id) } }] : [];
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places, s.ties, s.evidence, s.obs, s.pins]);

  const edges = useMemo<Edge[]>(() => s.ties.filter((t) => places[t.from] && places[t.to]).map((t) => ({
    id: `${t.from}>${t.to}`, source: t.from, target: t.to, label: t.verdict === 'fits' ? 'fits' : t.rel, type: 'straight',
    style: { stroke: COL[t.verdict][t.rel], strokeWidth: 3, strokeDasharray: t.verdict === 'fits' ? '7 5' : undefined }, labelStyle: { fill: '#f1e7cf', fontSize: 13 }, labelBgStyle: { fill: '#2a1c12' },
  })), [s.ties, places]);
  const tie = (f: string, t: string, rel: Relation) => { put([f, t]); act({ type: 'tie', from: f, to: t, rel }); setPending(null); };
  const connect = (x: Connection) => { if (x.source && x.target && x.source !== x.target) setPending(c.theories.some((t) => t.id === x.source) ? { from: x.target, to: x.source } : { from: x.source, to: x.target }); };

  return (
    <div className="boardview">
      <h1>Evidence board</h1>
      <p className="intro">Put cards on the cork, then pull a thread from a piece of evidence to a theory, or to something a witness said. Say whether it supports or contradicts. The form below the board does the same job.</p>
      <div className="boardgrid">
        <aside className="tray">
          <h2>Theories</h2>
          {!theories.length && <p>None yet. Theories suggest themselves as evidence comes in.</p>}
          <ul>{theories.map((t) => <li key={t.id}><button draggable aria-pressed={!!places[t.id]} onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)} onClick={() => { if (places[t.id]) drop(t.id); else { put([t.id]); act({ type: 'pin', theory: t.id }); } }}>{t.statement}</button></li>)}</ul>
          <h2>Evidence</h2>
          <ul>{s.evidence.map((id) => <li key={id}><button draggable aria-pressed={!!places[id]} onDragStart={(e) => e.dataTransfer.setData('text/plain', id)} onClick={() => (places[id] ? drop(id) : put([id]))}>{nameOf(id)}</button></li>)}</ul>
        </aside>
        <div className="cork" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); const isT = c.theories.some((t) => t.id === id); if (!isT && !s.evidence.includes(id)) return; put([id], flow.screenToFlowPosition({ x: e.clientX - 90, y: e.clientY - 30 })); if (isT) act({ type: 'pin', theory: id }); }}>
          <ReactFlow nodes={nodes} edges={edges} nodeTypes={types} onNodesChange={onNodesChange} onConnect={connect} connectionMode={ConnectionMode.Loose} onNodeDragStop={(_, n) => setPlaces({ ...places, [n.id]: n.position })} fitView fitViewOptions={{ maxZoom: 1, padding: 0.12 }} minZoom={0.3} deleteKeyCode={null} connectionRadius={60} proOptions={{ hideAttribution: false }}>
            <Background color="#7b5732" gap={22} size={2} /><Controls showInteractive={false} />
          </ReactFlow>
          {!Object.keys(places).length && <p className="corknote">The cork is bare. Choose a theory and some evidence from the list.</p>}
          {pending && <div className="ask" role="dialog" aria-label="What does this thread mean?"><p><b>{nameOf(pending.from)}</b></p><div className="row"><button autoFocus onClick={() => tie(pending.from, pending.to, 'supports')}>supports</button><button onClick={() => tie(pending.from, pending.to, 'contradicts')}>contradicts</button><button className="link" onClick={() => setPending(null)}>Cancel</button></div><p><b>{nameOf(pending.to)}</b></p></div>}
        </div>
      </div>
      <section className="tieform" data-g="tieform">
        <h2>Tie a thread</h2>
        <div className="row">
          <label>Evidence<select value={from} onChange={(e) => setFrom(e.target.value)}><option value="">Choose</option>{s.evidence.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}</select></label>
          <label>Theory or claim<select value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose</option><optgroup label="Theories">{theories.map((t) => <option key={t.id} value={t.id}>{t.statement}</option>)}</optgroup><optgroup label="What witnesses said">{claims.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}</optgroup></select></label>
          <button disabled={!from || !to} onClick={() => tie(from, to, 'supports')}>It supports</button><button disabled={!from || !to} onClick={() => tie(from, to, 'contradicts')}>It contradicts</button>
        </div>
        {s.ties.length > 0 && <ul className="ties">{s.ties.map((t) => <li key={t.from + t.to} className={t.verdict === 'fits' ? 'fits' : t.rel}><span><b>{nameOf(t.from)}</b> {t.verdict === 'fits' ? 'fits' : t.rel} <b>{nameOf(t.to)}</b></span><button aria-label={`Cut the thread from ${nameOf(t.from)}`} onClick={() => act({ type: 'untie', from: t.from, to: t.to })}>Cut</button></li>)}</ul>}
        {s.pins.length > 0 && <><h2>Where the theories stand</h2><dl className="standing">{s.pins.map((id) => { const t = c.theories.find((x) => x.id === id)!; const st = status(id); return <div key={id}><dt>{t.statement} <span className={`tag ${st.tone}`}>{st.label}</span></dt>{theoryStatus(c, s, id) !== 'open' && <dd>{t.settledText}</dd>}</div>; })}</dl></>}
      </section>
    </div>
  );
}
export const Board = () => <ReactFlowProvider><Canvas /></ReactFlowProvider>;
