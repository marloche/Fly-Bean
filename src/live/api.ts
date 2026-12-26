// What the app and the Worker say to each other. Types only, so both sides can share it.
import type { DayPrice, FindsFile, TripLength } from '../logic/finds';
import type { Cabin } from '../logic/types';

export interface Status {
  left: number; // searches free to spend by hand this month, after setting aside the weekly scans
  used: number; // searches counted this month
  cap: number;
  lastScan: string | null; // ISO time
  problem: Problem | null; // what stopped the last search, if it failed
  homes: string[];
}

/** Why a search didn't happen or didn't work. */
export type Problem = 'no-searches' | 'bad-key' | 'search-down';

export interface FindsReply {
  finds: FindsFile | null;
  status: Status;
}

export interface ScanReply extends FindsReply {
  done: boolean; // nothing left to look at, so the remaining steps can be skipped
}

/** One route. Send exact dates, or "flexible" to let the Worker find the cheapest ones. */
export interface RouteAsk {
  from: string[]; // airport codes; more than one for a city group
  to: string[];
  cabin: Cabin;
  round: boolean;
  out: string; // YYYY-MM-DD, empty when flexible
  back: string; // empty for one-way and when flexible
  flexible: boolean;
  length: TripLength; // only used for a flexible round trip
}

export interface RouteAnswer {
  from: string;
  to: string;
  out: string;
  back: string;
  priceCents: number;
  airline: string; // empty when only the calendar answered
  stops: number | null;
  minutes: number | null;
  typical: [low: number, high: number] | null;
  history: DayPrice[];
  link: string | null;
  dates?: RouteDate[]; // a flexible search's cheapest dates, cheapest first
  checked: boolean; // false when the price is the calendar's, not a flight search's
}

/** One date from the price calendar. */
export interface RouteDate {
  out: string;
  back: string; // empty for one-way
  priceCents: number;
  answer?: RouteAnswer; // the app keeps the price check here once it has one
}

export interface RouteReply {
  answer: RouteAnswer | null; // null = no flights for those dates
  status: Status;
}

export interface ErrorReply {
  error: 'passcode' | 'not-set-up' | 'bad-request' | 'not-found' | Problem;
}
