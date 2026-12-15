import type { Badge, Band, Bonus, CheckItem, Facts, Option, Partner, Pricing, Settings, Thresholds, Trip } from './types';
import type { Route } from './geo';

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

export interface Comparison {
  options: Option[]; // ranked, best cents per point first
  check: CheckItem[]; // partners that fly the route but need a price typed in
  best: Option | null; // best option the balance covers that isn't poor value
}

export function compare(trip: Trip, route: Route, facts: Facts, settings: Settings, today: string): Comparison {
  const legs = trip.round ? 2 : 1;
  const people = trip.travelers;
  const t = settings.thresholds;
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
    if (!pricing) continue;
    const entered = trip.overrides[partner.id];
    let miles: number | null = null;
    let tax = 0;
    let note: string | undefined;

    if (entered) {
      miles = entered.points;
      tax = entered.taxCents;
    } else if (trip.cabin === 'economy' && pricing.kind === 'fare') {
      tax = pricing.taxPerOneWayCents * legs;
      if (trip.cashCents > tax) miles = roundUpTo((trip.cashCents - tax) / pricing.valueCpp, 100);
      note = pricing.note;
    } else if (trip.cabin === 'economy' && pricing.kind === 'distance' && route.miles !== null) {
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
