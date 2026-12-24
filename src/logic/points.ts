import type { AirlinePartners, Badge, Band, Bonus, CheckItem, Facts, Option, Partner, PointsVerdict, Pricing, Settings, Thresholds, Trip } from './types';
import { findPlace, routeKey, type Route } from './geo';
import { AIRLINES } from './data';

/** Cents of cash saved per Chase point: (cash - award taxes) / points. */
export function cpp(cashCents: number, taxCents: number, points: number): number {
  if (points <= 0) return 0;
  return (cashCents - taxCents) / points;
}

export function badgeFor(value: number, t: Thresholds): Badge {
  if (value >= t.good) return 'good';
  if (value < t.poor) return 'poor';
  return 'ok';
}

/** Biggest transfer bonus running today for a partner, in percent. */
export function activeBonus(bonuses: Bonus[], partnerId: string, today: string): number {
  return bonuses.filter((b) => b.partnerId === partnerId && b.ends >= today).reduce((m, b) => Math.max(m, b.pct), 0);
}

/** Chase points needed to end up with `miles` in the partner program. */
export const chasePointsFor = (miles: number, ratio: number, bonusPct: number) => miles / (ratio * (1 + bonusPct / 100));

export const roundUpTo = (n: number, step: number) => Math.ceil(n / step - 1e-9) * step;

/** One-way award price for a flight distance, or null when the chart doesn't cover it. */
export function bandPoints(bands: Band[], miles: number): number | null {
  const band = bands.find((b) => b.maxMiles === null || miles <= b.maxMiles);
  return band ? band.points : null;
}

export const pricingFor = (partner: Partner, key: string | null): Pricing | undefined =>
  key ? partner.routes[key] : undefined;

/** Partners that can book every airline on the flight ("AA/BA"), best known first. */
export function bookedBy(airlineCode: string): { partners: string[]; estimates: string[] } {
  const known = airlineCode.split('/').map((code) => AIRLINES.find((a) => a.code === code));
  const everyone = (list: (a: AirlinePartners) => string[]) => {
    const [first, ...rest] = known.map((a) => (a ? list(a) : []));
    return first.filter((id) => rest.every((r) => r.includes(id)));
  };
  return { partners: everyone((a) => a.partners), estimates: everyone((a) => a.estimates ?? []) };
}

/** A found flight knows its own distance and region, even where Fly-Bean's airport list doesn't. */
export function flightRoute(trip: Trip, route: Route): Route {
  const from = findPlace(trip.from)?.zone;
  const f = trip.flight;
  return f && from && f.zone ? { ...route, key: routeKey(from, f.zone), miles: f.miles } : route;
}

export interface Comparison {
  options: Option[]; // ranked, best cents per point first
  check: CheckItem[]; // partners that fly the route but need a price typed in
  best: Option | null; // best option the balance covers that isn't poor value
}

