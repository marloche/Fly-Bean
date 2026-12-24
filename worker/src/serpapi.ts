// Requests to SerpApi and plain readings of its answers. Field names checked against its docs on 2026-12-23.
import type { DayPrice, PriceCheck, TripLength } from '../../src/logic/finds';
import type { Problem } from '../../src/live/api';
import type { Cabin } from '../../src/logic/types';
import type { Quota } from './budget';

const SEARCH = 'https://serpapi.com/search.json';
const ACCOUNT = 'https://serpapi.com/account.json';
const COMMON = { hl: 'en', gl: 'us', currency: 'USD', adults: '1' }; // one adult, so every price is per person
const ALWAYS = 'error,search_metadata.status';

export type Params = Record<string, string>;

const DURATION: Record<TripLength, string> = { week: '1', weekend: '2', 'two-weeks': '3' };
const CLASS: Record<Cabin, string> = { economy: '1', premium: '2', business: '3', first: '4' };

export const dealsParams = (homes: string[], length: TripLength): Params => ({
  ...COMMON,
  engine: 'google_flights_deals',
  departure_id: homes.join(','),
  travel_duration: DURATION[length],
  json_restrictor: `${ALWAYS},deals[].{destination_id,name,country,price,average_price,discount_percentage,flight_link,thumbnail,outbound_date,return_date,departure_airport_code,arrival_airport_code,flight_duration,stops,airline,airline_code}`,
});

const FLIGHT = '{price,total_duration,flights[].{airline,flight_number,departure_airport.id,arrival_airport.id}}';

export const flightsParams = (t: { from: string[]; to: string[]; out: string; back: string; cabin: Cabin }): Params => ({
  ...COMMON,
  engine: 'google_flights',
  departure_id: t.from.join(','),
  arrival_id: t.to.join(','),
  outbound_date: t.out,
  ...(t.back ? { type: '1', return_date: t.back } : { type: '2' }),
  travel_class: CLASS[t.cabin],
  deep_search: 'true', // the same prices Google Flights shows in a browser
  json_restrictor: `${ALWAYS},search_metadata.google_flights_url,best_flights[].${FLIGHT},other_flights[].${FLIGHT},price_insights.{typical_price_range,price_history}`,
});

export const calendarParams = (t: { from: string; to: string; start: string; end: string; nights: number | null; cabin: Cabin }): Params => ({
  ...COMMON,
  engine: 'google_flights_calendar',
  departure_id: t.from,
  arrival_id: t.to,
  date_range_start: t.start,
  date_range_end: t.end,
  ...(t.nights === null ? { type: '2' } : { type: '1', round_trip_days: String(t.nights) }),
  travel_class: CLASS[t.cabin],
  json_restrictor: `${ALWAYS},prices[].{outbound_date,return_date,price}`,
});

export type Answer = { ok: true; body: Record<string, unknown> } | { ok: false; problem: Problem; counted: boolean };
export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Sends one search. Says whether a failed one still counts against the month. */
export async function search(params: Params, key: string, fetcher: Fetch): Promise<Answer> {
  let res: Response;
  try {
    res = await fetcher(`${SEARCH}?${new URLSearchParams({ ...params, api_key: key })}`, { signal: AbortSignal.timeout(90_000) });
  } catch {
    return { ok: false, problem: 'search-down', counted: true }; // no answer: SerpApi may have counted it, so we do too
  }
  if (res.status === 401 || res.status === 403) return { ok: false, problem: 'bad-key', counted: false };
  if (res.status === 429) return { ok: false, problem: 'no-searches', counted: false };
  if (!res.ok) return { ok: false, problem: 'search-down', counted: false };
  try {
    const body = (await res.json()) as Record<string, unknown>;
    const status = (body.search_metadata as { status?: string } | undefined)?.status;
    if (status !== 'Success') return { ok: false, problem: 'search-down', counted: false };
    return { ok: true, body }; // "no results" is a success with an error text, and it counts
  } catch {
    return { ok: false, problem: 'search-down', counted: true };
  }
}

/** SerpApi's own counter. Asking is free. null = couldn't tell. */
export async function readQuota(key: string, fetcher: Fetch): Promise<Quota | 'bad-key' | null> {
  try {
    const res = await fetcher(`${ACCOUNT}?${new URLSearchParams({ api_key: key })}`, { signal: AbortSignal.timeout(10_000) });
    if (res.status === 401 || res.status === 403) return 'bad-key';
    const body = (await res.json()) as Record<string, unknown>;
    const left = num(body.total_searches_left) ?? num(body.plan_searches_left);
    if (!res.ok || left === null) return null;
    return { left, renews: isDay(body.plan_renewal_date) ? body.plan_renewal_date : null };
  } catch {
    return null;
  }
}

// ---- Reading answers. Anything missing or odd is skipped, never guessed. ----

