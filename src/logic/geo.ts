import airportRows from '../data/airports.json';
import type { Zone } from './types';

export interface Airport {
  code: string;
  city: string;
  lat: number;
  lon: number;
  zone: Zone;
}

export const AIRPORTS: Airport[] = (airportRows as [string, string, number, number, Zone][]).map(
  ([code, city, lat, lon, zone]) => ({ code, city, lat, lon, zone }),
);
const byCode = new Map(AIRPORTS.map((a) => [a.code, a]));

export const findAirport = (code: string) => byCode.get(code.trim().toUpperCase());

const EARTH_MILES = 3958.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in statute miles, rounded to a whole mile. */
export function distanceMiles(a: Airport, b: Airport): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * EARTH_MILES * Math.asin(Math.sqrt(h)));
}

/** Same key both directions: zones sorted A-Z, joined with a dash ("EU-NA"). */
export const routeKey = (a: Zone, b: Zone) => [a, b].sort().join('-');

export interface Route {
  from?: Airport;
  to?: Airport;
  key: string | null;
  miles: number | null;
}

export function describeRoute(from: string, to: string): Route {
  const a = findAirport(from);
  const b = findAirport(to);
  if (!a || !b) return { from: a, to: b, key: null, miles: null };
  return { from: a, to: b, key: routeKey(a.zone, b.zone), miles: distanceMiles(a, b) };
}
