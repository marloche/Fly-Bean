// localStorage, every key prefixed "fly-bean:" because all marloche.github.io apps share one origin.
import type { Settings, Trip } from '../logic/types';
import { FACTS } from '../logic/data';

const K = {
  settings: 'fly-bean:settings',
  trips: 'fly-bean:trips',
  draft: 'fly-bean:draft',
};

export const DEFAULT_SETTINGS: Settings = {
  balance: 100_000,
  homeAirports: ['FLL', 'MIA'],
  thresholds: { ...FACTS.thresholds },
  bonuses: [],
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

export const loadSettings = (): Settings => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(K.settings, {}) });
export const saveSettings = (s: Settings) => write(K.settings, s);
export const loadTrips = (): Trip[] => read<Trip[]>(K.trips, []);
export const saveTrips = (t: Trip[]) => write(K.trips, t);
export const loadDraft = <T,>(fallback: T): T => read<T>(K.draft, fallback);
export const saveDraft = (d: unknown) => write(K.draft, d);

export interface Backup {
  app: 'fly-bean';
  version: 1;
  exportedAt: string;
  settings: Settings;
  trips: Trip[];
}

export const makeBackup = (settings: Settings, trips: Trip[]): Backup => ({
  app: 'fly-bean',
  version: 1,
  exportedAt: new Date().toISOString(),
  settings,
  trips,
});

/** Checks a backup file's shape before anything is replaced. */
export function parseBackup(text: string): Backup | null {
  try {
    const b = JSON.parse(text) as Backup;
    if (b?.app !== 'fly-bean' || b.version !== 1 || !Array.isArray(b.trips) || typeof b.settings !== 'object') return null;
    if (typeof b.settings.balance !== 'number') return null;
    return b;
  } catch {
    return null;
  }
}
