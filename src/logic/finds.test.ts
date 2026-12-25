import { describe, expect, it } from 'vitest';
import { NO_FILTERS, RANKING, nonstopMinutes, rankFinds, rate, reason, tripFromFind, type DayPrice, type DealOption, type Destination, type PriceCheck } from './finds';
import { AIRLINES, FACTS } from './data';
import { describeRoute } from './geo';
import { pointsVerdict } from './points';
import type { Settings, Zone } from './types';
import { addDays, fmtAge, fmtMinutes, fmtRange } from './dates';

const TODAY = '2026-12-23';

/** Daily prices ending today, falling evenly from high to low. */
const falling = (high: number, low: number, days = 60): DayPrice[] =>
  Array.from({ length: days + 1 }, (_, i) => [addDays(TODAY, i - days), Math.round(high - ((high - low) * i) / days)]);

const check = (over: Partial<PriceCheck> = {}): PriceCheck => ({
  at: `${TODAY}T09:20:00Z`,
  priceCents: 18_700,
  airline: 'JetBlue',
  airlineCode: 'B6',
  stops: 0,
  minutes: 185,
  typical: [26_000, 39_000],
  history: falling(36_000, 18_700),
  ...over,
});

const option = (over: Partial<DealOption> = {}): DealOption => ({
  id: 'FLL-JFK-2027-03-12-2027-03-19',
  from: 'FLL',
  to: 'JFK',
  out: '2027-03-12',
  back: '2027-03-19',
  length: 'week',
  miles: 1_069,
  priceCents: 18_700,
  usualCents: 32_800,
  airline: 'JetBlue',
  airlineCode: 'B6',
  stops: 0,
  minutes: 185,
  link: 'https://www.google.com/travel/flights',
  check: check(),
  seen: [],
  ...over,
});

const place = (id: string, options: DealOption[], over: Partial<Destination> = {}): Destination => ({
  id,
  city: id,
  country: 'United States',
  region: 'NA',
  photo: null,
  options,
  ...over,
});

const line = (o: DealOption) => {
  const { lead, rest } = reason(rate(o));
  return `${lead}, ${rest}`;
};

describe('tiers', () => {
  it('Unreal: checked, at the lowest price in its history, 35% or more under usual', () => {
    expect(rate(option()).tier).toBe('unreal');
    expect(rate(option({ usualCents: 28_770 })).tier).toBe('unreal'); // exactly 35.0% under
    expect(rate(option({ usualCents: 28_700 })).tier).toBe('great'); // 34.8% under
  });
  it('one dollar above the low is Great, not Unreal', () => {
    expect(rate(option({ check: check({ priceCents: 18_800 }) })).tier).toBe('great');
  });
  it('Great: checked, below the typical range, 20% or more under usual', () => {
    const at = (priceCents: number, usualCents: number, typical: [number, number] = [26_000, 39_000]) =>
      rate(option({ usualCents, check: check({ priceCents, typical, history: falling(36_000, 15_000) }) })).tier;
    expect(at(24_000, 30_000)).toBe('great');
    expect(at(24_100, 30_000)).toBe('good'); // 19.7% under
    expect(at(26_000, 40_000)).toBe('good'); // 35% under, but not below the typical range
  });
  it('Good needs 10% under usual, and anything weaker is hidden', () => {
    const unchecked = (priceCents: number) => rate(option({ priceCents, usualCents: 20_000, check: null })).tier;
    expect(unchecked(18_000)).toBe('good');
    expect(unchecked(18_100)).toBeNull();
  });
  it('an unchecked find is never better than Good', () => {
    expect(rate(option({ priceCents: 5_000, check: null })).tier).toBe('good');
  });
  it('2 stops, or over 2.5 times the nonstop estimate, caps it at Good', () => {
    expect(nonstopMinutes(1_069)).toBe(174);
    expect(rate(option({ check: check({ stops: 2, minutes: 400 }) }))).toMatchObject({ tier: 'good', rough: 'stops' });
    expect(rate(option({ check: check({ stops: 1, minutes: 435 }) }))).toMatchObject({ tier: 'unreal', rough: null }); // exactly 2.5
    expect(rate(option({ check: check({ stops: 1, minutes: 436 }) }))).toMatchObject({ tier: 'good', rough: 'slow' });
  });
  it('with no distance, only a nonstop can be better than Good', () => {
    expect(rate(option({ miles: null })).tier).toBe('unreal');
    expect(rate(option({ miles: null, check: check({ stops: 1, minutes: 300 }) }))).toMatchObject({ tier: 'good', rough: 'unknown' });
  });
});

describe('missing data', () => {
  it('no usual price: scores 0 and stays hidden', () => {
    expect(rate(option({ usualCents: null }))).toMatchObject({ under: null, score: 0, tier: null });
  });
  it('no price history: half marks for that part, and it cannot be Unreal', () => {
    const none = rate(option({ check: check({ history: [] }) }));
    const full = rate(option());
    expect(none).toMatchObject({ tier: 'great', historyFrom: null, lowCents: null });
    expect(full.score - none.score).toBe(RANKING.weights.history / 2);
  });
  it('no typical range: cannot be Great', () => {
    expect(rate(option({ check: check({ priceCents: 18_800, typical: null }) })).tier).toBe('good');
    expect(rate(option({ check: check({ typical: null, history: [] }) })).tier).toBe('good');
  });
});

