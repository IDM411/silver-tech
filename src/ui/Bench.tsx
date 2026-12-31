import { useState } from 'react';
import type { DriveId, Firmware } from '../sim/machine';
import { clockAt } from '../sim/time';
import { useGame } from './ctx';
import { Shell } from './Shell';
import { Words } from './Words';

const HIT: Record<string, [number, number, number, number]> = {
  seam: [392, 60, 14, 420], usbport: [34, 128, 34, 74], cpu: [150, 110, 84, 84], ram: [252, 96, 44, 112], battery: [130, 226, 40, 40], cable: [212, 262, 74, 44], drive: [270, 306, 112, 66], psu: [96, 396, 190, 76],
};
function Tower({ part, pick }: { part: string; pick: (id: string) => void }) {
  const { c, s } = useGame();
  const m = s.machine;
  return (
    <svg className="tower" viewBox="0 0 440 520" role="group" aria-label={m.open ? 'The workstation with its side panel off' : 'The workstation, closed'}>
      <rect x="20" y="20" width="390" height="480" rx="8" fill="#4a504e" /><rect x="76" y="34" width="320" height="452" fill={m.open ? '#15191a' : '#5b6260'} />
      <rect x="20" y="20" width="50" height="480" rx="8" fill="#3a403e" />
      <circle cx="45" cy="70" r="13" fill="#2a2f2d" stroke={m.screen !== 'off' ? '#f3e7c2' : '#6f7775'} strokeWidth="3" />
      <rect x="38" y="134" width="13" height="26" fill="#0d0f0f" stroke="#828a87" strokeWidth="2" /><rect x="38" y="168" width="13" height="26" fill="#8f8a7a" stroke="#828a87" strokeWidth="2" />
      {m.usb && <g><rect x="-2" y="138" width="42" height="18" fill="#a3283a" /><text x="3" y="151" fontSize="10" fill="#fff">REC</text></g>}
      {m.open ? <g>
        <rect x="92" y="52" width="216" height="318" fill="#1d4636" /><path d="M104 70h30M104 82h40M110 210h180M200 214v60M150 268v80M300 90v220" stroke="#3c7a5f" strokeWidth="2" fill="none" />
        <circle cx="192" cy="152" r="41" fill="#a2a9a6" /><circle cx="192" cy="152" r="34" fill="#23282a" />
        <g className={m.screen !== 'off' ? 'fan' : ''} style={{ transformOrigin: '192px 152px' }}>{[0, 60, 120, 180, 240, 300].map((r) => <path key={r} d="M192 152q8-20 24-24q-4 20-24 24" fill="#59615f" transform={`rotate(${r} 192 152)`} />)}</g>
        {[258, 280].map((x) => <g key={x}><rect x={x} y="98" width="13" height="108" fill="#2c6a51" /><path d={`M${x + 6} 106v92`} stroke="#0f1413" strokeWidth="7" strokeDasharray="12 5" /></g>)}
        <circle cx="150" cy="246" r="18" fill="#c9cecb" /><circle cx="150" cy="246" r="13" fill="none" stroke="#8c9490" /><text x="150" y="250" textAnchor="middle" fontSize="10" fill="#333">3V</text>
        <rect x="204" y="276" width="22" height="22" fill="#0e1110" />
        <path d="M216 288c30 10 40 10 62 34" stroke="#b8313f" strokeWidth="6" fill="none" strokeDasharray={m.bay ? undefined : '6 5'} />
        <rect x="268" y="304" width="116" height="70" fill="#2a2f2e" stroke="#6f7775" />
        {m.bay ? <g><rect x="276" y="311" width="100" height="56" fill={m.bay === 'original' ? '#aab0ad' : '#ccb27a'} /><text x="326" y="336" textAnchor="middle" fontSize="13" fill="#1b1d1c">Halden S4</text><text x="326" y="354" textAnchor="middle" fontSize="12" fill="#1b1d1c">{m.bay === 'original' ? 'original' : 'clone'}</text></g> : <text x="326" y="344" textAnchor="middle" fontSize="13" fill="#c9cecb">empty bay</text>}
        <rect x="92" y="392" width="200" height="84" fill="#6a716e" /><circle cx="146" cy="434" r="32" fill="#23282a" /><path d="M118 434h56M146 406v56M126 414l40 40M166 414l-40 40" stroke="#6a716e" strokeWidth="3" /><text x="236" y="438" textAnchor="middle" fontSize="13" fill="#111">450 W</text>
      </g> : <g><path d="M396 34v452" stroke="#c9c4b2" strokeWidth="4" opacity=".7" /><circle cx="386" cy="60" r="5" fill="#8b938f" /><circle cx="386" cy="462" r="5" fill="#8b938f" /><rect x="110" y="410" width="126" height="44" fill="#e9dcc0" /><text x="120" y="429" fontSize="12" fill="#222">COURIER-WS14</text><text x="120" y="445" fontSize="11" fill="#555">Corvane T40</text></g>}
      {m.plugged && <path d="M410 440c26 0 14 40 30 40" stroke="#111" strokeWidth="8" fill="none" />}
      {c.parts.filter((p) => p.outside || m.open).map((p) => { const [x, y, w, h] = HIT[p.id]; return (
        <g key={p.id} data-g={`part:${p.id}`} className={`hit ${part === p.id ? 'on' : ''}`} role="button" tabIndex={0} aria-label={p.name} aria-pressed={part === p.id} onClick={() => pick(p.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(p.id); } }}>
          <rect x={x} y={y} width={w} height={h} rx="5" /><title>{p.name}</title></g>); })}
    </svg>
  );
}

