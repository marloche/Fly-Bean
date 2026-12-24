// Scores, ranks and explains found flights. Shared by the app and the Worker, so it touches no storage and no network.
import rankingJson from '../data/ranking.json';
import { fmtUsd } from './money';
import type { Trip, Zone } from './types';

export type TripLength = 'weekend' | 'week' | 'two-weeks';
export type Tier = 'unreal' | 'great' | 'good';
export type DayPrice = [day: string, cents: number];
export type Ranking = typeof rankingJson;

export const RANKING: Ranking = rankingJson;

/** What a price check said. Price, airline, stops and time all belong to the same flight. */
export interface PriceCheck {
  at: string; // ISO time
  priceCents: number;
  airline: string;
  airlineCode: string;
  stops: number;
  minutes: number | null;
  typical: [low: number, high: number] | null;
  history: DayPrice[]; // oldest first, can be empty
}

export interface DealOption {
  id: string;
  from: string;
  to: string;
  out: string; // YYYY-MM-DD
  back: string;
  length: TripLength;
  miles: number | null;
  priceCents: number;
  usualCents: number | null;
  airline: string;
  airlineCode: string;
  stops: number; // way out only
  minutes: number | null; // way out only
  link: string;
  check: PriceCheck | null;
  seen: DayPrice[]; // prices Fly-Bean saw itself, oldest first
}

export interface Destination {
  id: string;
  city: string;
  country: string;
  region: Zone | null;
  photo: string | null;
  options: DealOption[];
}

export interface FindsFile {
  scannedAt: string; // ISO time
  homes: string[];
  places: Destination[];
}

export interface Rated {
  option: DealOption;
  checked: boolean;
  priceCents: number;
  airline: string;
  airlineCode: string;
  stops: number;
  minutes: number | null;
  under: number | null; // share under usual: 0.43 = 43%
  typical: [number, number] | null;
  history: DayPrice[]; // empty when there is none to trust
  historyFrom: 'google' | 'own' | null;
  lowCents: number | null;
  days: number; // how many days the history covers
  rough: 'stops' | 'slow' | 'unknown' | null; // why it can't be Great or Unreal
  score: number;
  tier: Tier | null; // null = not worth showing
}

export interface Find extends Rated {
  place: Destination;
  others: Rated[];
}

const share = (x: number) => Math.max(0, Math.min(1, x));
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
const span = (h: DayPrice[]) => (h.length < 2 ? 0 : Math.round(dayNumber(h[h.length - 1][0]) - dayNumber(h[0][0])));

/** Rough nonstop flight time for a distance. */
export const nonstopMinutes = (miles: number, r: Ranking = RANKING) => Math.round(r.nonstop.baseMinutes + miles / r.nonstop.milesPerMinute);

export function rate(option: DealOption, r: Ranking = RANKING): Rated {
  // Once a flight is checked, everything shown comes from the check, even when it costs more than the deal said.
  const flight = option.check ?? option;
  const price = flight.priceCents;
  const usual = option.usualCents;
  const google = option.check && option.check.history.length > 1 ? option.check.history : null;
  const own = !google && new Set(option.seen.map(([day]) => day)).size >= r.ownHistoryDays ? option.seen : null;
  const history = google ?? own ?? [];
  const low = history.length ? Math.min(...history.map(([, cents]) => cents)) : null;
  const typical = option.check?.typical ?? null;

  const ratio = option.miles !== null && flight.minutes !== null ? flight.minutes / nonstopMinutes(option.miles, r) : null;
  const rough =
    flight.stops > r.limits.maxStops ? 'stops' : ratio !== null && ratio > r.limits.maxTimeRatio ? 'slow' : ratio === null && flight.stops > 0 ? 'unknown' : null;

  const stopsShare = r.stopsShare[Math.min(flight.stops, r.stopsShare.length - 1)];
  const timeShare = ratio === null ? stopsShare : share((r.timeShare.zeroFrom - ratio) / (r.timeShare.zeroFrom - r.timeShare.fullUpTo));
  const historyShare = history.length ? history.filter(([, cents]) => cents >= price).length / history.length : r.noHistoryShare;
  const under = usual ? (usual - price) / usual : null;
  const score =
    under === null
      ? 0
      : r.weights.discount * share((under * 100) / r.fullDiscountPct) + r.weights.history * historyShare + (r.weights.quality * (stopsShare + timeShare)) / 2;

  // Whole-number maths, so exactly 35% under counts as 35%.
  const underBy = (pct: number) => usual !== null && (usual - price) * 100 >= pct * usual;
  const canShine = option.check !== null && rough === null;
  const tier: Tier | null =
    canShine && google && low !== null && price <= low && underBy(r.tiers.unrealPct)
      ? 'unreal'
      : canShine && typical && price < typical[0] && underBy(r.tiers.greatPct)
        ? 'great'
        : underBy(r.tiers.goodPct)
          ? 'good'
          : null;

  return {
    option,
    checked: option.check !== null,
    priceCents: price,
    airline: flight.airline,
    airlineCode: flight.airlineCode,
    stops: flight.stops,
    minutes: flight.minutes,
    under,
    typical,
    history,
    historyFrom: google ? 'google' : own ? 'own' : null,
    lowCents: low,
    days: span(history),
    rough,
    score: Math.round(score),
    tier,
  };
}

