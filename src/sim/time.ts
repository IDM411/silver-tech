import type { CaseDef } from '../engine/types';
/** Case time on the bench. Minutes are counted from midnight on the day of the case. */
export function clockAt(_c: CaseDef, minutes: number) {
  const days = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'];
  const d = Math.floor(minutes / 1440);
  const m = ((minutes % 1440) + 1440) % 1440;
  const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return { day: days[Math.min(Math.max(d + 1, 0), 5)], date: `${13 + d} Nov`, time };
}
