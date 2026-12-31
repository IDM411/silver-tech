import { useEffect, useId, useRef, useState } from 'react';
import { DiscordSwitch } from './DiscordSwitch';
import { nextTune, sfx, useTune, wake, type Levels } from './sound';

const ROWS = [['music', 'Music'], ['effects', 'Sound effects'], ['rain', 'Rain']] as const;
export function SoundControls({ levels, setLevels }: { levels: Levels; setLevels: (l: Levels) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId(), tune = useTune();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    addEventListener('pointerdown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', esc); };
  }, [open]);
  const change = (l: Levels) => { setLevels(l); wake(); };
  return (<>
    <DiscordSwitch />
    <div className="soundbox" ref={box}>
      <button ref={button} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{levels.mute ? 'Sound off' : 'Sound'}</button>
      {open && <div id={id} className="soundpanel" role="group" aria-label="Sound settings">
        {ROWS.map(([k, name]) => <label key={k}><span>{name}<i>{levels[k] ? `${Math.round(levels[k] * 100)}%` : 'Off'}</i></span>
          <input type="range" aria-label={name} min="0" max="100" step="5" value={Math.round(levels[k] * 100)} disabled={levels.mute} onChange={(e) => change({ ...levels, [k]: +e.target.value / 100 })} onPointerUp={() => k === 'effects' && sfx('found')} /></label>)}
        <p className="nowplaying">Music: “{tune.name}” by {tune.by}, <a href={tune.terms} target="_blank" rel="noreferrer">{tune.licence}</a>. Rain: Kresiek The Furry, public domain.</p>
        <button onClick={() => { nextTune(); wake(); }}>Play the other tune</button>
        <button onClick={() => change({ ...levels, mute: !levels.mute })}>{levels.mute ? 'Turn sound on' : 'Turn all sound off'}</button>
      </div>}
    </div>
  </>);
}
