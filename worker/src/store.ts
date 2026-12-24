// Everything the Worker reads from and writes to its database.
import type { DayPrice, PriceCheck, TripLength } from '../../src/logic/finds';
import type { D1Database } from './env';

export async function getState<T>(db: D1Database, key: string): Promise<T | null> {
  const row = await db.prepare('SELECT value FROM state WHERE key = ?').bind(key).first<{ value: string }>();
  return row ? (JSON.parse(row.value) as T) : null;
}
export const setState = (db: D1Database, key: string, value: unknown) =>
  db.prepare('INSERT INTO state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(key, JSON.stringify(value)).run();

export async function searchesUsed(db: D1Database, month: string): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM searches WHERE month = ? AND counted = 1').bind(month).first<{ n: number }>();
  return row?.n ?? 0;
}

/** Books one search, only while fewer than `limit` are counted this month. One statement, so two requests can't both take the last one. */
export async function bookSearch(db: D1Database, s: { at: string; kind: string; engine: string; limit: number }): Promise<number | null> {
  const month = s.at.slice(0, 7);
  const row = await db
    .prepare('INSERT INTO searches (at, month, kind, engine) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM searches WHERE month = ? AND counted = 1) < ? RETURNING id')
    .bind(s.at, month, s.kind, s.engine, month, s.limit)
    .first<{ id: number }>();
  return row?.id ?? null;
}
export const uncount = (db: D1Database, id: number) => db.prepare('UPDATE searches SET counted = 0 WHERE id = ?').bind(id).run();

export interface SeenPrice {
  from: string;
  to: string;
  length: TripLength | '';
  out: string;
  back: string;
  priceCents: number;
}
/** Saves many prices with one statement, which keeps the Worker well inside its CPU limit. */
export async function savePrices(db: D1Database, at: string, seen: SeenPrice[]) {
  if (seen.length === 0) return;
  const list = JSON.stringify(seen.map((p) => [p.from, p.to, p.length, p.out, p.back, p.priceCents]));
  await db
    .prepare(
      `INSERT OR IGNORE INTO prices (at, origin, dest, length, out, back, cents)
       SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]'), json_extract(value, '$[4]'), json_extract(value, '$[5]')
       FROM json_each(?)`,
    )
    .bind(at, list)
    .run();
}

export const historyKey = (from: string, to: string, length: string) => `${from}-${to}-${length}`;

/** The lowest price seen each day per route and trip length, for routes seen on enough days. */
export async function ownHistory(db: D1Database, since: string, minDays: number): Promise<Map<string, DayPrice[]>> {
  const { results } = await db
    .prepare(
      `SELECT origin, dest, length, json_group_array(json_array(day, cents)) AS days FROM (
         SELECT origin, dest, length, substr(at, 1, 10) AS day, MIN(cents) AS cents FROM prices
         WHERE at >= ? AND length <> '' GROUP BY origin, dest, length, day)
       GROUP BY origin, dest, length HAVING COUNT(*) >= ?`,
    )
    .bind(since, minDays)
    .all<{ origin: string; dest: string; length: string; days: string }>();
  return new Map(
    results.map((r) => [historyKey(r.origin, r.dest, r.length), (JSON.parse(r.days) as DayPrice[]).sort(([a], [b]) => (a < b ? -1 : 1))]),
  );
}

export interface SavedCheck {
  at: string;
  dealCents: number;
  answer: PriceCheck | null; // null = the check found no flights
}
export const saveCheck = (db: D1Database, id: string, c: SavedCheck) =>
  db
    .prepare('INSERT INTO checks (id, at, deal_cents, answer) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET at = excluded.at, deal_cents = excluded.deal_cents, answer = excluded.answer')
    .bind(id, c.at, c.dealCents, c.answer ? JSON.stringify(c.answer) : null)
    .run();

export async function checksSince(db: D1Database, since: string): Promise<Map<string, SavedCheck>> {
  const { results } = await db.prepare('SELECT id, at, deal_cents, answer FROM checks WHERE at >= ?').bind(since).all<{ id: string; at: string; deal_cents: number; answer: string | null }>();
  return new Map(results.map((r) => [r.id, { at: r.at, dealCents: r.deal_cents, answer: r.answer ? (JSON.parse(r.answer) as PriceCheck) : null }]));
}
