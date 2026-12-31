import { Fragment, useMemo, useState } from 'react';
import data from '../../content/curriculum/glossary.yaml';

export const glossary = data as { word: string; plain: string; exact?: boolean }[];
const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const finder = new RegExp(`(?<![\\w.\\\\/-])(${[...glossary].sort((a, b) => b.word.length - a.word.length).map((g) => esc(g.word)).join('|')})(s?)(?![\\w\\\\/-]|\\.\\w)`, 'gi');

/** Splits a text at the first use of each glossary word. */
export function split(text: string) {
  const out: { t: string; g?: (typeof glossary)[number] }[] = [];
  const used = new Set<string>();
  let at = 0;
  for (const m of text.matchAll(finder)) {
    const g = glossary.find((x) => (x.exact ? x.word === m[1] : x.word.toLowerCase() === m[1].toLowerCase()));
    if (!g || used.has(g.plain)) continue;
    used.add(g.plain);
    out.push({ t: text.slice(at, m.index) }, { t: m[0], g });
    at = m.index + m[0].length;
  }
  out.push({ t: text.slice(at) });
  return out;
}
/** Text in which unfamiliar words can be opened for a plain meaning. */
export function Words({ children }: { children: string }) {
  const bits = useMemo(() => split(children), [children]);
  const [open, setOpen] = useState(-1);
  return <>{bits.map((b, i) => (b.g
    ? <Fragment key={i}><button type="button" className="link term" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{b.t}</button>{open === i && <span className="meaning" role="note">{b.g.plain}</span>}</Fragment>
    : <Fragment key={i}>{b.t}</Fragment>))}</>;
}
