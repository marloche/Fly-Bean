// Made-up fares for development and screenshots. Never part of the live build: see useFinds.
// Open the dev server with ?sample, or ?sample=setup | loading | empty | offline | offline-empty | error | error-old | no-searches.
import type { DayPrice, DealOption, Destination, FindsFile, Rated, TripLength } from '../logic/finds';
import type { PointsVerdict } from '../logic/types';
import type { FindsState } from '../live/useFinds';
import { addDays, todayISO } from '../logic/dates';
import { googleFlightsUrl } from '../logic/links';
import { NOT_SET_UP, SCAN_STEPS } from '../live/useFinds';

const TODAY = todayISO();
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

/** Day-by-day prices ending today, from [dollars, days] steps, the way fares really move. */
const steps = (...parts: [dollars: number, days: number][]): DayPrice[] => {
  const cents = parts.flatMap(([dollars, days]) => Array<number>(days).fill(dollars * 100));
  return cents.map((c, i) => [addDays(TODAY, i - cents.length + 1), c]);
};

/** First Friday at least `days` from now. */
const friday = (days: number) => {
  const d = new Date(`${addDays(TODAY, days)}T12:00:00`);
  return addDays(TODAY, days + ((5 - d.getDay() + 7) % 7));
};

const NIGHTS: Record<TripLength, number> = { weekend: 2, week: 7, 'two-weeks': 14 };

interface Row {
  route: [from: string, to: string];
  length: TripLength;
  leaves: string;
  price: number;
  usual: number;
  airline: [name: string, code: string];
  stops: number;
  minutes: number;
  miles: number;
  typical?: [number, number];
  history?: DayPrice[];
  seen?: DayPrice[];
}

const option = (r: Row): DealOption => {
  const [from, to] = r.route;
  const back = addDays(r.leaves, NIGHTS[r.length]);
  const flight = { priceCents: r.price * 100, airline: r.airline[0], airlineCode: r.airline[1], stops: r.stops, minutes: r.minutes };
  return {
    id: `${from}-${to}-${r.leaves}-${back}`,
    from,
    to,
    out: r.leaves,
    back,
    length: r.length,
    miles: r.miles,
    usualCents: r.usual * 100,
    ...flight,
    link: googleFlightsUrl({ from, to, round: true, depart: r.leaves, ret: back, cabin: 'economy' }),
    check: r.history ? { at: hoursAgo(5), ...flight, typical: r.typical ? [r.typical[0] * 100, r.typical[1] * 100] : null, history: r.history } : null,
    seen: r.seen ?? [],
  };
};

const photo = (id: string, host = 1) => `https://encrypted-tbn${host}.gstatic.com/images?q=tbn:${id}`;

