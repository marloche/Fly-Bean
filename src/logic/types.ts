// Shapes of the data files (src/data) and of what the app stores.

export type Zone = 'NA' | 'PAC' | 'CAR' | 'SA' | 'EU' | 'ME' | 'ASIA' | 'OCE' | 'AF';
export type Cabin = 'economy' | 'premium' | 'business' | 'first';

export interface Band {
  maxMiles: number | null; // null = no upper limit
  points: number; // one-way, per person
}

export type Pricing =
  | { kind: 'fare'; valueCpp: number; taxPerOneWayCents: number; note: string; source: string; verified: string }
  | { kind: 'distance'; bands: Band[]; taxPerOneWayCents: number; note: string; source: string; verified: string }
  | { kind: 'manual'; hint?: string };

export interface Partner {
  id: string;
  name: string;
  program: string;
  ratio: number; // partner miles per Chase point
  status: 'chase.com' | 'news-only';
  statusNote?: string;
  bookUrl: string;
  routes: Record<string, Pricing>; // key from routeKey()
}

export interface Facts {
  lastReviewed: string;
  card: string;
  transferIncrement: number;
  thresholds: Thresholds;
  portal: { baseCpp: number; boostMaxCpp: number; note: string; sources: string[]; verified: string; confidence: string };
  partnerListSource: { url: string; verified: string; note: string };
  notListed: { name: string; note: string }[];
  partners: Partner[];
}

export interface Rule {
  id: string;
  title: string;
  partner: string | null;
  routes: string[]; // route keys, or "*" for any
  cabins: Cabin[];
  maxMiles?: number;
  validUntil?: string; // YYYY-MM-DD, last day the rule applies
  summary: string;
  source: string;
  verified: string;
}

export interface Thresholds {
  good: number; // cpp at or above = good
  poor: number; // cpp below = poor
}

export interface Bonus {
  partnerId: string;
  pct: number; // 25 = 25% more miles
  ends: string; // YYYY-MM-DD, last day
}

export interface Settings {
  balance: number;
  homeAirports: string[];
  thresholds: Thresholds;
  bonuses: Bonus[];
}

export interface PriceOverride {
  points: number; // partner miles per person for the whole trip
  taxCents: number; // per person for the whole trip
}

export interface Trip {
  id: string;
  createdAt: string;
  updatedAt: string;
  from: string;
  to: string;
  round: boolean;
  depart: string;
  ret: string;
  travelers: number;
  cabin: Cabin;
  cashCents: number; // per person, whole trip
  boostCpp: number | null; // a Points Boost the user saw in Chase Travel
  overrides: Record<string, PriceOverride>; // by partner id
  // Set when the trip is one found flight, so only partners that can book it count.
  flight?: { airline: string; airlineCode: string; stops: number; zone: Zone | null; miles: number | null };
}

export type Badge = 'good' | 'ok' | 'poor';

export interface Option {
  id: string; // 'portal' or partner id
  name: string;
  sub: string;
  source: 'portal' | 'estimate' | 'entered';
  ratio: number;
  bonusPct: number;
  milesPerPerson: number; // partner miles (or portal points) per person
  taxCentsPerPerson: number;
  chaseExact: number; // Chase points worth of miles, all travellers, before rounding
  chaseToMove: number; // what leaves the Chase balance, all travellers (1,000 steps for transfers)
  cpp: number;
  badge: Badge;
  affordable: boolean;
  left: number; // balance after, can be negative
  bookUrl: string;
  note?: string;
  warning?: string;
}

/** Which Chase partners can book an airline. Best known first. */
export interface AirlinePartners {
  code: string;
  name: string;
  partners: string[];
  estimates?: string[]; // partners whose chart or fare estimate holds for this airline
  source: string;
  verified: string;
}

export interface CheckItem {
  partner: Partner;
  hint?: string;
}

/** The one-line Chase points answer on a find. */
export type PointsVerdict =
  | { kind: 'works'; chasePoints: number; partner: string; cpp: number }
  | { kind: 'unknown'; partner: string } // can transfer, but no miles price
  | { kind: 'cash' };