describe('score', () => {
  it('is 50 discount + 30 history + 20 quality', () => {
    expect(RANKING.weights).toEqual({ discount: 50, history: 30, quality: 20 });
    expect(rate(option({ usualCents: 37_400 })).score).toBe(100); // half price, at its low, nonstop
    expect(rate(option({ usualCents: 24_933 })).score).toBe(75); // 25% under = half the discount points
  });
  it('drops when the check costs more than the deal said', () => {
    const deal = option({ priceCents: 15_000 });
    const pricier = rate({ ...deal, check: check({ priceCents: 24_000, history: falling(36_000, 20_000) }) });
    expect(pricier.priceCents).toBe(24_000);
    expect(Math.round(pricier.under! * 100)).toBe(27);
    expect(pricier.score).toBeLessThan(rate({ ...deal, check: check({ priceCents: 15_000, history: falling(36_000, 15_000) }) }).score);
  });
  it('takes airline, stops and time from the checked flight, so they match its price', () => {
    const r = rate(option({ airline: 'Spirit', stops: 1, minutes: 300, check: check({ airline: 'Delta', airlineCode: 'DL' }) }));
    expect(r).toMatchObject({ airline: 'Delta', airlineCode: 'DL', stops: 0, minutes: 185 });
  });
});

describe('own price history', () => {
  const seen = falling(30_000, 18_700, 23);
  it('counts after 8 days with a sighting, but never earns Great or Unreal', () => {
    expect(rate(option({ check: null, seen }))).toMatchObject({ historyFrom: 'own', days: 23, tier: 'good' });
    expect(rate(option({ check: null, seen: seen.slice(-7) }))).toMatchObject({ historyFrom: null, days: 0 });
  });
});

describe('reasons use real numbers', () => {
  it('says how low, and against what', () => {
    expect(line(option())).toBe('43% under usual, lowest in 60 days');
    expect(line(option({ check: check({ priceCents: 19_900 }) }))).toBe('39% under usual, $12 above its 60-day low');
    expect(line(option({ check: null, seen: falling(30_000, 18_700, 23) }))).toBe('43% under usual, lowest Fly-Bean has seen in 23 days');
  });
  it('says when there is no history instead of inventing one', () => {
    expect(line(option({ check: null }))).toBe('43% under usual, price history not checked yet');
    expect(line(option({ check: check({ history: [] }) }))).toBe('43% under usual, no price history for these dates');
  });
  it('says what holds a cheap flight back', () => {
    expect(line(option({ check: check({ stops: 2, minutes: 400 }) }))).toBe('43% under usual, lowest in 60 days, but 2 stops');
    expect(line(option({ check: check({ stops: 1, minutes: 540 }) }))).toBe('43% under usual, lowest in 60 days, but 9h instead of about 3h');
  });
});

describe('ranking', () => {
  const week = option();
  const weekend = option({ id: 'weekend', to: 'LGA', out: '2027-02-05', back: '2027-02-07', length: 'weekend', priceCents: 21_000, check: null });
  const oneStop = option({ id: 'one-stop', priceCents: 16_000, stops: 1, minutes: 330, check: null });

  it('shows one card per destination, with the rest under others', () => {
    const finds = rankFinds([place('New York', [weekend, week, oneStop])], NO_FILTERS, TODAY);
    expect(finds).toHaveLength(1);
    expect(finds[0].option.id).toBe(week.id);
    expect(finds[0].others.map((o) => o.option.id)).toEqual(['one-stop', 'weekend']);
  });
  it('puts the better tier first even when its score is lower', () => {
    const great = option({ id: 'great', usualCents: 25_000, check: check({ typical: [20_000, 30_000] }) });
    const cheapButRough = option({ id: 'rough', usualCents: 40_000, check: check({ stops: 2, minutes: 400 }) });
    expect(rate(cheapButRough).score).toBeGreaterThan(rate(great).score);
    const finds = rankFinds([place('A', [cheapButRough]), place('B', [great])], NO_FILTERS, TODAY);
    expect(finds.map((f) => f.option.id)).toEqual(['great', 'rough']);
  });
  it('filters pick the best option that fits, not just hide cards', () => {
    const places = [place('New York', [weekend, week, oneStop]), place('Paris', [option({ id: 'paris' })], { region: 'EU' })];
    const ids = (f: Partial<typeof NO_FILTERS>) => rankFinds(places, { ...NO_FILTERS, ...f }, TODAY).map((x) => x.option.id);
    expect(ids({ length: 'weekend' })).toEqual(['weekend']);
    expect(ids({ region: 'EU' })).toEqual(['paris']);
    expect(ids({ maxCents: 17_000 })).toEqual(['one-stop']);
    expect(ids({ maxCents: 17_000, nonstop: true })).toEqual([]);
  });
  it('leaves out trips that already left and finds nobody should see', () => {
    expect(rankFinds([place('A', [option({ out: TODAY })])], NO_FILTERS, TODAY)).toEqual([]);
    expect(rankFinds([place('A', [option({ usualCents: null })])], NO_FILTERS, TODAY)).toEqual([]);
  });
});

