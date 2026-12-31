import { useEffect, useRef, useState } from 'react';
import { goodId, setDiscord, useDiscord } from './discord';

const SAYS: Record<string, string> = {
  shown: 'Discord is showing the game on your profile now.',
  asking: 'Asking the Discord app…',
  'no-discord': 'The Discord app was not found. Open it on this computer and sign in. The game tries again every half minute.',
  'bad-id': 'Discord does not know the Application ID of this game.',
  lost: 'The Discord app hung up. The game tries again every half minute.',
  'no-helper': 'The small window that started the game was closed. Start the game from its folder again.',
};
/** One click turns it on or off. The first time, it asks for the ID it needs. */
export function DiscordSwitch() {
  const d = useDiscord();
  const [open, setOpen] = useState(false);
  const [id, setId] = useState('');
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    addEventListener('pointerdown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', esc); };
  }, [open]);
  if (!d.here) return null;
  const clean = id.trim();
  return (
    <div className="soundbox" ref={box}>
      <button ref={button} aria-expanded={open} onClick={() => { if (d.on) { setDiscord(false); setOpen(false); } else { if (d.id || d.ready) setDiscord(true); setOpen(true); } }}>{`Discord: ${d.on ? 'on' : 'off'}`}</button>
      {open && <div className="soundpanel discordpanel" role="group" aria-label="Discord settings">
        {d.on || ((d.id || d.ready) && d.status !== 'off') ? <p role="status">{SAYS[d.status] ?? SAYS.asking}</p> : <>
          <p>Friends can see the game, your case and your chapter. They never see clues or answers.</p>
          <ol><li>Open <a href="https://discord.com/developers/applications" target="_blank" rel="noreferrer">Discord's developer page</a> and sign in.</li><li>Click New Application, and name it The Digital Detective.</li><li>Copy its Application ID and paste it here.</li></ol>
          <label htmlFor="discordid">Application ID</label><input id="discordid" inputMode="numeric" autoComplete="off" value={id} onChange={(e) => setId(e.target.value)} />
          {clean && !goodId(clean) && <p>It is a number with 17 to 20 digits.</p>}
          <button className="primary" disabled={!goodId(clean)} onClick={() => setDiscord(true, clean)}>Turn it on</button></>}
        {d.on && <><button onClick={() => { setDiscord(false); setOpen(false); }}>Turn it off</button>{!d.ready && <button onClick={() => { setDiscord(false, ''); setId(d.id); }}>Change the ID</button>}</>}
      </div>}
    </div>);
}
