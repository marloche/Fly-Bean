// The cheap dates a flexible search found, and the one in use.
import type { RouteAnswer, RouteDate } from '../live/api';

export const sameDates = (a: { out: string; back: string }, b: { out: string; back: string }) => a.out === b.out && a.back === b.back;
const priceOf = (d: RouteDate) => d.answer?.priceCents ?? d.priceCents;

export const withinBudget = (dates: RouteDate[], budgetCents: number | null) => (budgetCents === null ? dates : dates.filter((d) => priceOf(d) <= budgetCents));

/** Keeps a price check with its date, so going back to it needs no new search. */
export const keepAnswer = (dates: RouteDate[], a: RouteAnswer): RouteDate[] => (a.checked ? dates.map((d) => (sameDates(d, a) ? { ...d, answer: a } : d)) : dates);

/** What to show for a date: its check, or the calendar's price marked as unchecked. */
export const answerFor = (d: RouteDate, from: string, to: string): RouteAnswer =>
  d.answer ?? { from, to, out: d.out, back: d.back, priceCents: d.priceCents, airline: '', stops: null, minutes: null, typical: null, history: [], link: null, checked: false };
