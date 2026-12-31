import type { CaseDef } from '../engine/types';
/** Case time on the bench. Minutes are counted from midnight on the day of the case. */
export function clockAt(c: CaseDef, minutes: number) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const d = Math.floor(minutes / 1440);
  const m = ((minutes % 1440) + 1440) % 1440;
  const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return { day: days[(days.indexOf(c.day.weekday) + d + 7) % 7], date: `${c.day.date + d} ${c.day.month}`, time };
}
