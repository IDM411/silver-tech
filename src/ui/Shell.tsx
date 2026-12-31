import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { completeLinux, LINUX_COMMANDS } from '../sim/linux';
import { winrePrompt } from '../sim/winre';
import { useGame } from './ctx';
import { sfx } from './sound';

export function Shell({ kind }: { kind: 'linux' | 'winre' | 'net' }) {
  const { c, s, act } = useGame();
  const [line, setLine] = useState('');
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const pc = s.net?.pc ?? '';
  const sh = kind === 'net' ? s.net!.pcs[pc] : s[kind];
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [sh.lines.length]);
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true }); }, []);
  const prompt = kind === 'net' ? 'C:\\>' : kind === 'winre' ? winrePrompt(s) : `${s.linux.cwd === '/cases/001' ? '~' : s.linux.cwd}$`;
  const run = () => { act(kind === 'net' ? { type: 'net', pc, line } : { type: kind, line }); setLine(''); setAt(null); };
  const key = (e: KeyboardEvent) => {
    if ((e.key.length === 1 || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey) sfx('key');
    const h = sh.history;
    if (e.key === 'ArrowUp' && h.length) { e.preventDefault(); const i = Math.max(0, (at ?? h.length) - 1); setAt(i); setLine(h[i]); }
    if (e.key === 'ArrowDown' && at !== null) { e.preventDefault(); const i = at + 1; if (i >= h.length) { setAt(null); setLine(''); } else { setAt(i); setLine(h[i]); } }
    // With nothing typed, Tab moves on as usual, so the keyboard is never trapped here.
    if (e.key === 'Tab' && !e.shiftKey && kind === 'linux' && line) { const n = completeLinux(c, s, line); if (n !== line) { e.preventDefault(); setLine(n); } }
    if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); act({ type: 'clear', shell: kind }); }
  };
  return (
    <div className={`shell ${kind}`} onClick={() => { if (!getSelection()?.toString()) input.current?.focus({ preventScroll: true }); }}>
      <div className="lines" ref={box} role="log" aria-label="Terminal output" tabIndex={0}>
        {kind === 'winre' && !sh.lines.length && <pre>Microsoft Windows Recovery Environment{'\n'}Started in {s.machine.winreMode === 'uefi' ? 'UEFI' : 'legacy BIOS'} mode. Type "help" for the commands available.</pre>}
        {kind === 'net' && !sh.lines.length && <pre>Microsoft Windows{'\n'}{c.net!.pcs.find((p) => p.id === pc)!.host}. Type "help" for the commands available.</pre>}
        {kind === 'linux' && !sh.lines.length && <pre>quillon-bench, Debian. Type "help" for the commands available.</pre>}
        {sh.lines.map((l, i) => <pre key={i} className={l.kind}>{l.text}</pre>)}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label htmlFor={`in-${kind}`}>{prompt}<span className="sr"> command</span></label>
        <input id={`in-${kind}`} data-g="shell" ref={input} value={line} onChange={(e) => setLine(e.target.value)} onKeyDown={key} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        <button>Run</button>
      </form>
    </div>
  );
}

const SUGGEST: { when: (o: string[], m: ReturnType<typeof useGame>['s']) => boolean; cmd: string; why: string }[] = [
  { when: (o) => !o.includes('smart.health'), cmd: 'smartctl -a /dev/sdb', why: 'Ask the drive about its health.' },
  { when: (o) => !o.includes('drive.gpt'), cmd: 'fdisk -l /dev/sdb', why: 'See how the disk is divided.' },
  { when: (o) => !o.includes('image.made'), cmd: 'dd if=/dev/sdb of=orrell.img bs=4M', why: 'Copy every sector to an image file.' },
  { when: (o) => !o.includes('image.verified'), cmd: 'sha256sum /dev/sdb orrell.img', why: 'Prove that the copy is exact.' },
  { when: (_, s) => s.machine.image.made && !s.linux.loop, cmd: 'losetup -rPf --show orrell.img', why: 'Present the image as a read-only disk.' },
  { when: (_, s) => !!s.linux.flat, cmd: 'losetup -d /dev/loop0', why: 'Let the image go, and attach it again with -P so that its partitions appear.' },
  { when: (_, s) => !!s.linux.loop && !s.linux.mounts['/mnt/esp'], cmd: 'mount -o ro /dev/loop0p1 /mnt/esp', why: 'Attach the EFI system partition.' },
  { when: (o, s) => !!s.linux.mounts['/mnt/esp'] && !o.includes('esp.listed'), cmd: 'ls -l /mnt/esp/EFI/Microsoft/Boot', why: 'Look at the boot files.' },
  { when: (o, s) => !!s.linux.loop && !o.includes('esp.deleted'), cmd: 'fls -r -d -l /dev/loop0p1', why: 'Look for deleted entries.' },
  { when: (_, s) => !!s.linux.loop && !s.linux.mounts['/mnt/windows'], cmd: 'mount -o ro /dev/loop0p3 /mnt/windows', why: 'Attach the Windows partition, then use the file explorer.' },
  { when: (o, s) => s.machine.dock.some((d) => d.drive === 'clone') && !o.includes('clone.written'), cmd: 'dd if=orrell.img of=/dev/sdc bs=4M', why: 'Write the image to the spare drive.' },
];
export function BenchTerminal() {
  const { s, act, go, guide } = useGame();
  const docked = s.machine.dock.length > 0;
  const tips = SUGGEST.filter((x) => x.when(s.obs, s)).slice(0, 2);
  return (
    <div className="split terminalview">
      <section><h1>Bench terminal</h1>
        <Shell kind="linux" /></section>
      <aside>
        <h2>On the bench</h2>
        <ul className="plain">
          <li><b>/dev/sdb</b> {s.machine.dock.some((d) => d.drive === 'original') ? `Original drive${s.machine.dock.find((d) => d.drive === 'original')!.blocker ? ', through the write blocker' : ', no write blocker'}` : 'Nothing docked'}</li>
          <li><b>/dev/sdc</b> {s.machine.dock.some((d) => d.drive === 'clone') ? 'Spare drive' : 'Nothing docked'}</li>
          <li><b>orrell.img</b> {s.machine.image.made ? 'Image taken' : 'Not taken yet'}</li>
        </ul>
        {!docked && !s.machine.image.made && <p>There is nothing to examine until a drive is docked. <button className="link" onClick={() => go('bench')}>Go to the workstation bench</button></p>}
        {s.difficulty === 'apprentice' && !guide.on && docked && tips.length > 0 && <><h2>Pell suggests</h2>
          {tips.map((t) => <div key={t.cmd} className="tip"><p>{t.why}</p><button className="cmd" onClick={() => act({ type: 'linux', line: t.cmd })}><code>{t.cmd}</code></button></div>)}</>}
        <details open={s.difficulty !== 'apprentice'}><summary>Commands on this bench</summary>
          <dl className="cmds">{Object.entries(LINUX_COMMANDS).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></details>
        <p className="fine">Tab completes a name. Up and down recall commands. This is a simulation of part of a Linux shell. Nothing here runs on your computer.</p>
      </aside>
    </div>
  );
}