describe('opening a find in Compare', () => {
  it('carries the checked price and the dates over as a one-person round trip', () => {
    const trip = tripFromFind(rate(option({ priceCents: 17_000 })), 'NA', `${TODAY}T15:00:00Z`);
    expect(trip).toMatchObject({ from: 'FLL', to: 'JFK', round: true, depart: '2027-03-12', ret: '2027-03-19', travelers: 1, cabin: 'economy', cashCents: 18_700 });
  });
  it('is a new trip once the price moves', () => {
    const id = (cents: number) => tripFromFind(rate(option({ check: check({ priceCents: cents }) })), 'NA', TODAY).id;
    expect(id(18_700)).toBe(id(18_700));
    expect(id(18_700)).not.toBe(id(19_900));
  });
});

describe('points check on a find', () => {
  const settings: Settings = { balance: 100_000, homeAirports: ['FLL', 'MIA'], thresholds: { good: 1.5, poor: 1 }, bonuses: [] };
  const verdict = (over: Partial<DealOption>, region: Zone | null = 'NA', s = settings) => {
    const trip = tripFromFind(rate(option({ check: null, ...over })), region, TODAY);
    return pointsVerdict(trip, describeRoute(trip.from, trip.to), FACTS, s, TODAY);
  };
  it('works when a partner that books the airline beats the portal', () => {
    expect(verdict({})).toMatchObject({ kind: 'works', partner: 'JetBlue', chasePoints: 14_000 });
    expect((verdict({}) as { cpp: number }).cpp).toBeCloseTo(1.342, 3); // points round up to the next 100
  });
  it('only counts partners that can book the airline', () => {
    expect(verdict({ airlineCode: 'DL' })).toEqual({ kind: 'unknown', partner: 'Air France-KLM' });
    expect(verdict({ airlineCode: 'UA' })).toEqual({ kind: 'unknown', partner: 'United' });
    expect(verdict({ airlineCode: 'AA/BA' }, 'EU')).toEqual({ kind: 'unknown', partner: 'British Airways' });
    expect(verdict({ airlineCode: 'AA/DL' })).toEqual({ kind: 'cash' });
  });
  it('says pay cash when the portal is the only way', () => {
    expect(verdict({ airlineCode: 'F9' })).toEqual({ kind: 'cash' });
    expect(verdict({ airlineCode: '' })).toEqual({ kind: 'cash' });
    expect(verdict({ to: 'ZZZ' }, null)).toEqual({ kind: 'cash' });
  });
  it('does not estimate a per-flight chart when there are stops', () => {
    const far = { airlineCode: 'AA', to: 'JFK', priceCents: 60_000, usualCents: 90_000 };
    expect(verdict(far)).toMatchObject({ kind: 'works', partner: 'British Airways' });
    expect(verdict({ ...far, stops: 1 })).toEqual({ kind: 'unknown', partner: 'British Airways' });
  });
  it('does not work when the balance falls short', () => {
    expect(verdict({}, 'NA', { ...settings, balance: 5_000 })).toEqual({ kind: 'cash' });
  });
  it('has a source and date per airline, and only real partners', () => {
    const ids = FACTS.partners.map((p) => p.id);
    for (const a of AIRLINES) {
      expect(a.source).toMatch(/^https:/);
      expect(a.verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const id of [...a.partners, ...(a.estimates ?? [])]) expect(ids).toContain(id);
    }
    expect(new Set(AIRLINES.map((a) => a.code)).size).toBe(AIRLINES.length);
  });
});

describe('dates on cards', () => {
  it('writes ranges, flight times and ages', () => {
    expect(fmtRange('2027-03-12', '2027-03-19')).toBe('Mar 12–19');
    expect(fmtRange('2027-02-26', '2027-03-05')).toBe('Feb 26–Mar 5');
    expect(fmtMinutes(185)).toBe('3h 5m');
    expect(fmtMinutes(120)).toBe('2h');
    expect(fmtMinutes(45)).toBe('45m');
    const now = Date.parse('2026-12-23T15:00:00Z');
    expect(fmtAge('2026-12-23T14:59:40Z', now)).toBe('just now');
    expect(fmtAge('2026-12-23T14:20:00Z', now)).toBe('40 minutes ago');
    expect(fmtAge('2026-12-23T14:00:00Z', now)).toBe('1 hour ago');
    expect(fmtAge('2026-12-23T09:20:00Z', now)).toBe('5 hours ago');
    expect(fmtAge('2026-12-20T09:20:00Z', now)).toBe('3 days ago');
  });
});
