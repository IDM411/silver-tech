import { useState } from 'react';
import { NET_COMMANDS, page } from '../sim/net';
import { useGame } from './ctx';
import { Shell } from './Shell';
import { Words } from './Words';

/** The office's computers: a web browser and a Command Prompt on each. */
export function Office() {
  const { c, s, act } = useGame();
  const n = c.net!, st = s.net!;
  // The page shown on each computer. It is whatever it was when it was opened, as in a real browser.
  const [open, setOpen] = useState<Record<string, ReturnType<typeof page>>>({});
  const p = open[st.pc], me = n.pcs.find((x) => x.id === st.pc)!;
  return (
    <div className="office">
      <h1>Office computers</h1>
      <div className="pcs" role="group" aria-label="Computers">{n.pcs.map((x) => <button key={x.id} data-g={`pc:${x.id}`} aria-pressed={x.id === st.pc} onClick={() => act({ type: 'pc', id: x.id })}>{x.name}</button>)}</div>
      <div className="split">
        <section><h2>Command Prompt</h2><Shell key={st.pc} kind="net" />
          <details open={s.difficulty !== 'apprentice'}><summary>Commands on this computer</summary><dl className="cmds">{Object.entries(NET_COMMANDS).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></details>
          <p className="fine">This is a simulation of a small part of Windows. Nothing here runs on your computer.</p></section>
        <section><h2>Web browser</h2>
          <button data-g="web" onClick={() => { setOpen({ ...open, [st.pc]: page(c, s, st.pc) }); act({ type: 'browse', pc: st.pc }); }}>Open the records website</button>
          <div className={`web is-${p ?? 'blank'}`} role="region" aria-live="polite" aria-label={`Browser on the ${me.name.toLowerCase()}`}>
            <p className="webbar">{p ? <><b>{p === 'warning' ? 'Not secure' : p === 'good' ? 'Secure' : 'No connection'}</b> https://{n.site}</> : 'No page is open'}</p>
            {p === 'good' && <div><h3>{n.page.title}</h3>{n.page.lines.map((x) => <p key={x}>{x}</p>)}</div>}
            {p === 'warning' && <div><h3>Your connection is not private</h3><p>Somebody might be trying to steal what you type on {n.site}, such as a password.</p>
              <dl><div><dt>You asked for</dt><dd>{n.site}</dd></div><div><dt>The certificate is made out to</dt><dd>{n.certificate.name}</dd></div><div><dt>Who vouches for it</dt><dd>{n.certificate.by}, which is itself</dd></div></dl></div>}
            {p === 'dead' && <div><h3>This website can't be reached</h3><p>The address of {n.site} could not be found.</p></div>}
          </div></section>
      </div>
    </div>
  );
}

const AT: Record<string, [number, number]> = { internet: [330, 42], router: [330, 138], switch: [330, 246], front: [90, 372], back: [250, 372], printer: [410, 372], box: [570, 372] };
const PORT: Record<string, string> = { router: '1', front: '2', back: '3', printer: '5', box: '7' };
const ICON: Record<string, string> = {
  internet: 'M-22 8a12 12 0 0 1 4-23a16 16 0 0 1 30-2a13 13 0 0 1 8 25z', router: 'M-28-4h56v18h-56zM-18-4v-14M18-4v-14', switch: 'M-60-12h120v26h-120z', front: 'M-22-20h44v28h-44zM-8 8h16v8h-16z', back: 'M-22-20h44v28h-44zM-8 8h16v8h-16z', printer: 'M-24-6h48v20h-48zM-14-6v-14h28v14', box: 'M-16-10h32v20h-32z',
};
/** What is joined to what. The unknown device is a question mark until its cable has been followed. */
export function NetworkMap() {
  const { c, s, act } = useGame();
  const [at, setAt] = useState('');
  const n = c.net!;
  const seen = (id: string) => s.obs.includes(`look.${id}`);
  const list = n.devices.filter((d) => (d.needs ?? []).every((o) => s.obs.includes(o)));
  const here = list.find((d) => d.id === at);
  const pick = (id: string) => { setAt(id); act({ type: 'look', device: id }); };
  return (
    <div className="split mapview">
      <section><h1>Network map</h1>
        <svg className="netmap" viewBox="0 0 660 440" role="group" aria-label="Map of the office network">
          <path className="cable" d="M330 60v52M330 158v66" />
          {['front', 'back', 'printer'].map((id) => <path key={id} className="cable" d={`M330 260L${AT[id][0]} ${AT[id][1] - 24}`} />)}
          {list.some((d) => d.id === 'box') && <path className={`cable odd ${s.net!.box ? '' : 'cut'}`} d={`M330 260L${AT.box[0]} ${AT.box[1] - 24}`} />}
          {seen('switch') && Object.entries(PORT).map(([id, k]) => { const [x, y] = AT[id], t = 0.5; return <g key={id} className="port"><circle cx={330 + (x - 330) * t} cy={id === 'router' ? 192 : 260 + (y - 24 - 260) * t} r="13" /><text x={330 + (x - 330) * t} y={(id === 'router' ? 192 : 260 + (y - 24 - 260) * t) + 5}>{k}</text></g>; })}
          {list.map((d) => { const [x, y] = AT[d.id], name = d.id === 'box' ? (seen('box') ? (s.net!.box ? 'Hidden box' : 'Unplugged') : '?') : d.short; return (
            <g key={d.id} data-g={`dev:${d.id}`} className={`dev ${at === d.id ? 'on' : ''} ${d.id === 'box' ? 'odd' : ''}`} role="button" tabIndex={0} aria-label={d.id === 'box' && !seen('box') ? '?, an unknown device on port 7' : name} aria-pressed={at === d.id} transform={`translate(${x} ${y})`} onClick={() => pick(d.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(d.id); } }}>
              <rect x="-72" y="-32" width="144" height="74" rx="8" /><path d={ICON[d.id]} /><text y="34">{name}</text></g>); })}
        </svg></section>
      <aside aria-live="polite" className="paper">
        {!here ? <p>Click anything on the map for a closer look.</p> : <>
          <h2>{here.id === 'box' && !s.net!.box ? 'The box, unplugged' : here.name}</h2><p><Words>{here.look}</Words></p>
          {here.more && (here.more.gives.every((o) => s.obs.includes(o)) ? <p>{here.more.text}</p> : <button data-g="more" onClick={() => act({ type: 'look', device: here.id, more: true })}>{here.more.label}</button>)}
          {here.id === 'box' && (s.net!.box ? <p><button data-g="unplugBox" onClick={() => act({ type: 'unplugBox' })}>Photograph it, then unplug it</button></p> : <p>It is in a sealed evidence bag.</p>)}</>}
      </aside>
    </div>
  );
}