export function compare(trip: Trip, given: Route, facts: Facts, settings: Settings, today: string): Comparison {
  const legs = trip.round ? 2 : 1;
  const people = trip.travelers;
  const t = settings.thresholds;
  const route = flightRoute(trip, given);
  const books = trip.flight ? bookedBy(trip.flight.airlineCode) : null;
  const options: Option[] = [];
  const check: CheckItem[] = [];

  // Chase Travel portal: pays the whole cash fare, so there are no award taxes.
  const portalCpp = trip.boostCpp ?? facts.portal.baseCpp;
  const portalPer = Math.ceil(trip.cashCents / portalCpp - 1e-9);
  const portalTotal = portalPer * people;
  const portalValue = portalCpp; // the portal's rate; rounding up to whole points changes it by a hair
  options.push({
    id: 'portal',
    name: 'Chase Travel portal',
    sub: trip.boostCpp ? `Points Boost ${trip.boostCpp}¢ you entered` : `${facts.portal.baseCpp}¢ base · check for a Points Boost`,
    source: trip.boostCpp ? 'entered' : 'estimate',
    ratio: 1,
    bonusPct: 0,
    milesPerPerson: portalPer,
    taxCentsPerPerson: 0,
    chaseExact: portalTotal,
    chaseToMove: portalTotal,
    cpp: portalValue,
    badge: badgeFor(portalValue, t),
    affordable: portalTotal <= settings.balance,
    left: settings.balance - portalTotal,
    bookUrl: 'https://www.chase.com/personal/credit-cards/ultimate-rewards',
  });

  for (const partner of facts.partners) {
    const pricing = pricingFor(partner, route.key);
    if (!pricing || (books && !books.partners.includes(partner.id))) continue;
    // Distance charts price each nonstop flight, so with stops there is no honest estimate.
    const canEstimate = trip.cabin === 'economy' && (!books || (books.estimates.includes(partner.id) && (pricing.kind !== 'distance' || trip.flight!.stops === 0)));
    const entered = trip.overrides[partner.id];
    let miles: number | null = null;
    let tax = 0;
    let note: string | undefined;

    if (entered) {
      miles = entered.points;
      tax = entered.taxCents;
    } else if (canEstimate && pricing.kind === 'fare') {
      tax = pricing.taxPerOneWayCents * legs;
      if (trip.cashCents > tax) miles = roundUpTo((trip.cashCents - tax) / pricing.valueCpp, 100);
      note = pricing.note;
    } else if (canEstimate && pricing.kind === 'distance' && route.miles !== null) {
      const oneWay = bandPoints(pricing.bands, route.miles);
      if (oneWay !== null) {
        miles = oneWay * legs;
        tax = pricing.taxPerOneWayCents * legs;
        note = pricing.note;
      }
    }

    if (miles === null || miles <= 0) {
      check.push({ partner, hint: pricing.kind === 'manual' ? pricing.hint : undefined });
      continue;
    }

    const bonusPct = activeBonus(settings.bonuses, partner.id, today);
    const exact = chasePointsFor(miles * people, partner.ratio, bonusPct);
    const toMove = roundUpTo(exact, facts.transferIncrement);
    const value = cpp(trip.cashCents * people, tax * people, exact);
    const ratioText = `${partner.ratio}:1 transfer`;
    options.push({
      id: partner.id,
      name: partner.name,
      sub: `${ratioText}${bonusPct ? ` + ${bonusPct}% bonus` : ''} · ${partner.program}`,
      source: entered ? 'entered' : 'estimate',
      ratio: partner.ratio,
      bonusPct,
      milesPerPerson: miles,
      taxCentsPerPerson: tax,
      chaseExact: exact,
      chaseToMove: toMove,
      cpp: value,
      badge: badgeFor(value, t),
      affordable: toMove <= settings.balance,
      left: settings.balance - toMove,
      bookUrl: partner.bookUrl,
      note,
      warning: partner.status === 'news-only' ? partner.statusNote : undefined,
    });
  }

  options.sort((a, b) => b.cpp - a.cpp);
  const best = options.find((o) => o.affordable && o.badge !== 'poor') ?? null;
  return { options, check, best };
}

/** The one-line answer for a found flight. The portal alone never counts as "points work". */
export function pointsVerdict(trip: Trip, route: Route, facts: Facts, settings: Settings, today: string): PointsVerdict {
  const { options, check } = compare(trip, route, facts, settings, today);
  const portal = options.find((o) => o.id === 'portal')!;
  const works = options.find((o) => o.id !== 'portal' && o.affordable && o.badge !== 'poor' && o.cpp > portal.cpp);
  if (works) return { kind: 'works', chasePoints: works.chaseToMove, partner: works.name, cpp: works.cpp };
  const order = bookedBy(trip.flight?.airlineCode ?? '').partners;
  const rank = (p: Partner) => (p.status === 'chase.com' ? 0 : 100) + order.indexOf(p.id);
  const unknown = check.map((c) => c.partner).sort((a, b) => rank(a) - rank(b))[0];
  return unknown ? { kind: 'unknown', partner: unknown.name } : { kind: 'cash' };
}
