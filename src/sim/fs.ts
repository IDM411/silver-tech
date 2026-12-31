import type { CaseDef, FileDef } from '../engine/types';

export interface Entry { name: string; dir: boolean; size: number; time: string; file?: FileDef }

/** Lists a directory inside a volume. Paths use forward slashes and start with '/'. */
export function list(files: FileDef[], dir: string): Entry[] | null {
  const base = dir === '/' ? '/' : dir.replace(/\/$/, '') + '/';
  const out = new Map<string, Entry>();
  for (const f of files) {
    if (!f.path.toLowerCase().startsWith(base.toLowerCase())) continue;
    const rest = f.path.slice(base.length);
    if (!rest) continue;
    const [name, ...more] = rest.split('/');
    if (more.length) {
      const old = out.get(name);
      if (!old || old.time < f.time) out.set(name, { name, dir: true, size: 4096, time: f.time });
    } else out.set(name, { name, dir: false, size: f.size, time: f.time, file: f });
  }
  if (!out.size && dir !== '/') return null;
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export const find = (files: FileDef[], path: string) =>
  files.find((f) => f.path.toLowerCase() === path.toLowerCase());

/** The files on a drive as they stand, including a boot store the player has rebuilt. */
export function volume(c: CaseDef, id: string, bcd: boolean): FileDef[] {
  const files = c.volumes[id] ?? [];
  if (id !== 'esp' || !bcd) return files;
  return [...files, { path: '/EFI/Microsoft/Boot/BCD', size: 28672, time: '2026-11-13 15:00', type: 'binary' }];
}

export function resolve(cwd: string, path: string): string {
  const parts = (path.startsWith('/') ? path : `${cwd}/${path}`).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return '/' + out.join('/');
}

/** The readable form of a file, shared by the terminals and the file explorer. */
export function asText(f: FileDef): string {
  if (f.mail) {
    const m = f.mail;
    return `${m.headers ? m.headers.trim() + '\n' : ''}From: ${m.from}\nTo: ${m.to}\nDate: ${m.date}\nSubject: ${m.subject}\n\n${f.body ?? ''}`.trimEnd();
  }
  if (f.rows) return f.rows.map((r) => r.join(',')).join('\n');
  return (f.body ?? '').trimEnd();
}
