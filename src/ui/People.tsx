import { useEffect, useRef, useState } from 'react';
import { met } from '../engine/engine';
import type { CharacterDef } from '../engine/types';
import { useGame } from './ctx';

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
  const box = useRef<HTMLDivElement>(null);
  const p = c.characters.find((x) => x.id === who)!;
  const talk = s.transcript[who] ?? [];
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [talk.length, who]);
  return (
    <div className="people">
      <h1>Interview room</h1>
      <div className="faces" role="group" aria-label="Witnesses">{c.characters.map((x) => <button key={x.id} data-g={`who:${x.id}`} aria-pressed={x.id === who} onClick={() => { setWho(x.id); setShow(''); }}><Portrait p={x} /><span>{x.name}<small>{x.role}</small></span></button>)}</div>
      <div className="talkgrid">
        <section className="paper transcript">
          <p className="look">{p.look}</p>
          <div ref={box} className="said" role="log" aria-label={`Conversation with ${p.name}`} tabIndex={0}>
            <p className="them">{p.greeting}</p>
            {talk.map((t, i) => <p key={i} className={t.who}>{t.text}</p>)}
          </div>
        </section>
        <section className="asks">
          <h2>Ask</h2>
          {p.topics.filter((t) => met(c, s, t.needs)).map((t) => <button key={t.id} data-g={s.asked.includes(`${who}.${t.id}`) ? undefined : `ask:${who}.${t.id}`} className={s.asked.includes(`${who}.${t.id}`) ? 'was' : ''} onClick={() => act({ type: 'ask', who, topic: t.id })}>{t.ask}</button>)}
          <h2>Put evidence to {p.name.split(' ')[0]}</h2>
          {s.evidence.length ? <form className="row" data-g="present" onSubmit={(e) => { e.preventDefault(); if (show) act({ type: 'present', who, evidence: show }); }}>
            <label className="sr" htmlFor="show">Evidence</label>
            <select id="show" value={show} onChange={(e) => setShow(e.target.value)}><option value="">Choose an item</option>{s.evidence.map((id) => <option key={id} value={id}>{c.evidence.find((e) => e.id === id)!.title}</option>)}</select>
            <button disabled={!show}>Show it</button></form> : <p>You have nothing to show yet.</p>}
        </section>
      </div>
    </div>
  );
}
