import { describe, expect, it } from 'vitest';
import { AIRPORTS, CITIES, describeRoute, distanceMiles, findAirport, routeKey, searchPlaces } from './geo';
import { centsToText, fmtCpp, parseDollars, parseWhole } from './money';
import { activeBonus, badgeFor, bandPoints, chasePointsFor, compare, cpp, roundUpTo } from './points';
import { isExpired, matchRules } from './sweetSpots';
import { FACTS, RULES } from './data';
import { addDays } from './dates';
import { googleFlightsUrl } from './links';
import type { Settings, Trip } from './types';

const TODAY = '2026-12-15';

const settings = (over: Partial<Settings> = {}): Settings => ({
  balance: 100_000,
  homeAirports: ['FLL', 'MIA'],
  thresholds: { good: 1.5, poor: 1.0 },
  bonuses: [],
  ...over,
});

const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't1',
  createdAt: TODAY,
  updatedAt: TODAY,
  from: 'FLL',
  to: 'LAX',
  round: true,
  depart: '2027-03-12',
  ret: '2027-03-19',
  travelers: 1,
  cabin: 'economy',
  cashCents: 38_900,
  boostCpp: null,
  overrides: {},
  ...over,
});

const run = (t: Trip, s: Settings = settings(), today = TODAY) => compare(t, describeRoute(t.from, t.to), FACTS, s, today);
const byId = (r: ReturnType<typeof run>, id: string) => r.options.find((o) => o.id === id)!;

describe('money', () => {
  it('parses typed dollars into cents without floats', () => {
    expect(parseDollars('389')).toBe(38_900);
    expect(parseDollars('$1,234.5')).toBe(123_450);
    expect(parseDollars('0.07')).toBe(7);
    expect(parseDollars('12.345')).toBeNull();
    expect(parseDollars('abc')).toBeNull();
    expect(parseDollars('')).toBeNull();
  });
  it('parses whole numbers and formats', () => {
    expect(parseWhole('25,000')).toBe(25_000);
    expect(parseWhole('1.5')).toBeNull();
    expect(fmtCpp(1.5112)).toBe('1.51¢');
    expect(centsToText(38_900)).toBe('389');
    expect(centsToText(1_120)).toBe('11.20');
  });
});

describe('geo', () => {
  it('measures known distances', () => {
    const d = (a: string, b: string) => distanceMiles(findAirport(a)!, findAirport(b)!);
    expect(d('FLL', 'LAX')).toBeGreaterThan(2330);
    expect(d('FLL', 'LAX')).toBeLessThan(2355);
    expect(Math.abs(d('MIA', 'JFK') - 1089)).toBeLessThan(10);
    expect(Math.abs(d('JFK', 'LHR') - 3451)).toBeLessThan(15);
  });
  it('gives the same route key both ways', () => {
    expect(routeKey('NA', 'EU')).toBe('EU-NA');
    expect(routeKey('EU', 'NA')).toBe('EU-NA');
    expect(describeRoute('lhr', 'fll').key).toBe('EU-NA');
  });
  it('returns no key for unknown airports', () => {
    expect(describeRoute('FLL', 'XXX')).toMatchObject({ key: null, miles: null });
  });
});

describe('place search', () => {
  const codes = (q: string, n = 3) => searchPlaces(q).slice(0, n).map((p) => p.code);

  it('finds airports by city name, code, nickname or country', () => {
    expect(codes('los angeles', 1)).toEqual(['LAX']);
    expect(codes('lax', 1)).toEqual(['LAX']);
    expect(codes('disney', 1)).toEqual(['MCO']);
    expect(codes('jamaica', 1)).toEqual(['MBJ']);
    expect(codes('hawaii', 2).sort()).toEqual(['HNL', 'OGG']);
  });
  it('ignores accents and case', () => {
    expect(codes('CANCÚN', 1)).toEqual(['CUN']);
    expect(codes('sao paulo', 1)).toEqual(['GRU']);
  });
  it('puts the all-airports city group first', () => {
    expect(codes('new york', 3)).toEqual(['NYC', 'JFK', 'LGA']);
    expect(codes('paris', 1)).toEqual(['PAR']);
  });
  it('returns nothing for empty or unknown text', () => {
    expect(searchPlaces('   ')).toEqual([]);
    expect(searchPlaces('zzzzqq')).toEqual([]);
  });
  it('prices a city group from its first airport', () => {
    const r = describeRoute('FLL', 'NYC');
    expect(r.key).toBe('NA-NA');
    expect(r.miles).toBe(distanceMiles(findAirport('FLL')!, findAirport('JFK')!));
    expect(decodeURIComponent(googleFlightsUrl(trip({ to: 'NYC' })))).toContain('to New York on');
  });
  it('knows airports beyond the hand-picked ones, and lists those after', () => {
    expect(codes('boise')).toEqual(['BOI']);
    expect(codes('portland, me')).toEqual(['PWM']);
    expect(codes('portland')[0]).toBe('PDX');
    expect(findAirport('WAW')).toMatchObject({ city: 'Warsaw', country: 'Poland', zone: 'EU' });
    expect(describeRoute('MIA', 'CAI').key).toBe('AF-NA');
    expect(new Set(AIRPORTS.map((a) => a.code)).size).toBe(AIRPORTS.length);
    for (const a of AIRPORTS) expect(Math.abs(a.lat) <= 90 && Math.abs(a.lon) <= 180 && a.city !== '' && a.country !== '', a.code).toBe(true);
  });
  it('only groups airports that exist', () => {
    for (const c of CITIES) for (const a of c.airports) expect(AIRPORTS.some((x) => x.code === a), `${c.code} ${a}`).toBe(true);
  });
});