const PAGES = [['main', 'Main'], ['storage', 'Storage'], ['boot', 'Boot'], ['security', 'Security'], ['log', 'Event log']] as const;
function Setup() {
  const { c, s, act, clock } = useGame();
  const [page, setPage] = useState('');
  const m = s.machine;
  const e = m.edit ?? m.fw;
  const slow = clockAt(c, s.minutes - 60);
  const see = (p: string) => { setPage(p); act({ type: 'firmware', page: p }); };
  const set = (x: Partial<Firmware>) => act({ type: 'firmwareSet', set: x });
  const pick = (label: string, value: string, options: [string, string, Partial<Firmware>][], locked?: string) => (
    <div className="field"><span id={`f-${label}`}>{label}</span><div role="group" aria-labelledby={`f-${label}`}>{options.map(([v, name, x]) => <button key={v} data-g={`mode:${v}`} disabled={!!locked && v !== value} aria-pressed={v === value} onClick={() => set(x)}>{name}</button>)}</div>{locked && <small>{locked}</small>}</div>
  );
  return (
    <div className="setup">
      <div className="setuptabs" role="group" aria-label="Setup pages">{PAGES.map(([id, n]) => <button key={id} data-g={`page:${id}`} aria-pressed={page === id} onClick={() => see(id)}>{n}</button>)}</div>
      <div className="setupbody" tabIndex={0} role="region" aria-label="Setup page">
        {!page && <p>Corvane T40 Setup. Choose a page.</p>}
        {page === 'main' && <><dl><dt>Model</dt><dd>Corvane T40</dd><dt>Firmware</dt><dd>1.17</dd><dt>Memory</dt><dd>16384 MB DDR4</dd><dt>Processor temperature</dt><dd>34 °C</dd><dt>System date</dt><dd>{slow.day} {slow.date} 2026</dd><dt>System time</dt><dd>{slow.time}</dd></dl><p className="aside">The clock on our wall reads {clock.split(' ')[1]}. It is kept right by a time server.</p></>}
        {page === 'storage' && <dl><dt>SATA port 0</dt><dd>{m.bay ? `Halden S4 500GB, ${m.bay === 'original' ? 'HS4K22107731' : 'HS4K26190044'}` : 'Not detected'}</dd><dt>SATA port 1</dt><dd>Not detected</dd><dt>SMART status</dt><dd>{m.bay ? 'OK' : 'None'}</dd></dl>}
        {page === 'boot' && <>{pick('Boot mode', e.mode, [['uefi', 'UEFI', { mode: 'uefi' }], ['legacy', 'Legacy', { mode: 'legacy' }]])}
          {pick('First device', e.first, [['usb', 'USB storage', { first: 'usb' }], ['sata', 'Internal drive', { first: 'sata' }]])}
          <p className="aside">Factory defaults: UEFI mode, Secure Boot enabled, internal drive first.</p></>}
        {page === 'security' && <>{pick('Secure Boot', e.secureBoot ? 'on' : 'off', [['on', 'Enabled', { secureBoot: true }], ['off', 'Disabled', { secureBoot: false }]], e.mode === 'legacy' ? 'Not available in legacy mode.' : undefined)}
          <dl><dt>Administrator password</dt><dd>Not set</dd><dt>Power-on password</dt><dd>Not set</dd><dt>Case intrusion</dt><dd>None recorded before today</dd></dl></>}
        {page === 'log' && <div className="scroll"><table><thead><tr><th>No.</th><th>Time</th><th>Event</th></tr></thead><tbody>
          {c.firmwareLog.map((l) => <tr key={l.seq}><td>{l.seq}</td><td>{l.time}</td><td>{l.text}</td></tr>)}
          {m.log.map((l, i) => { const t = clockAt(c, l.minutes - 60); return <tr key={i} className="ours"><td>{418 + i}</td><td>{t.day} {t.date} {t.time}</td><td>{l.text} (our bench)</td></tr>; })}
        </tbody></table></div>}
      </div>
      <div className="setupend"><button data-g="save" onClick={() => act({ type: 'firmwareExit', save: true })}>Save and power off</button><button data-g="discard" onClick={() => act({ type: 'firmwareExit', save: false })}>Discard and power off</button></div>
    </div>
  );
}
function Monitor() {
  const { c, s } = useGame();
  const m = s.machine;
  if (m.screen === 'setup') return <Setup />;
  if (m.screen === 'winre') return <Shell kind="winre" />;
  if (m.screen === 'off') return <div className="dark"><p>{m.plugged ? 'No signal. The machine is off.' : 'No signal. The power lead is out.'}</p></div>;
  if (m.screen === 'nodevice') return <div className="post"><pre>{`Corvane T40    Firmware 1.17\n16384 MB memory OK\n\n`}<b>No bootable device found.</b>{`\n\nPress F2 for Setup.`}</pre></div>;
  if (m.screen === 'bcderror') return <div className="blue"><h3>Recovery</h3><p>Your PC needs to be repaired</p><p>The Boot Configuration Data for your PC is missing or contains errors.</p><p>File: \EFI\Microsoft\Boot\BCD<br />Error code: 0xc000000f</p><p>You'll need to use recovery tools. If you don't have any installation media, contact your PC administrator.</p></div>;
  return <div className="lock"><p className="big">{clockAt(c, s.minutes - 60).time}</p><p>Friday 13 November</p><p className="user">Tamsin Orrell</p><p>Windows has started.</p></div>;
}

