const pad = (n: number) => String(n).padStart(2, '0');

/** Local date as YYYY-MM-DD. */
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => isoDate(new Date());

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d + days));
}

const short = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
export function fmtDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return short.format(new Date(y, m - 1, d));
}

/** "Mar 12–19", or "Feb 26–Mar 5" across months. */
export function fmtRange(out: string, back: string): string {
  const same = out.slice(0, 7) === back.slice(0, 7);
  return `${fmtDate(out)}–${same ? Number(back.slice(8)) : fmtDate(back)}`;
}

/** "3h 5m" */
export function fmtMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h}h` : '', m ? `${m}m` : ''].filter(Boolean).join(' ') || '0m';
}

const ago = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;

/** "6 hours ago" */
export function fmtAge(iso: string, now = Date.now()): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return ago(minutes, 'minute');
  if (minutes < 48 * 60) return ago(Math.floor(minutes / 60), 'hour');
  return ago(Math.floor(minutes / 1440), 'day');
}

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
/** "Fri to Sun", or "Fri" one-way. */
export function fmtWeekdays(out: string, back: string): string {
  const name = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return weekday.format(new Date(y, m - 1, d));
  };
  return back ? `${name(out)} to ${name(back)}` : name(out);
}