describe('cents per point', () => {
  it('subtracts award taxes from the cash price', () => {
    expect(cpp(38_900, 1_120, 25_000)).toBeCloseTo(1.5112, 4);
    expect(cpp(38_900, 0, 38_900)).toBe(1);
    expect(cpp(38_900, 0, 0)).toBe(0);
  });
  it('badges against the thresholds', () => {
    const t = { good: 1.5, poor: 1.0 };
    expect(badgeFor(1.5, t)).toBe('good');
    expect(badgeFor(1.0, t)).toBe('ok');
    expect(badgeFor(0.99, t)).toBe('poor');
    expect(badgeFor(1.2, { good: 1.2, poor: 1.1 })).toBe('good');
  });
});

describe('transfers', () => {
  it('converts miles to Chase points with ratio and bonus', () => {
    expect(chasePointsFor(25_000, 1, 0)).toBe(25_000);
    expect(chasePointsFor(25_000, 1, 25)).toBe(20_000);
    expect(chasePointsFor(1_500, 1.5, 0)).toBe(1_000);
  });
  it('rounds transfers up to 1,000-point steps', () => {
    expect(roundUpTo(20_000, 1_000)).toBe(20_000);
    expect(roundUpTo(20_001, 1_000)).toBe(21_000);
    expect(roundUpTo(30_224, 100)).toBe(30_300);
  });
  it('uses the biggest bonus still running', () => {
    const bonuses = [
      { partnerId: 'flying-blue', pct: 20, ends: '2026-12-31' },
      { partnerId: 'flying-blue', pct: 30, ends: '2026-12-01' },
      { partnerId: 'united', pct: 50, ends: '2026-12-31' },
    ];
    expect(activeBonus(bonuses, 'flying-blue', TODAY)).toBe(20);
    expect(activeBonus(bonuses, 'flying-blue', '2027-01-01')).toBe(0);
    expect(activeBonus(bonuses, 'southwest', TODAY)).toBe(0);
  });
  it('reads distance bands', () => {
    const bands = [
      { maxMiles: 500, points: 6_000 },
      { maxMiles: 1_500, points: 10_000 },
      { maxMiles: null, points: 22_500 },
    ];
    expect(bandPoints(bands, 500)).toBe(6_000);
    expect(bandPoints(bands, 501)).toBe(10_000);
    expect(bandPoints(bands, 9_000)).toBe(22_500);
    expect(bandPoints([{ maxMiles: 650, points: 13_500 }], 700)).toBeNull();
  });
});

describe('compare FLL to LAX, round trip, $389', () => {
  const r = run(trip());

  it('ranks by cents per point', () => {
    expect(r.options.map((o) => o.id)).toEqual(['aeroplan', 'jetblue', 'southwest', 'portal']);
  });
  it('prices the portal at 1 cent per point', () => {
    const p = byId(r, 'portal');
    expect(p.chaseToMove).toBe(38_900);
    expect(p.cpp).toBe(1);
    expect(p.left).toBe(61_100);
  });
  it('prices Aeroplan from its distance chart', () => {
    const a = byId(r, 'aeroplan');
    expect(a.milesPerPerson).toBe(25_000);
    expect(a.taxCentsPerPerson).toBe(1_120);
    expect(a.cpp).toBeCloseTo(1.511, 3);
    expect(a.badge).toBe('good');
    expect(r.best?.id).toBe('aeroplan');
  });
  it('estimates Southwest from the fare and rounds the transfer up', () => {
    const s = byId(r, 'southwest');
    expect(s.milesPerPerson).toBe(30_300);
    expect(s.chaseToMove).toBe(31_000);
    expect(s.badge).toBe('ok');
  });
  it('sends dynamic and out-of-chart partners to the check list', () => {
    expect(r.check.map((c) => c.partner.id)).toEqual(['british-airways', 'flying-blue', 'virgin-atlantic', 'united']);
  });
});