function Drive({ d }: { d: DriveId }) {
  const { s, act } = useGame();
  const m = s.machine;
  const dock = m.dock.find((x) => x.drive === d);
  const where = m.bay === d ? 'bay' : dock ? 'dock' : 'shelf';
  const move = (to: 'bay' | 'dock' | 'shelf', blocker?: boolean) => act({ type: 'move', drive: d, to, blocker });
  return (
    <div className="drive">
      <h3>{d === 'original' ? 'Original drive' : m.clone.written ? 'Clone' : 'Spare drive, blank'}</h3>
      <p>{where === 'bay' ? 'In the workstation' : where === 'dock' ? `In the bench dock as ${d === 'original' ? '/dev/sdb' : '/dev/sdc'}${d === 'original' ? (dock!.blocker ? ', through the write blocker' : ', with no write blocker') : ''}` : 'On the shelf'}{d === 'original' && m.original.altered ? '. Altered since we received it' : ''}</p>
      <div className="row">
        {where !== 'bay' && <button data-g={d === 'clone' ? 'fit-clone' : undefined} onClick={() => move('bay')}>Fit in workstation</button>}
        {where !== 'dock' && d === 'original' && <><button data-g="dock-blocker" onClick={() => move('dock', true)}>Dock through write blocker</button><button onClick={() => move('dock', false)}>Dock directly</button></>}
        {where !== 'dock' && d === 'clone' && <button data-g="dock-clone" onClick={() => move('dock')}>Dock at the bench</button>}
        {where !== 'shelf' && <button onClick={() => move('shelf')}>{where === 'bay' ? 'Take out' : 'Undock'}</button>}
      </div>
    </div>
  );
}

