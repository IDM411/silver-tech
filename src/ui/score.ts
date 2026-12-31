/** The detective's theme: an original slow blues in C minor, written as data. Beats count from 0. Numbers are MIDI notes. */
export type Voice = 'bass' | 'vibes' | 'horn' | 'brush' | 'tap';
export interface Note { at: number; note: number; len: number; vel: number; voice: Voice }
export const BPM = 66;
export const BARS = 16;
export const PASSES = 3;

/** For each bar: the chord as the vibraphone plays it, then a walking bass line. */
export const CHORDS: { name: string; notes: number[]; bass: number[] }[] = [
  { name: 'Cm6', notes: [51, 57, 62, 67], bass: [36, 39, 43, 45] }, { name: 'Cm/Bb', notes: [51, 55, 60, 62], bass: [46, 43, 39, 45] },
  { name: 'Abmaj7', notes: [48, 55, 60, 63], bass: [44, 39, 36, 42] }, { name: 'G7b9', notes: [53, 59, 62, 68], bass: [43, 41, 38, 35] },
  { name: 'Cm6', notes: [51, 57, 62, 67], bass: [36, 38, 39, 40] }, { name: 'F9', notes: [51, 57, 62, 67], bass: [41, 45, 43, 39] },
  { name: 'Dm7b5', notes: [53, 56, 60, 62], bass: [38, 41, 44, 42] }, { name: 'G7b9', notes: [53, 59, 62, 68], bass: [43, 47, 38, 40] },
  { name: 'Fm9', notes: [51, 56, 60, 67], bass: [41, 44, 48, 47] }, { name: 'Bb13', notes: [50, 56, 60, 67], bass: [46, 44, 41, 38] },
  { name: 'Ebmaj9', notes: [50, 55, 58, 65], bass: [39, 43, 46, 45] }, { name: 'Abmaj7', notes: [48, 55, 60, 63], bass: [44, 48, 39, 37] },
  { name: 'Dm7b5', notes: [53, 56, 60, 62], bass: [38, 44, 41, 42] }, { name: 'G7b9', notes: [53, 59, 62, 68], bass: [43, 41, 38, 35] },
  { name: 'Cm6', notes: [51, 57, 62, 67], bass: [36, 39, 43, 38] }, { name: 'G7b9', notes: [53, 59, 62, 68], bass: [43, 41, 38, 35] },
];
const S = 2 / 3; // where a swung quaver falls
type Tune = [bar: number, beat: number, note: number, len: number][];
export const HORN: Tune = [
  [0, 0, 67, 1.6], [0, 1 + S, 63, 0.33], [0, 2, 62, 2], [1, 2, 60, 0.66], [1, 2 + S, 62, 0.33], [2, 0, 63, 2.6], [3, 0, 62, 0.66], [3, S, 59, 2.4],
  [4, 0, 67, 1.6], [4, 1 + S, 70, 0.33], [4, 2, 69, 2], [5, 1, 67, 0.66], [5, 1 + S, 65, 0.33], [5, 2, 63, 2], [6, 0, 65, 1.6], [6, 1 + S, 62, 0.33], [6, 2, 60, 1.8], [7, 0, 59, 3],
  [8, 1, 60, 0.66], [8, 1 + S, 63, 0.33], [8, 2, 68, 2], [9, 0, 67, 1.6], [9, 1 + S, 65, 0.33], [9, 2, 62, 2], [10, 0, 67, 2.6], [11, 1, 63, 0.66], [11, 1 + S, 60, 0.33], [11, 2, 63, 1.8],
  [12, 0, 65, 1.6], [12, 1 + S, 63, 0.33], [12, 2, 62, 1], [12, 3, 60, 0.9], [13, 0, 62, 1], [13, 1, 59, 2.5], [14, 0, 60, 3.5],
];
const VIBES: Tune = [
  [0, 1 + S, 79, 1], [0, 2, 75, 1], [0, 2 + S, 74, 1], [0, 3, 72, 2], [2, 1, 72, 1], [2, 1 + S, 75, 1], [2, 2, 79, 3], [3, 1, 77, 1], [3, 1 + S, 74, 1], [3, 2, 71, 3],
  [4, 2, 75, 1], [4, 2 + S, 74, 1], [4, 3, 72, 1], [5, 0, 69, 3], [6, 1, 77, 1], [6, 1 + S, 74, 1], [6, 2, 72, 1], [6, 3, 68, 2], [7, 1, 71, 3],
  [8, 1, 72, 1], [8, 1 + S, 75, 1], [8, 2, 80, 1], [8, 3, 79, 2], [9, 1, 77, 1], [9, 1 + S, 74, 1], [9, 2, 70, 3], [10, 0, 79, 2], [10, 2, 74, 3],
  [12, 1, 77, 1], [12, 1 + S, 74, 1], [12, 2, 72, 1], [12, 3, 68, 1], [13, 0, 67, 1], [13, 1, 71, 3], [14, 0, 72, 4],
];

/** One time through. The horn leads the first pass and the vibraphone the second. The third leaves room to think. */
export function pass(n: number): Note[] {
  const p = n % PASSES;
  const out: Note[] = [];
  CHORDS.forEach((c, bar) => {
    const b = bar * 4;
    c.bass.forEach((note, i) => out.push({ at: b + i, note, len: 0.95, vel: i % 2 ? 0.8 : 0.95, voice: 'bass' }));
    if (bar % 4 === 3) out.push({ at: b + 3 + S, note: c.bass[3], len: 0.3, vel: 0.45, voice: 'bass' });
    for (const [at, vel] of bar % 2 ? [[S, 0.3]] : [[0, 0.36], [2 + S, 0.22]]) c.notes.forEach((note, i) => out.push({ at: b + at + i * 0.02, note, len: 2.4, vel, voice: 'vibes' }));
    for (let i = 0; i < 4; i++) {
      out.push({ at: b + i, note: 0, len: 0.8, vel: i % 2 ? 0.55 : 0.8, voice: 'brush' });
      if (i % 2) out.push({ at: b + i, note: 0, len: 0.1, vel: 0.6, voice: 'tap' }, { at: b + i + S, note: 0, len: 0.1, vel: 0.35, voice: 'tap' });
    }
  });
  if (p === 0) for (const [bar, beat, note, len] of HORN) out.push({ at: bar * 4 + beat, note, len, vel: 0.8, voice: 'horn' });
  if (p === 1) for (const [bar, beat, note, len] of VIBES) out.push({ at: bar * 4 + beat, note, len, vel: 0.62, voice: 'vibes' });
  if (p === 2) for (const [bar, beat, note, len] of HORN) if (bar >= 12) out.push({ at: bar * 4 + beat, note, len, vel: 0.65, voice: 'horn' });
  return out.sort((x, y) => x.at - y.at);
}
