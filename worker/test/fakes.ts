// A database and a SerpApi for tests: real SQLite in memory, made-up answers, no network.
import { readFileSync } from 'node:fs';
// @ts-ignore built into Node 24; the project has no Node types
import { DatabaseSync } from 'node:sqlite';
import type { D1Database, D1Statement, Env } from '../src/env';

export function fakeDb(): D1Database {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_start.sql', import.meta.url), 'utf8'));
  const statement = (sql: string, values: unknown[] = []): D1Statement => ({
    bind: (...v) => statement(sql, v),
    first: async <T>() => (db.prepare(sql).get(...values) as T) ?? null,
    all: async <T>() => ({ results: db.prepare(sql).all(...values) as T[], meta: { changes: 0 } }),
    run: async () => ({ results: [], meta: { changes: Number(db.prepare(sql).run(...values).changes) } }),
  });
  return { prepare: (sql) => statement(sql), batch: (all) => Promise.all(all.map((s) => s.run())) };
}

export const PASSCODE = 'test-passcode-not-real';
export const fakeEnv = (over: Partial<Env> = {}): Env => ({ DB: fakeDb(), ORIGINS: 'https://marloche.github.io', SERPAPI_KEY: 'test-key', PASSCODE, ...over });

type Body = Record<string, unknown>;
export const okBody = (body: Body) => Response.json({ search_metadata: { status: 'Success', google_flights_url: 'https://www.google.com/travel/flights?tfs=x' }, ...body });

export const deal = (over: Body = {}): Body => ({
  destination_id: '/m/nyc', name: 'New York', country: 'United States', price: 118, average_price: 214, discount_percentage: 45,
  flight_link: 'https://www.google.com/travel/flights?tfs=deal', thumbnail: 'https://encrypted-tbn0.gstatic.com/x',
  outbound_date: '2027-01-15', return_date: '2027-01-22', departure_airport_code: 'FLL', arrival_airport_code: 'JFK',
  flight_duration: 178, stops: 0, airline: 'JetBlue', airline_code: 'B6', ...over,
});

export const flight = (price: number | undefined, codes = ['B6'], minutes = 178): Body => ({
  price, total_duration: minutes,
  flights: codes.map((c, i) => ({ airline: c === 'B6' ? 'JetBlue' : c, flight_number: `${c} 10${i}`, departure_airport: { id: 'FLL' }, arrival_airport: { id: 'JFK' } })),
});
const seconds = (day: string) => Date.parse(`${day}T00:00:00Z`) / 1000;
export const insights = (last: number): Body => ({ typical_price_range: [160, 248], price_history: [[seconds('2026-10-25'), 214], [seconds('2026-11-20'), 190], [seconds('2026-12-23'), last]] });

/** Answers by engine and records every call. The account page is free, so it's recorded apart. */
export function fakeSerp(answers: { deals?: (p: URLSearchParams) => Response; flights?: (p: URLSearchParams) => Response; calendar?: (p: URLSearchParams) => Response; left?: number; renews?: string } = {}) {
  const calls: URLSearchParams[] = [];
  const fetcher = async (url: string) => {
    const u = new URL(url);
    if (u.pathname === '/account.json') return Response.json({ total_searches_left: answers.left ?? 250, plan_renewal_date: answers.renews ?? null });
    calls.push(u.searchParams);
    const by = { google_flights_deals: answers.deals, google_flights: answers.flights, google_flights_calendar: answers.calendar }[u.searchParams.get('engine')!];
    return by ? by(u.searchParams) : okBody({});
  };
  return { fetcher, calls };
}
