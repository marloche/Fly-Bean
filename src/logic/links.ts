import type { Trip } from './types';

/** Google Flights search for the trip. Only airports and dates go in the link. */
export function googleFlightsUrl(t: Pick<Trip, 'from' | 'to' | 'round' | 'depart' | 'ret' | 'cabin'>): string {
  const parts = [`Flights from ${t.from.toUpperCase()} to ${t.to.toUpperCase()}`];
  if (t.depart) parts.push(`on ${t.depart}`);
  if (t.round && t.ret) parts.push(`through ${t.ret}`);
  else parts.push('one way');
  if (t.cabin !== 'economy') parts.push(t.cabin === 'premium' ? 'premium economy' : t.cabin);
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(parts.join(' '))}`;
}

export const SEATS_AERO_URL = 'https://seats.aero/';
