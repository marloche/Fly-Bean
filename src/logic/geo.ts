import airportRows from '../data/airports.json';
import cityRows from '../data/cities.json';
import moreRows from '../data/more-airports.json';
import type { Zone } from './types';

/** An airport, or a city group like "New York (all airports)". */
export interface Place {
  code: string;
  kind: 'airport' | 'city';
  city: string;
  country: string;
  lat: number;
  lon: number;
  zone: Zone;
  aliases: string;
  airports: string[]; // the airport itself, or every airport in the city group
}

type Row = [string, string, string, number, number, Zone, string];
const toPlace = ([code, city, country, lat, lon, zone, aliases]: Row): Place => ({ code, kind: 'airport', city, country, lat, lon, zone, aliases, airports: [code] });
const countries = new Intl.DisplayNames('en', { type: 'region' });
const countryNames = new Map<string, string>();
const countryName = (code: string) => {
  if (!countryNames.has(code)) countryNames.set(code, countries.of(code) ?? code);
  return countryNames.get(code)!;
};

// The hand-picked airports come first, then every other one with scheduled flights (scripts/airports.mjs).
const picked = (airportRows as Row[]).map(toPlace);
const isPicked = new Set(picked.map((a) => a.code));
export const AIRPORTS: Place[] = [...picked, ...(moreRows as Row[]).map((r) => toPlace([r[0], r[1], countryName(r[2]), r[3], r[4], r[5], r[6]]))];
const airportByCode = new Map(AIRPORTS.map((a) => [a.code, a]));

// A city group uses its first airport for distance and zone.
export const CITIES: Place[] = (cityRows as { code: string; city: string; country: string; airports: string[] }[]).map((c) => {
  const main = airportByCode.get(c.airports[0])!;
  return { ...main, code: c.code, kind: 'city', city: c.city, country: c.country, aliases: '', airports: c.airports };
});

export const PLACES: Place[] = [...CITIES, ...AIRPORTS];
const byCode = new Map(PLACES.map((p) => [p.code, p]));

export const findPlace = (code: string) => byCode.get(code.trim().toUpperCase());
export const findAirport = findPlace;

/** Lower case, accents removed, so "Cancún" matches "cancun". */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const startsWord = (text: string, q: string) => text.startsWith(q) || text.includes(` ${q}`);

function score(p: Place, q: string): number {
  if (p.code.toLowerCase() === q) return 100;
  const city = fold(p.city);
  if (city.startsWith(q)) return p.kind === 'city' ? 90 : 80;
  if (startsWord(city, q)) return 60;
  if (startsWord(fold(p.aliases), q)) return 50;
  if (startsWord(fold(p.country), q)) return 40;
  return 0;
}

const known = (p: Place) => (p.kind === 'city' || isPicked.has(p.code) ? 1 : 0);

/** Places matching what someone typed: a city, airport code, country or nickname. */
export function searchPlaces(text: string, limit = 8): Place[] {
  const q = fold(text);
  if (!q) return [];
  return PLACES.map((p) => ({ p, s: score(p, q) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || known(b.p) - known(a.p) || (a.p.kind === b.p.kind ? a.p.city.localeCompare(b.p.city) : a.p.kind === 'city' ? -1 : 1))
    .slice(0, limit)
    .map((x) => x.p);
}

export const placeLabel = (p: Place) => (p.kind === 'city' ? `${p.city} (all airports)` : p.city);

const EARTH_MILES = 3958.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in statute miles, rounded to a whole mile. */
export function distanceMiles(a: Pick<Place, 'lat' | 'lon'>, b: Pick<Place, 'lat' | 'lon'>): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * EARTH_MILES * Math.asin(Math.sqrt(h)));
}

/** Same key both directions: zones sorted A-Z, joined with a dash ("EU-NA"). */
export const routeKey = (a: Zone, b: Zone) => [a, b].sort().join('-');

export interface Route {
  from?: Place;
  to?: Place;
  key: string | null;
  miles: number | null;
}

export function describeRoute(from: string, to: string): Route {
  const a = findPlace(from);
  const b = findPlace(to);
  if (!a || !b) return { from: a, to: b, key: null, miles: null };
  return { from: a, to: b, key: routeKey(a.zone, b.zone), miles: distanceMiles(a, b) };
}
