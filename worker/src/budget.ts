// How many searches may still be spent. SerpApi's free plan has 250 a month; Fly-Bean stops at 240.
export const MONTH_CAP = 240;
export const DEAL_STEPS = 3; // one deals search per trip length
export const SCAN_STEPS = 6; // the deals searches, then three price checks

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

/** Searches the daily scans could use at most, so searches by hand always leave room for them. */
const setAside = (stepsLeftToday: number, daysAfterToday: number) => stepsLeftToday + SCAN_STEPS * Math.max(0, daysAfterToday);

export function searchesLeft(kind: 'daily' | 'hand', now: { today: string; used: number; stepsLeftToday: number; quota: Quota | null }): number {
  const { today, used, stepsLeftToday, quota } = now;
  const daily = kind === 'daily';
  const ours = MONTH_CAP - used - (daily ? 0 : setAside(stepsLeftToday, daysLeftInMonth(today)));
  if (!quota) return Math.max(0, ours);
  const daysToRenewal = quota.renews ? dayNumber(quota.renews) - dayNumber(today) - 1 : daysLeftInMonth(today);
  const theirs = quota.left - (daily ? 0 : setAside(stepsLeftToday, daysToRenewal));
  return Math.max(0, Math.min(ours, theirs));
}