const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const text = (x: unknown): string => (typeof x === 'string' ? x.trim() : '');
const rows = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter((r) => r !== null && typeof r === 'object') : []);
const cents = (x: unknown): number | null => {
  const n = num(x);
  return n !== null && n > 0 ? Math.round(n * 100) : null;
};
export const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isCode = (x: string) => /^[A-Z]{3}$/.test(x);
const isGoogle = (url: string) => url.startsWith('https://www.google.com/');

/** One deal, as stored between scans. */
export interface Deal {
  place: string;
  city: string;
  country: string;
  photo: string | null;
  from: string;
  to: string;
  out: string;
  back: string;
  priceCents: number;
  usualCents: number | null;
  airline: string;
  airlineCode: string;
  stops: number;
  minutes: number | null;
  link: string;
}

export function readDeals(body: Record<string, unknown>): Deal[] {
  const deals: Deal[] = [];
  for (const d of rows(body.deals)) {
    const [from, to] = [text(d.departure_airport_code), text(d.arrival_airport_code)];
    const price = cents(d.price);
    const stops = num(d.stops);
    const [city, link, photo] = [text(d.name), text(d.flight_link), text(d.thumbnail)];
    if (!city || !isCode(from) || !isCode(to) || price === null || stops === null || !isDay(d.outbound_date) || !isDay(d.return_date) || !isGoogle(link)) continue;
    const off = num(d.discount_percentage);
    // The usual price, or worked back from the discount when only that is there.
    const usual = cents(d.average_price) ?? (off !== null && off > 0 && off < 100 ? Math.round(price / (1 - off / 100)) : null);
    deals.push({
      place: text(d.destination_id) || to,
      city,
      country: text(d.country),
      photo: photo.startsWith('https://') ? photo : null,
      from,
      to,
      out: d.outbound_date,
      back: d.return_date,
      priceCents: price,
      usualCents: usual,
      airline: text(d.airline) || 'Airline not named',
      airlineCode: text(d.airline_code),
      stops,
      minutes: num(d.flight_duration),
      link,
    });
  }
  return deals;
}

export interface Flight extends PriceCheck {
  from: string;
  to: string;
  link: string | null;
}

/** The cheapest flight in an answer, with the price history that came with it. */
export function readFlights(body: Record<string, unknown>, at: string): Flight | null {
  let best: Omit<Flight, 'at' | 'typical' | 'history' | 'link'> | null = null;
  for (const f of [...rows(body.best_flights), ...rows(body.other_flights)]) {
    const price = cents(f.price);
    const legs = rows(f.flights);
    if (price === null || legs.length === 0) continue;
    const stops = legs.length - 1;
    if (best && (price > best.priceCents || (price === best.priceCents && stops >= best.stops))) continue;
    const names = [...new Set(legs.map((l) => text(l.airline)).filter(Boolean))];
    const codes = [...new Set(legs.map((l) => text(l.flight_number).split(' ')[0]).filter(Boolean))];
    best = {
      priceCents: price,
      airline: names.join(' + ') || 'Airline not named',
      airlineCode: codes.join('/'),
      stops,
      minutes: num(f.total_duration),
      from: text((legs[0].departure_airport as { id?: string } | undefined)?.id),
      to: text((legs[legs.length - 1].arrival_airport as { id?: string } | undefined)?.id),
    };
  }
  if (!best) return null;
  const insights = (body.price_insights ?? {}) as Record<string, unknown>;
  const range = Array.isArray(insights.typical_price_range) ? insights.typical_price_range.map(cents) : [];
  const [low, high] = [range[0] ?? null, range[1] ?? null];
  const link = text((body.search_metadata as { google_flights_url?: string } | undefined)?.google_flights_url);
  return {
    ...best,
    at,
    typical: low !== null && high !== null && low <= high ? [low, high] : null,
    history: readHistory(insights.price_history),
    link: isGoogle(link) ? link : null,
  };
}

/** [seconds, dollars] pairs to one lowest price per day, oldest first. */
function readHistory(x: unknown): DayPrice[] {
  const byDay = new Map<string, number>();
  for (const pair of Array.isArray(x) ? x : []) {
    if (!Array.isArray(pair)) continue;
    const [when, price] = [num(pair[0]), cents(pair[1])];
    if (when === null || price === null) continue;
    const date = new Date(when * 1000);
    if (Number.isNaN(date.getTime()) || date.getUTCFullYear() > 2100) continue;
    const day = date.toISOString().slice(0, 10);
    byDay.set(day, Math.min(byDay.get(day) ?? Infinity, price));
  }
  return [...byDay].sort(([a], [b]) => (a < b ? -1 : 1));
}

export interface CalendarDay {
  out: string;
  back: string;
  priceCents: number;
}

export const readCalendar = (body: Record<string, unknown>): CalendarDay[] =>
  rows(body.prices).flatMap((p) => {
    const price = cents(p.price);
    if (price === null || !isDay(p.outbound_date)) return [];
    return [{ out: p.outbound_date, back: isDay(p.return_date) ? p.return_date : '', priceCents: price }];
  });
