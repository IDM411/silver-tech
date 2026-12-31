import { useState } from 'react';
import type { FileDef } from '../engine/types';
import { find, list, volume } from '../sim/fs';
import { useGame } from './ctx';

const NAMES: Record<string, string> = { esp: 'EFI system partition', windows: 'Windows', recovery: 'Recovery' };
function View({ f }: { f: FileDef }) {
  const [heads, setHeads] = useState(false);
  const name = f.path.split('/').pop()!;
  if (f.type === 'binary') return <><h2>{name}</h2><p>{f.size.toLocaleString('en-GB')} bytes, last written {f.time}. A program or data file with nothing readable in it.</p></>;
  if (f.type === 'mail') return <><h2>{f.mail!.subject}</h2><dl className="mail"><dt>From</dt><dd>{f.mail!.from}</dd><dt>To</dt><dd>{f.mail!.to}</dd><dt>Sent</dt><dd>{f.mail!.date}</dd></dl>
    {f.mail!.headers && <><button onClick={() => setHeads(!heads)} aria-expanded={heads}>{heads ? 'Hide full headers' : 'Show full headers'}</button>{heads && <pre className="heads">{f.mail!.headers}</pre>}</>}<pre className="typed">{f.body}</pre></>;
  if (f.type === 'events') return <><h2>System event log</h2><p className="fine">Times are shown in Greywater time. The file stores them in UTC.</p><div className="scroll"><table><thead><tr><th>Time</th><th>Level</th><th>ID</th><th>Source</th><th>Event</th></tr></thead><tbody>{f.events!.map((e, i) => <tr key={i}><td>{e.time}</td><td>{e.level}</td><td>{e.id}</td><td>{e.source}</td><td>{e.text}</td></tr>)}</tbody></table></div></>;
  if (f.type === 'sheet') return <><h2>{name}</h2><div className="scroll"><table><thead><tr>{f.rows![0].map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{f.rows!.slice(1).map((r, i) => <tr key={i}>{r.map((x, j) => <td key={j}>{x}</td>)}</tr>)}</tbody></table></div></>;
  return <><h2>{name}</h2><pre className="typed">{f.body}</pre></>;
}
export function Files() {
  const { c, s, act, go } = useGame();
  const mounts = Object.values(s.linux.mounts);
  const [vol, setVol] = useState(mounts.find((m) => m.volume === 'windows')?.volume ?? mounts[0]?.volume ?? '');
  const [dir, setDir] = useState('/');
  const [file, setFile] = useState('');
  const m = mounts.find((x) => x.volume === vol);
  if (!mounts.length) return <div className="empty"><h1>File explorer</h1><p>No partitions are mounted. Dock the drive at the bench, then mount its partitions in the terminal. They will appear here as folders.</p><button onClick={() => go('terminal')}>Go to the bench terminal</button></div>;
  const bcd = m?.source.startsWith('/dev/sdc') ? s.machine.clone.bcd : m?.source.startsWith('/dev/sdb') ? s.machine.original.bcd : false;
  const files = m ? volume(c, vol, bcd) : [];
  const items = list(files, dir) ?? [];
  const open = file && find(files, file);
  const crumbs = dir.split('/').filter(Boolean);
  const into = (d: string) => {
    setDir(d);
    if (m && vol === 'esp' && d.toLowerCase() === '/efi/microsoft/boot') act({ type: 'linux', line: `ls -l ${Object.entries(s.linux.mounts).find(([, x]) => x === m)![0]}${d}` });
  };
  return (
    <div className="split files">
      <section>
        <h1>File explorer</h1>
        <div className="row" role="group" aria-label="Mounted partitions">{mounts.map((x) => <button key={x.volume} aria-pressed={x.volume === vol} onClick={() => { setVol(x.volume); setDir('/'); setFile(''); }}>{NAMES[x.volume]}</button>)}</div>
        {m && <><nav className="crumbs" aria-label="Folder"><button className="link" onClick={() => setDir('/')}>{NAMES[vol]}</button>{crumbs.map((p, i) => <span key={i}> / <button className="link" onClick={() => into('/' + crumbs.slice(0, i + 1).join('/'))}>{p}</button></span>)}</nav>
          <ul className="listing">
            {items.map((e) => { const p = `${dir === '/' ? '' : dir}/${e.name}`; return <li key={e.name}><button data-g={`f:${e.name}`} aria-pressed={file === p} onClick={() => { if (e.dir) into(p); else { setFile(p); act({ type: 'readFile', volume: vol, path: p }); } }}><span className={e.dir ? 'fold' : 'sheet'} aria-hidden="true" /><span>{e.name}</span><small>{e.dir ? 'Folder' : e.time}</small></button></li>; })}
          </ul></>}
      </section>
      <article className="paper">{open ? <View key={open.path} f={open} /> : <p>Choose a file to read it. Start with what she wrote, then see what Windows recorded.</p>}</article>
    </div>
  );
}