const hours = (minutes: number) => `${Math.round(minutes / 60)}h`;

/** Why a find ranked, in real numbers only: the lead ("43% under usual") and the rest ("lowest in 60 days"). */
export function reason(f: Rated, r: Ranking = RANKING): { lead: string; rest: string } {
  const lead = f.under === null ? 'No usual price to compare' : `${Math.round(f.under * 100)}% under usual`;
  let rest: string;
  if (f.lowCents === null) rest = f.checked ? 'no price history for these dates' : 'price history not checked yet';
  else if (f.priceCents <= f.lowCents) rest = f.historyFrom === 'own' ? `lowest Fly-Bean has seen in ${f.days} days` : `lowest in ${f.days} days`;
  else {
    const gap = fmtUsd(f.priceCents - f.lowCents);
    rest = f.historyFrom === 'own' ? `${gap} above the lowest Fly-Bean has seen` : `${gap} above its ${f.days}-day low`;
  }
  if (f.rough === 'stops') rest += `, but ${f.stops} stops`;
  if (f.rough === 'slow' && f.minutes !== null && f.option.miles !== null)
    rest += `, but ${hours(f.minutes)} instead of about ${hours(nonstopMinutes(f.option.miles, r))}`;
  return { lead, rest };
}

/** What a one-route search says about its price, in real numbers only. */
export function routeReason(a: { priceCents: number; typical: [number, number] | null; history: DayPrice[]; checked: boolean }): string {
  if (!a.checked) return "From the price calendar. I couldn't check it against its history.";
  const typical = a.typical ? ` Typical is ${fmtUsd(a.typical[0])} to ${fmtUsd(a.typical[1])}.` : '';
  if (a.history.length < 2) return `Google has no price history for these dates.${typical}`;
  const low = Math.min(...a.history.map(([, cents]) => cents));
  const days = span(a.history);
  return (a.priceCents <= low ? `Lowest in ${days} days.` : `${fmtUsd(a.priceCents - low)} above its ${days}-day low.`) + typical;
}

const TIER_ORDER: Tier[] = ['unreal', 'great', 'good'];
const tierRank = (t: Tier | null) => (t ? TIER_ORDER.indexOf(t) : TIER_ORDER.length);
const byRank = (a: Rated, b: Rated) => tierRank(a.tier) - tierRank(b.tier) || b.score - a.score || a.priceCents - b.priceCents;

export interface Filters {
  length: TripLength | 'any';
  region: Zone | 'any';
  nonstop: boolean;
  maxCents: number | null;
}
export const NO_FILTERS: Filters = { length: 'any', region: 'any', nonstop: false, maxCents: null };
export const isFiltered = (f: Filters) => f.length !== 'any' || f.region !== 'any' || f.nonstop || f.maxCents !== null;

/** One find per destination: its best option that fits the filters. Best tier first, then score. */
export function rankFinds(places: Destination[], filters: Filters, today: string, r: Ranking = RANKING): Find[] {
  const finds: Find[] = [];
  for (const place of places) {
    if (filters.region !== 'any' && place.region !== filters.region) continue;
    const rated = place.options.filter((o) => o.out > today).map((o) => rate(o, r));
    const best = rated
      .filter(
        (x) =>
          x.tier !== null &&
          (filters.length === 'any' || x.option.length === filters.length) &&
          (!filters.nonstop || x.stops === 0) &&
          (filters.maxCents === null || x.priceCents <= filters.maxCents),
      )
      .sort(byRank)[0];
    if (best) finds.push({ ...best, place, others: rated.filter((x) => x !== best).sort((a, b) => a.priceCents - b.priceCents) });
  }
  return finds.sort(byRank);
}

/** A find as a trip the Compare page can open. It isn't saved until the user says so. */
export const tripFromFind = (f: Rated, region: Zone | null, now: string): Trip => ({
  id: `find-${f.option.id}-${f.priceCents}`, // the same flight at a new price is a new trip
  createdAt: now,
  updatedAt: now,
  from: f.option.from,
  to: f.option.to,
  round: true,
  depart: f.option.out,
  ret: f.option.back,
  travelers: 1,
  cabin: 'economy',
  cashCents: f.priceCents,
  boostCpp: null,
  overrides: {},
  flight: { airline: f.airline, airlineCode: f.airlineCode, stops: f.stops, zone: region, miles: f.option.miles },
});
