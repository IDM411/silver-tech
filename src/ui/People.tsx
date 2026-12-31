import { useState } from 'react';
import { met } from '../engine/engine';
import type { CharacterDef } from '../engine/types';
import { useGame } from './ctx';
import { EvidenceOptions } from './evidence';

export function Portrait({ p }: { p: CharacterDef }) {
  const { skin, hair, coat, style } = p.portrait;
  return (
    <svg className="portrait" viewBox="0 0 200 240" role="img" aria-label={p.name}>
      <rect x="-400" width="1000" height="240" fill="#26352d" /><path d="M0 0h600v240H120z" fill="#31443a" />
      {style === 'scarf' && <path d="M52 100c0-60 96-60 96 0c4 40 8 60 14 84H38c6-24 10-44 14-84z" fill={hair} />}
      <path d="M12 240c4-52 40-62 88-62s84 10 88 62z" fill={coat} /><path d="M82 150h36v36l-18 16-18-16z" fill={skin} /><path d="M82 164c10 10 26 10 36 0v8c-10 10-26 10-36 0z" fill="#0003" />
      <path d="M78 182l22 24 22-24 8 8-30 50-30-50z" fill={style === 'scarf' ? '#c9a25c' : '#ece2cb'} />{style !== 'scarf' && <path d="M95 206h10l5 34H90z" fill={style === 'short' ? '#c08a3a' : '#6b2630'} />}
      <ellipse cx="100" cy="108" rx="37" ry="48" fill={skin} /><path d="M100 60c30 0 38 24 37 50c-1 28-18 46-37 46z" fill="#0002" />
      <ellipse cx="62" cy="112" rx="6" ry="10" fill={skin} /><ellipse cx="138" cy="112" rx="6" ry="10" fill={skin} />
      {style === 'beard' && <><path d="M64 88c0-34 72-34 72 0c-6-14-20-18-36-18s-30 4-36 18z" fill={hair} /><path d="M64 116c2 30 14 44 36 44s34-14 36-44c-8 14-20 14-36 14s-28 0-36-14z" fill={hair} /></>}
      {style === 'short' && <path d="M60 100c-6-50 86-56 80 0c-4-12-8-20-14-24c-16 6-36 4-50-2c-8 6-12 14-16 26z" fill={hair} />}
      {style === 'slick' && <path d="M61 96c0-46 78-46 78 0c-8-20-20-26-40-26s-32 8-38 26z" fill={hair} />}
      {style === 'scarf' && <path d="M60 104c-2-52 82-52 80 0c-8-22-24-28-40-28s-32 8-40 28z" fill={hair} />}
      <path d="M76 98q9-6 18 0M106 98q9-6 18 0" stroke={style === 'beard' ? '#6f6b64' : '#2a201b'} strokeWidth="4" fill="none" />
      <ellipse cx="85" cy="109" rx="4" ry="5" fill="#1c1714" /><ellipse cx="115" cy="109" rx="4" ry="5" fill="#1c1714" />
      <path d="M100 110l-5 20h9" stroke="#0005" strokeWidth="2.5" fill="none" /><path d={style === 'slick' ? 'M88 141q14 5 24-4' : 'M89 141q11 2 22 0'} stroke="#5b2a22" strokeWidth="3" fill="none" />
    </svg>
  );
}
export function People() {
  const { c, s, act } = useGame();
  const [who, setWho] = useState(c.characters[0].id);
  const [show, setShow] = useState('');
  const p = c.characters.find((x) => x.id === who)!;
  const name = p.name.split(' ')[0];
  const talk = s.transcript[who] ?? [];
  const asked = (x: CharacterDef, id: string) => s.asked.includes(`${x.id}.${id}`);
  const open = (x: CharacterDef) => x.topics.filter((t) => met(c, s, t.needs));
  // Everything they were shown, with what they said to it, newest first.
  const shown = talk.flatMap((t, i) => (t.who === 'you' && !p.topics.some((x) => x.ask === t.text) ? [{ i, you: t.text, them: talk[i + 1]?.text }] : [])).reverse();
  /** What an answer put in the notebook, in one plain sentence. */
  const gist = (gives?: string[]) => c.evidence.filter((e) => e.kind === 'claim' && s.evidence.includes(e.id) && e.when.some((o) => gives?.includes(o)));
  return (
    <div className="people">
      <h1>Interview room</h1>
      <div className="faces" role="group" aria-label="Witnesses">{c.characters.map((x) => { const all = open(x), done = all.filter((t) => asked(x, t.id)).length; return <button key={x.id} data-g={`who:${x.id}`} aria-pressed={x.id === who} onClick={() => { setWho(x.id); setShow(''); }}><Portrait p={x} /><span>{x.name}<small>{done === all.length ? '✓ All questions asked' : done ? `${done} of ${all.length} asked` : 'Not questioned yet'}</small></span></button>; })}</div>
      <section className="paper interview" aria-label={`Talking to ${p.name}`} key={who}>
        <div className="meet"><Portrait p={p} /><div><h2>{p.name}</h2><p className="role">{p.role}</p><p>{p.who}</p><p className="look">{p.look}</p></div></div>
        <p className="speech">{p.greeting}</p>
        <h3>Ask {name}</h3>
        <ul className="asks">{open(p).map((t) => { const g = gist(t.gives); return <li key={t.id}>{asked(p, t.id)
          ? <div role="status"><p className="you"><span aria-hidden="true">✓ </span>{t.ask}</p><p className="speech">{t.say}</p>{g.map((e) => <p key={e.id} className="gist"><b>In your notes:</b> {e.text}</p>)}</div>
          : <button data-g={`ask:${who}.${t.id}`} onClick={() => act({ type: 'ask', who, topic: t.id })}>{t.ask}</button>}</li>; })}</ul>
        <h3>Show {name} something you found</h3>
        {s.evidence.length ? <><p className="fine">People sometimes remember more when they see a record.</p><form className="row" data-g="present" onSubmit={(e) => { e.preventDefault(); if (show) act({ type: 'present', who, evidence: show }); }}>
          <label className="sr" htmlFor="show">Evidence</label>
          <select id="show" value={show} onChange={(e) => setShow(e.target.value)}><option value="">Choose an item</option><EvidenceOptions c={c} s={s} /></select>
          <button disabled={!show}>Show it</button></form></> : <p className="fine">You have nothing to show yet.</p>}
        <div role="log" aria-label={`What ${name} said about your evidence`}>{shown.map((x) => <div key={x.i} className="reply"><p className="you">{x.you}</p><p className="speech">{x.them}</p></div>)}</div>
      </section>
    </div>
  );
}