export function Bench() {
  const { c, s, act, go } = useGame();
  const [part, setPart] = useState('');
  const m = s.machine;
  const p = c.parts.find((x) => x.id === part && (x.outside || m.open));
  const pick = (id: string) => { setPart(id); act({ type: 'inspect', part: id }); };
  const bench = (d: 'plug' | 'unplug' | 'strap' | 'open' | 'close' | 'powerOff' | 'usb') => act({ type: 'bench', do: d });
  return (
    <div className="bench">
      <h1>Workstation bench</h1>
      <div className="benchgrid">
        <section className="machine">
          <div className="row switches">
            <button data-g="plug" aria-pressed={m.plugged} onClick={() => bench(m.plugged ? 'unplug' : 'plug')}>{m.plugged ? 'Disconnect power lead' : 'Connect power lead'}</button>
            <button data-g="strap" aria-pressed={m.strap} onClick={() => bench('strap')}>{m.strap ? 'Take off wrist strap' : 'Wear wrist strap'}</button>
            <button data-g="panel" aria-pressed={m.open} onClick={() => bench(m.open ? 'close' : 'open')}>{m.open ? 'Replace side panel' : 'Remove side panel'}</button>
          </div>
          <Tower part={part} pick={pick} />
          <div className="partnote" aria-live="polite">
            {p ? <><h2>{p.name}</h2><p>{p.id === 'drive' && m.bay !== 'original' ? (m.bay ? 'The spare drive, carrying a copy of the original.' : 'The bay is empty.') : <Words>{p.look}</Words>}</p>
              {p.test && (s.obs.includes(`tested.${p.id}`) ? <p className="result">{p.test.result}</p> : <button data-g={`test:${p.id}`} onClick={() => act({ type: 'test', part: p.id })}>{p.test.label}</button>)}</>
              : <p>{m.open ? 'Choose a part to look at it.' : 'Look over the outside first. The seam and the front ports are worth a glance.'}</p>}
          </div>
        </section>
        <section className="monitorcol">
          <div className="monitor"><Monitor /></div>
          <div className="row switches">
            <button data-g="power" className="primary" onClick={() => act({ type: 'power', key: 'none' })}>{m.screen === 'off' ? 'Power on' : 'Restart'}</button>
            <button data-g="setup" onClick={() => act({ type: 'power', key: 'setup' })}>Power on into Setup (F2)</button>
            <button disabled={m.screen === 'off'} onClick={() => bench('powerOff')}>Power off</button>
            <button data-g="usb" aria-pressed={m.usb} onClick={() => bench('usb')}>{m.usb ? 'Pull out recovery stick' : 'Insert recovery stick'}</button>
          </div>
          <div className="drives"><Drive d="original" /><Drive d="clone" /></div>
          {m.dock.length > 0 && <p>A drive is docked. <button className="link" onClick={() => go('terminal')}>Go to the bench terminal</button></p>}
        </section>
      </div>
    </div>
  );
}