const PLACES: Destination[] = [
  {
    id: 'new-york',
    city: 'New York',
    country: 'United States',
    region: 'NA',
    photo: photo('ANd9GcQ46_xCfGRQaK3ZPmyS7aDTW6zDWC_KSmhJs1egRHKcpH-ogxi369ajzdmBuBDjZoqzBLFCgA'),
    options: [
      option({
        route: ['FLL', 'JFK'], length: 'week', leaves: friday(22), price: 118, usual: 214, airline: ['JetBlue', 'B6'], stops: 0, minutes: 178, miles: 1069,
        typical: [160, 248], history: steps([214, 8], [198, 6], [232, 10], [205, 9], [189, 9], [176, 7], [149, 7], [118, 5]),
      }),
      option({ route: ['MIA', 'LGA'], length: 'weekend', leaves: friday(36), price: 146, usual: 226, airline: ['American', 'AA'], stops: 0, minutes: 185, miles: 1096 }),
      option({ route: ['FLL', 'EWR'], length: 'two-weeks', leaves: friday(50), price: 134, usual: 221, airline: ['United', 'UA'], stops: 0, minutes: 181, miles: 1065 }),
      option({ route: ['MIA', 'JFK'], length: 'week', leaves: friday(29), price: 139, usual: 214, airline: ['Delta', 'DL'], stops: 0, minutes: 183, miles: 1089 }),
    ],
  },
  {
    id: 'london',
    city: 'London',
    country: 'United Kingdom',
    region: 'EU',
    photo: photo('ANd9GcTstwRWPSircI9vvGWc85ARCv8UV1AiHczn-jqtY6sL3b7ZTs9P-16PoVBADyzdPpIwzGTULQ'),
    options: [
      option({
        route: ['MIA', 'LHR'], length: 'two-weeks', leaves: friday(43), price: 389, usual: 612, airline: ['Virgin Atlantic', 'VS'], stops: 0, minutes: 530, miles: 4425,
        typical: [480, 760], history: steps([640, 9], [598, 8], [655, 7], [571, 10], [512, 8], [440, 7], [368, 5], [389, 7]),
      }),
      option({ route: ['MIA', 'LGW'], length: 'week', leaves: friday(57), price: 431, usual: 612, airline: ['British Airways', 'BA'], stops: 0, minutes: 525, miles: 4431 }),
      option({ route: ['FLL', 'LHR'], length: 'week', leaves: friday(36), price: 446, usual: 640, airline: ['Delta', 'DL'], stops: 1, minutes: 735, miles: 4413 }),
    ],
  },
  {
    id: 'dubrovnik',
    city: 'Dubrovnik',
    country: 'Croatia',
    region: 'EU',
    photo: photo('ANd9GcRZh6ZGlrjpV_6dTFVT2alRYkshFGruG6x40WAvGcZBnsHr90Dc41YOXTr4561ZxTh-rv2fiw', 0),
    options: [
      option({
        route: ['FLL', 'DBV'], length: 'two-weeks', leaves: friday(120), price: 498, usual: 742, airline: ['United', 'UA'], stops: 1, minutes: 870, miles: 5210,
        typical: [610, 905], history: steps([702, 12], [748, 9], [811, 8], [764, 10], [690, 9], [604, 7], [498, 6]),
      }),
    ],
  },
  {
    id: 'san-juan',
    city: 'San Juan',
    country: 'Puerto Rico',
    region: 'CAR',
    photo: null,
    options: [
      option({ route: ['FLL', 'SJU'], length: 'weekend', leaves: friday(15), price: 96, usual: 158, airline: ['JetBlue', 'B6'], stops: 0, minutes: 155, miles: 1046 }),
      option({ route: ['MIA', 'SJU'], length: 'week', leaves: friday(29), price: 112, usual: 164, airline: ['American', 'AA'], stops: 0, minutes: 158, miles: 1044 }),
    ],
  },
  {
    id: 'brussels',
    city: 'Brussels',
    country: 'Belgium',
    region: 'EU',
    photo: photo('ANd9GcSvFZV-bqNUy6LBAJCo45Lkd6JJ9KYjfXwk6_dRa9MXTomTD0bfsL6Jxs8ifE4BO_isokYJQw', 3),
    options: [
      option({
        route: ['MIA', 'BRU'], length: 'week', leaves: friday(50), price: 341, usual: 648, airline: ['American', 'AA'], stops: 2, minutes: 1065, miles: 4620,
        typical: [520, 790], history: steps([655, 14], [612, 11], [688, 9], [590, 10], [472, 9], [341, 8]),
      }),
    ],
  },
  {
    id: 'warsaw',
    city: 'Warsaw',
    country: 'Poland',
    region: 'EU',
    photo: photo('ANd9GcSxBk40_LFLF9rF0OD-AHerjv0OFS8RF7l1ciBWPxQNMNDpSLEAQVuUIO5tF3w6jlv2ina3_A', 0),
    options: [
      option({
        route: ['FLL', 'WAW'], length: 'week', leaves: friday(64), price: 452, usual: 640, airline: ['LOT', 'LO'], stops: 1, minutes: 815, miles: 5190,
        seen: steps([588, 7], [545, 6], [560, 4], [497, 4], [452, 3]),
      }),
    ],
  },
  {
    id: 'medellin',
    city: 'Medellín',
    country: 'Colombia',
    region: 'SA',
    photo: './this-photo-fails-on-purpose.jpg',
    options: [option({ route: ['MIA', 'MDE'], length: 'week', leaves: friday(22), price: 187, usual: 246, airline: ['Avianca', 'AV'], stops: 0, minutes: 215, miles: 1387 })],
  },
  {
    id: 'malta',
    city: 'Malta',
    country: 'Malta',
    region: 'EU',
    photo: photo('ANd9GcSXn_buPK3quz2xlzl44M-NSJCNq78yVelJJDKb5AR3qDT6uCGxhIYbNsoP_RY_Y8xyOqWqOQ', 2),
    options: [option({ route: ['MIA', 'MLA'], length: 'two-weeks', leaves: friday(99), price: 561, usual: 720, airline: ['Lufthansa', 'LH'], stops: 1, minutes: 930, miles: 5450 })],
  },
  {
    id: 'shanghai',
    city: 'Shanghai',
    country: 'China',
    region: 'ASIA',
    photo: photo('ANd9GcRIZiyaPfcfqOUc9QokmJAjPMgIv_x5-lkWTqRD_iIvMnD0DnqFJVZiNszqF1mi2G3UQ_vUfg', 2),
    options: [option({ route: ['MIA', 'PVG'], length: 'two-weeks', leaves: friday(78), price: 688, usual: 842, airline: ['China Eastern', 'MU'], stops: 1, minutes: 1240, miles: 8270 })],
  },
];

