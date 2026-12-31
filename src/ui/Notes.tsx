import { useEffect, useRef, useState } from 'react';
import { standing, useGame } from './ctx';
import { grouped, nameOf } from './evidence';
import { Portrait } from './People';
import { Words } from './Words';

/** Who everybody is, what they said and what has been found. Opens over any screen and stays while the player works. */
export function CaseNotes({ close }: { close: () => void }) {
  const { c, s } = useGame();
  const [tab, setTab] = useState<'people' | 'evidence'>('people');
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [close]);
  const door = s.obs.includes('doc.register') ? c.exhibits.find((x) => x.gives.includes('doc.register'))!.rows.slice(1) : [];
  const times = (name: string) => door.filter((r) => r[2].endsWith(name.split(' ').at(-1)!));
  const moves = (name: string) => times(name).length > 0 && <details><summary>Door times</summary><ul className="plain">{times(name).map((r) => <li key={r[0] + r[1]}>{r[0]} <b>{r[1] === 'In' ? 'came in' : 'went out'}</b></li>)}</ul></details>;
  const groups = grouped(c, s);
  return (
    <section ref={box} tabIndex={-1} className="casenotes" role="dialog" aria-label="Case notes">
      <div className="cnhead"><h2>Case notes</h2><button onClick={close} aria-label="Close case notes">×</button></div>
      <div className="row" role="group" aria-label="Show"><button aria-pressed={tab === 'people'} onClick={() => setTab('people')}>People</button><button aria-pressed={tab === 'evidence'} onClick={() => setTab('evidence')}>Evidence ({s.evidence.length})</button></div>
      <div className="cnbody" tabIndex={0} role="region" aria-label={tab === 'people' ? 'People' : 'Evidence'}>
        {tab === 'people' ? <>
          {c.characters.map((p) => {
            const said = c.evidence.filter((e) => e.kind === 'claim' && e.source === p.name && s.evidence.includes(e.id));
            const talk = s.transcript[p.id] ?? [];
            return (
              <article key={p.id} className="who"><Portrait p={p} />
                <div><h3>{p.name}</h3><p className="role">{p.role}</p><p>{p.who}</p>
                  {said.length > 0 ? <><h4>What they told you</h4><ul>{said.map((e) => { const st = standing(c, s, e); return <li key={e.id}>{e.text} <span className={`tag ${st.tone}`}>{st.label}</span></li>; })}</ul></> : <p className="fine">{talk.length ? 'Nothing for your notebook so far.' : 'You have not questioned them yet.'}</p>}
                  {moves(p.name)}
                  {talk.length > 0 && <details><summary>Everything they said</summary>{talk.map((t, i) => <p key={i} className={t.who}>{t.text}</p>)}</details>}
                </div></article>);
          })}
          <h3 className="cngroup">Others in the story</h3>
          {c.others.filter((o) => (o.needs ?? []).every((n) => s.obs.includes(n))).map((o) => <article key={o.name} className="who plainwho"><div><h3>{o.name}</h3><p className="role">{o.role}</p><p>{o.who}</p>{moves(o.name)}</div></article>)}
        </> : groups.length ? groups.map((g) => <div key={g.id}><h3 className="cngroup">{g.title}</h3>{g.items.map((e) => <details key={e.id} className="cnitem"><summary>{nameOf(e)}</summary>{e.plain && <p>{e.plain}</p>}<p className={e.plain ? 'fine' : ''}>{e.plain && <b>In more detail: </b>}<Words>{e.text}</Words></p><p className="fine">Found: {e.source}</p></details>)}</div>)
          : <p>Nothing yet. Everything you find will be listed here.</p>}
      </div>
    </section>
  );
}
