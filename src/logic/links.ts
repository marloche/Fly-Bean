import type { Trip } from './types';
import { findPlace } from './geo';

// City groups search better by name ("New York"); single airports by code.
const where = (code: string) => {
  const p = findPlace(code);
  return p?.kind === 'city' ? p.city : code.toUpperCase();
};

/** Google Flights search for the trip. Only places and dates go in the link. */
export function googleFlightsUrl(t: Pick<Trip, 'from' | 'to' | 'round' | 'depart' | 'ret' | 'cabin'>): string {
  const parts = [`Flights from ${where(t.from)} to ${where(t.to)}`];
  if (t.depart) parts.push(`on ${t.depart}`);
  if (t.round && t.ret) parts.push(`through ${t.ret}`);
  else parts.push('one way');
  if (t.cabin !== 'economy') parts.push(t.cabin === 'premium' ? 'premium economy' : t.cabin);
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(parts.join(' '))}`;
}

export const SEATS_AERO_URL = 'https://seats.aero/';