const FILE: FindsFile = { scannedAt: hoursAgo(5), homes: ['FLL', 'MIA'], places: PLACES };

// Stand-in answers until the real points check runs on the device.
const PARTNER: Record<string, string> = { AA: 'British Airways', BA: 'British Airways', DL: 'Flying Blue', UA: 'United', VS: 'Virgin Atlantic', B6: 'JetBlue', LO: 'Aeroplan', LH: 'Aeroplan', AV: 'Aeroplan' };
const pointsFor = (f: Rated): PointsVerdict => {
  const partner = PARTNER[f.airlineCode];
  if (!partner) return { kind: 'cash' };
  if (f.airlineCode === 'B6' && f.option.to === 'JFK') return { kind: 'works', chasePoints: Math.ceil((f.priceCents - 1120) / 1.35 / 1000) * 1000, partner, cpp: 1.35 };
  return { kind: 'unknown', partner };
};

type Update = (change: (s: FindsState) => FindsState) => void;

export function sampleState(name: string, update: Update): FindsState {
  // Pretends to look again, then shows the same fares.
  const scan = (step = 1) => {
    const done = step > SCAN_STEPS;
    update((s) => ({ ...s, scanStep: done ? null : step, searchesLeft: s.searchesLeft! - (done ? 0 : 1) }));
    if (!done) setTimeout(() => scan(step + 1), 700);
  };
  const retry = () => {
    update((s) => ({ ...s, status: 'loading' }));
    setTimeout(() => update((s) => ({ ...s, status: 'error' })), 1500);
  };
  const base: FindsState = { ...NOT_SET_UP, sample: true, status: 'ready', file: FILE, searchesLeft: 48, pointsFor, scan: () => scan(), retry };
  switch (name) {
    case 'setup':
      return { ...base, status: 'setup', file: null };
    case 'loading':
      return { ...base, status: 'loading', file: null };
    case 'empty':
      return { ...base, file: { ...FILE, places: [] } };
    case 'offline':
      return { ...base, offline: true };
    case 'offline-empty':
      return { ...base, offline: true, file: null };
    case 'error':
      return { ...base, status: 'error', file: null };
    case 'error-old':
      return { ...base, status: 'error' };
    case 'no-searches':
      return { ...base, searchesLeft: 0 };
    default:
      return base;
  }
}