describe('compare: budget, travellers, entries', () => {
  it('marks what the balance covers', () => {
    const r = run(trip(), settings({ balance: 30_000 }));
    expect(byId(r, 'aeroplan').affordable).toBe(true);
    expect(byId(r, 'southwest').affordable).toBe(false);
    expect(byId(r, 'portal').affordable).toBe(false);
    expect(byId(r, 'portal').left).toBe(-8_900);
  });
  it('multiplies by travellers and rounds one combined transfer', () => {
    const r = run(trip({ travelers: 2 }));
    expect(byId(r, 'aeroplan').chaseToMove).toBe(50_000);
    expect(byId(r, 'southwest').chaseToMove).toBe(61_000);
    expect(byId(r, 'portal').chaseToMove).toBe(77_800);
  });
  it('uses a typed-in price and a transfer bonus', () => {
    const t = trip({ overrides: { united: { points: 30_000, taxCents: 1_120 } } });
    const r = run(t, settings({ bonuses: [{ partnerId: 'united', pct: 25, ends: '2026-12-31' }] }));
    const u = byId(r, 'united');
    expect(u.source).toBe('entered');
    expect(u.chaseExact).toBe(24_000);
    expect(u.cpp).toBeCloseTo(37_780 / 24_000, 6);
    expect(r.check.some((c) => c.partner.id === 'united')).toBe(false);
  });
  it('uses a Points Boost the user saw', () => {
    const p = byId(run(trip({ boostCpp: 1.5 })), 'portal');
    expect(p.chaseToMove).toBe(25_934);
    expect(p.badge).toBe('good');
  });
  it('only estimates economy', () => {
    const r = run(trip({ cabin: 'business' }));
    expect(r.options.map((o) => o.id)).toEqual(['portal']);
    expect(r.check.map((c) => c.partner.id)).toContain('aeroplan');
  });
  it('estimates nothing but the portal for unknown airports', () => {
    const r = run(trip({ to: 'ZZZ' }));
    expect(r.options.map((o) => o.id)).toEqual(['portal']);
    expect(r.check).toEqual([]);
  });
  it('says cash when nothing beats the poor line', () => {
    const r = run(trip(), settings({ thresholds: { good: 2, poor: 1.6 } }));
    expect(r.options.every((o) => o.badge === 'poor')).toBe(true);
    expect(r.best).toBeNull();
  });
  it('flags partners chase.com does not list yet', () => {
    const t = trip({ to: 'SYD', overrides: { qantas: { points: 80_000, taxCents: 20_000 } }, cashCents: 150_000 });
    expect(byId(run(t), 'qantas').warning).toMatch(/chase\.com/);
  });
});

describe('sweet spots', () => {
  const ctx = (from: string, to: string, cabin: Trip['cabin'] = 'economy') => {
    const r = describeRoute(from, to);
    return { key: r.key, miles: r.miles, cabin };
  };
  const ids = (from: string, to: string, cabin?: Trip['cabin'], today = TODAY) =>
    matchRules(RULES, ctx(from, to, cabin), today).map((r) => r.id);

  it('matches domestic rules by route and distance', () => {
    expect(ids('FLL', 'LAX')).toEqual(['southwest-transfer', 'jetblue-transfer', 'aeroplan-north-america', 'transfer-bonus']);
    expect(ids('FLL', 'JFK')).toContain('avios-short-haul-american');
  });
  it('drops rules after they run out', () => {
    expect(ids('MIA', 'CDG')).toContain('flying-blue-promo-2026-12');
    expect(ids('MIA', 'CDG', 'economy', '2027-01-01')).not.toContain('flying-blue-promo-2026-12');
    expect(isExpired(RULES.find((r) => r.id === 'flying-blue-promo-2026-12')!, '2027-01-01')).toBe(true);
  });
  it('filters by cabin', () => {
    expect(ids('FLL', 'LAX', 'business')).toEqual(['transfer-bonus']);
  });
});

describe('data files', () => {
  const canonical = (k: string) => k === '*' || k.split('-').slice().sort().join('-') === k;
  const date = /^\d{4}-\d{2}-\d{2}$/;

  it('use canonical route keys', () => {
    for (const p of FACTS.partners) for (const k of Object.keys(p.routes)) expect(canonical(k), `${p.id} ${k}`).toBe(true);
    for (const r of RULES) for (const k of r.routes) expect(canonical(k), `${r.id} ${k}`).toBe(true);
  });
  it('give every estimate and rule a source and a verified date', () => {
    for (const p of FACTS.partners)
      for (const pr of Object.values(p.routes))
        if (pr.kind !== 'manual') {
          expect(pr.source).toMatch(/^https:\/\//);
          expect(pr.verified).toMatch(date);
        }
    for (const r of RULES) {
      expect(r.source).toMatch(/^https:\/\//);
      expect(r.verified).toMatch(date);
      if (r.partner) expect(FACTS.partners.some((p) => p.id === r.partner)).toBe(true);
    }
  });
  it('keep distance bands in order', () => {
    for (const p of FACTS.partners)
      for (const pr of Object.values(p.routes))
        if (pr.kind === 'distance') {
          const max = pr.bands.map((b) => b.maxMiles ?? Infinity);
          expect(max).toEqual([...max].sort((a, b) => a - b));
        }
  });
  it('list each airport and city code once', () => {
    const codes = [...AIRPORTS, ...CITIES].map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('helpers', () => {
  it('adds days across months', () => {
    expect(addDays('2027-01-30', 3)).toBe('2027-02-02');
  });
  it('builds a Google Flights link from airports and dates only', () => {
    const url = googleFlightsUrl(trip());
    expect(url).toContain('google.com/travel/flights?q=');
    expect(decodeURIComponent(url)).toContain('Flights from FLL to LAX on 2027-03-12 through 2027-03-19');
  });
});
