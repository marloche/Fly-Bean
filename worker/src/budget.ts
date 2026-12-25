// How many searches may still be spent. SerpApi's free plan has 250 a month; Fly-Bean stops at 240.
export const MONTH_CAP = 240;
export const DEAL_STEPS = 3; // one deals search per trip length
export const SCAN_STEPS = 6; // the deals searches, then three price checks
export const SCAN_WEEKDAY = 6; // Saturday in UTC; keep in step with the cron in wrangler.jsonc

/** What SerpApi's own counter says. Its month can start on another day than ours. */
export interface Quota {
  left: number;
  renews: string | null; // YYYY-MM-DD
}

const DAY = 86_400_000;
const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY;

/** Days after today in the calendar month: 0 on the last day. */
export function daysLeftInMonth(today: string): number {
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate() - d;
}

export const isScanDay = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay() === SCAN_WEEKDAY;

/** Weekly scans in the given number of days after today. */
function scansAhead(today: string, days: number): number {
  let scans = 0;
  for (let i = 1; i <= days; i++) if (isScanDay(new Date((dayNumber(today) + i) * DAY).toISOString().slice(0, 10))) scans++;
  return scans;
}

export function searchesLeft(kind: 'weekly' | 'hand', now: { today: string; used: number; stepsLeftToday: number; quota: Quota | null }): number {
  const { today, used, stepsLeftToday, quota } = now;
  // What the weekly scans could still use, so searches by hand always leave room for them.
  const setAside = (days: number) => (kind === 'weekly' ? 0 : stepsLeftToday + SCAN_STEPS * scansAhead(today, days));
  const ours = MONTH_CAP - used - setAside(daysLeftInMonth(today));
  if (!quota) return Math.max(0, ours);
  const daysToRenewal = quota.renews ? dayNumber(quota.renews) - dayNumber(today) - 1 : daysLeftInMonth(today);
  const theirs = quota.left - setAside(daysToRenewal);
  return Math.max(0, Math.min(ours, theirs));
}
