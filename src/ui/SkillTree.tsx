import { useState } from 'react';
import { bookOf } from '../books';
import { caseOf } from '../cases';
import { level, strength } from '../curriculum/practice';
import { boughs, homeOf, light, PARTS, RANKS, rankOf, type Light } from '../curriculum/ranks';
import type { Profile } from '../curriculum/curriculum';
import { useGame } from './ctx';

const W = 1320, H = 730, ROOT = { x: W / 2, y: 700 };
const rad = (a: number) => (a * Math.PI) / 180;
/** A point on a bough: `a` is its direction in degrees, and `r` how far out it is. Boughs open a little towards their tips. */
const at = (a: number, r: number, side = 0) => { const b = 90 + (a - 90) * (0.88 + 0.12 * (r / 560)); return { x: ROOT.x - Math.cos(rad(b)) * r + Math.sin(rad(b)) * side, y: ROOT.y - Math.sin(rad(b)) * r - Math.cos(rad(b)) * side }; };
const drawn = boughs.map((b, i) => {
  const a = 11 + (158 * i) / (boughs.length - 1);
  const leaves = b.leaves.map((l, n) => { const same = b.leaves.filter((x) => x.part === l.part), k = same.indexOf(l), r = 236 + l.part * 82 + ((k + 0.5) / same.length) * 82; return { ...l, stem: at(a, r - 16), ...at(a, r, n % 2 ? 23 : -23) }; });
  const s = (r: number) => { const p = at(a, r); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; };
  return { ...b, leaves, d: `M${ROOT.x} ${ROOT.y - 20} C${ROOT.x} ${ROOT.y - 130} ${s(120)} ${s(225)} L${[300, 380, 460, 566].map(s).join(' L')}`, tag: { x: Math.min(W - 84, Math.max(84, at(a, 630).x)), y: at(a, 630).y - 34 * Math.abs(Math.cos(rad(a))) ** 3 } };
});
const SAYS: Record<Light, string> = { dark: 'Not met yet', bud: 'Tried. Not yet done without help', lit: 'Done without help', new: 'Done without help somewhere new', star: 'Still known a day or more later' };
const MARK: Record<Light, string> = { dark: '', bud: '•', lit: '✓', new: '◆', star: '★' };
const LIT: Light[] = ['lit', 'new', 'star'];
const pc = (p: { x: number; y: number }) => ({ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` });

export function Badge({ at: n }: { at: number }) {
  // One more stripe for each rank, and a star from Inspector on.
  return <svg className="badge" viewBox="0 0 48 56" aria-hidden="true"><path d="M24 2l20 7v18c0 14-9 22-20 27C13 49 4 41 4 27V9z" fill="#2b2110" stroke="#e3bd68" strokeWidth="2.5" />
    {n >= 3 && <path d="M24 9l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z" fill="#f2d184" />}
    {Array.from({ length: n < 3 ? n : n - 3 }, (_, i) => <path key={i} d={`M12 ${(n < 3 ? 24 : 32) + i * 7}l12 6 12-6`} fill="none" stroke="#f2d184" strokeWidth="3" />)}
    {!n && <circle cx="24" cy="26" r="6" fill="none" stroke="#e3bd68" strokeWidth="2" />}</svg>;
}
/** What is still missing for the next rank, in words. */
export function toNext(p: Profile) {
  const r = rankOf(p), n = r.next;
  if (!n) return 'This is the highest rank.';
  return `For ${n.name}: close ${n.cases - r.cases} more ${n.cases - r.cases === 1 ? 'case' : 'cases'}.`;
}

export function SkillTree() {
  const { met, profile, go, leave } = useGame();
  const all = drawn.flatMap((b) => b.leaves), lights = new Map(all.map((l) => [l.drill.id, light(profile, met, l.drill)]));
  // The one to look at first: something tried but not yet done alone, from the trunk outwards, or else something new.
  const first = [...all].sort((a, b) => a.part - b.part), start = first.find((l) => lights.get(l.drill.id) === 'bud') ?? first.find((l) => lights.get(l.drill.id) === 'dark') ?? all[0];
  const [id, setId] = useState(start.drill.id);
  const leaf = all.find((l) => l.drill.id === id)!, d = leaf.drill, is = lights.get(id)!, bough = boughs.find((b) => b.leaves.some((l) => l.drill.id === id))!;
  const home = homeOf(d), book = bookOf(home) ?? caseOf(home)!, when = profile.drills?.[id]?.due ?? 0, ready = when <= Date.now();
  const count = (x: Light[]) => all.filter((l) => x.includes(lights.get(l.drill.id)!)).length, rank = rankOf(profile), clean = profile.clean?.length ?? 0;
  return (
    <section className="skilltree" aria-label="Skill tree">
      <div className="rankbar"><Badge at={rank.at} /><div><h2>{rank.name}</h2><p>{`${rank.cases} ${rank.cases === 1 ? 'case' : 'cases'} closed${clean ? `, ${clean} without a single report sent back` : ''}. ${toNext(profile)}`}</p></div>
        <details><summary>All ranks</summary><p>A rank tells how many cases you have closed. It does not tell what you can do: that is what the skill tree below is for. A rank once earned stays yours.</p><table><thead><tr><th>Rank</th><th>Cases closed</th></tr></thead><tbody>{RANKS.map((r, i) => <tr key={r.name} className={i === rank.at ? 'now' : ''}><th scope="row">{r.name}</th><td>{r.cases}</td></tr>)}</tbody></table></details></div>
      <h2>Your skill tree</h2>
      <p>{`${count(LIT)} of ${all.length} skills are lit.`} Near the trunk are the first steps, and towards the tips the work gets harder. A leaf lights up when you do the skill without help: at the first try at the workbench, or from memory in practice.</p>
      <ul className="key" aria-label="What the leaves mean">{(['dark', 'bud', 'lit', 'new', 'star'] as Light[]).map((x) => <li key={x}><i className={`leaf ${x}`} aria-hidden="true">{MARK[x]}</i>{SAYS[x]}</li>)}</ul>
      <div className="crown">
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          {[236, 318, 400, 482].map((r) => <path key={r} d={`M${ROOT.x - r} ${ROOT.y} A${r} ${r} 0 0 1 ${ROOT.x + r} ${ROOT.y}`} className="ring" />)}
          <path className="trunk" d={`M${ROOT.x - 58} ${H} C${ROOT.x - 26} ${H - 40} ${ROOT.x - 24} ${ROOT.y - 90} ${ROOT.x - 10} ${ROOT.y - 150} L${ROOT.x + 10} ${ROOT.y - 150} C${ROOT.x + 24} ${ROOT.y - 90} ${ROOT.x + 26} ${H - 40} ${ROOT.x + 58} ${H}Z`} />
          {drawn.map((b) => { const lit = b.leaves.filter((l) => LIT.includes(lights.get(l.drill.id)!)).length; return <g key={b.id}><path d={b.d} className="limb" /><path d={b.d} className="sap" pathLength={1} strokeDasharray={`${lit ? 0.3 + (0.7 * lit) / b.leaves.length : 0} 2`} />{b.leaves.map((l) => <path key={l.drill.id} className={`twig ${lights.get(l.drill.id)}`} d={`M${l.stem.x} ${l.stem.y} L${l.x} ${l.y}`} />)}</g>; })}
        </svg>
        {PARTS.map((n, i) => <span key={n} className="ringname" style={pc({ x: ROOT.x - 277 - i * 82, y: ROOT.y + 14 })}>{n}</span>)}
        {drawn.map((b) => <div className="bough" key={b.id} role="group" aria-label={b.name}>
          <h3 style={pc(b.tag)}>{b.name}<small>{`${b.leaves.filter((l) => LIT.includes(lights.get(l.drill.id)!)).length} of ${b.leaves.length}`}</small></h3>
          {b.leaves.map((l) => { const x = lights.get(l.drill.id)!; return <button key={l.drill.id} className={`leaf ${x}`} style={pc(l)} aria-pressed={id === l.drill.id} aria-label={`${l.drill.skill}. ${SAYS[x]}`} onClick={() => setId(l.drill.id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setId(l.drill.id); }}>{MARK[x]}</button>; })}
        </div>)}
      </div>
      <div className="leafcard paper" role="status">
        <div><p className="qlabel">{`${bough.name}: ${PARTS[leaf.part].toLowerCase()}`}</p><h3><i className={`leaf ${is}`} aria-hidden="true">{MARK[is]}</i>{d.skill}</h3>
          <p>{SAYS[is]}.{is !== 'dark' && ` ${level(d, strength(profile, id))}.`} {is === 'dark' ? `You meet it in Case ${book.number}, ${book.title}.` : ready ? (is === 'star' ? 'It is time to do it again.' : 'It is waiting for you in practice.') : `It comes back in practice on ${new Date(when).toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })}.`}</p></div>
        {is === 'dark' ? <button onClick={() => leave(home)}>{`Find Case ${book.number}`}</button> : ready && <button className="primary" onClick={() => go('library', 'practice')}>Go to practice</button>}
      </div>
    </section>);
}
