// One route, asked for by hand: exact dates (1 search), or the cheapest dates and then a price check on them (2 searches).
import type { Problem, RouteAnswer, RouteAsk } from '../../src/live/api';
import type { TripLength } from '../../src/logic/finds';
import { calendarParams, flightsParams, isDay, readCalendar, readFlights, type CalendarDay } from './serpapi';
import { dayOf, spend, type Ctx } from './spend';
import { savePrices, type SeenPrice } from './store';

const DAY = 86_400_000;
const NIGHTS: Record<TripLength, number> = { weekend: 2, week: 7, 'two-weeks': 14 };
const WINDOW = 180; // days ahead; the calendar allows 200

const isFriday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay() === 5;
function lengthOf(out: string, back: string): SeenPrice['length'] {
  const nights = back ? (Date.parse(back) - Date.parse(out)) / DAY : 0;
  return nights === 7 ? 'week' : nights === 14 ? 'two-weeks' : nights === 2 && isFriday(out) ? 'weekend' : '';
}

export function readAsk(x: unknown, today: string): RouteAsk | null {
  const a = x as RouteAsk;
  const codes = (c: unknown) => Array.isArray(c) && c.length > 0 && c.length <= 6 && c.every((v) => typeof v === 'string' && /^[A-Z]{3}$/.test(v));
  if (!a || typeof a !== 'object' || !codes(a.from) || !codes(a.to)) return null;
  if (!['economy', 'premium', 'business', 'first'].includes(a.cabin) || typeof a.round !== 'boolean' || typeof a.flexible !== 'boolean') return null;
  if (a.flexible) return !a.round || Object.hasOwn(NIGHTS, a.length) ? a : null;
  if (!isDay(a.out) || a.out < today) return null;
  if (a.round && (!isDay(a.back) || a.back < a.out)) return null;
  return a;
}

/** The cheapest day, earliest first on a tie. A weekend has to leave on a Friday. */
export const cheapest = (days: CalendarDay[], weekend: boolean): CalendarDay | null =>
  days.filter((d) => !weekend || isFriday(d.out)).reduce<CalendarDay | null>((best, d) => (!best || d.priceCents < best.priceCents ? d : best), null);

export async function searchRoute(ctx: Ctx, ask: RouteAsk): Promise<{ ok: true; answer: RouteAnswer | null } | { ok: false; problem: Problem }> {
  const at = ctx.now.toISOString();
  let { out, back } = ask;
  if (!ask.round) back = '';
  let calendar: CalendarDay | null = null;
  if (ask.flexible) {
    const ahead = (days: number) => dayOf(new Date(ctx.now.getTime() + days * DAY));
    // The calendar takes one airport per end, so a city group uses its first; the check below then looks at all of them.
    const [from, to] = [ask.from[0], ask.to[0]];
    const got = await spend(ctx, 'hand', calendarParams({ from, to, start: ahead(1), end: ahead(WINDOW), nights: ask.round ? NIGHTS[ask.length] : null, cabin: ask.cabin }));
    if (!got.ok) return got;
    const days = readCalendar(got.body);
    if (ask.cabin === 'economy') await savePrices(ctx.env.DB, at, days.map((d) => ({ ...d, from, to, length: lengthOf(d.out, d.back) })));
    calendar = cheapest(days, ask.round && ask.length === 'weekend');
    if (!calendar) return { ok: true, answer: null };
    out = calendar.out;
    back = calendar.back;
  }
  const got = await spend(ctx, 'hand', flightsParams({ from: ask.from, to: ask.to, out, back, cabin: ask.cabin }));
  const flight = got.ok ? readFlights(got.body, at) : null;
  if (flight) {
    const [from, to] = [flight.from || ask.from[0], flight.to || ask.to[0]];
    if (ask.cabin === 'economy') await savePrices(ctx.env.DB, at, [{ from, to, length: lengthOf(out, back), out, back, priceCents: flight.priceCents }]);
    const { priceCents, airline, stops, minutes, typical, history, link } = flight;
    return { ok: true, answer: { from, to, out, back, priceCents, airline, stops, minutes, typical, history, link, checked: true } };
  }
  // The dates are still worth having when only the check failed.
  if (calendar)
    return {
      ok: true,
      answer: { from: ask.from[0], to: ask.to[0], out, back, priceCents: calendar.priceCents, airline: '', stops: null, minutes: null, typical: null, history: [], link: null, checked: false },
    };
  return got.ok ? { ok: true, answer: null } : got;
}
