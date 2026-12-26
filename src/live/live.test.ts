import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, makeBackup, parseBackup } from '../storage/store';
import { routeReason } from '../logic/finds';
import { fmtWeekdays } from '../logic/dates';
import { answerFor, keepAnswer, withinBudget } from '../logic/tripDates';
import type { Trip } from '../logic/types';
import { cleanUrl } from './client';

describe('worker address', () => {
  it('keeps only the origin, and only a safe one', () => {
    expect(cleanUrl(' https://fly-bean.me.workers.dev/finds?x=1 ')).toBe('https://fly-bean.me.workers.dev');
    expect(cleanUrl('fly-bean.me.workers.dev')).toBe('https://fly-bean.me.workers.dev');
    expect(cleanUrl('http://localhost:8787')).toBe('http://localhost:8787');
    expect(cleanUrl('http://fly-bean.me.workers.dev')).toBeNull();
    expect(cleanUrl('nonsense')).toBeNull();
    expect(cleanUrl('')).toBeNull();
  });
});

describe('backups', () => {
  it('hold settings and trips, never the passcode or address', () => {
    expect(Object.keys(makeBackup(DEFAULT_SETTINGS, [])).sort()).toEqual(['app', 'exportedAt', 'settings', 'trips', 'version']);
    expect(JSON.stringify(makeBackup(DEFAULT_SETTINGS, []))).not.toMatch(/passcode|workers\.dev/i);
  });
  it('from before live prices still load', () => {
    const trip = { id: 'a', from: 'FLL', to: 'LAX', cashCents: 38_900, overrides: {} } as Trip;
    expect(parseBackup(JSON.stringify({ app: 'fly-bean', version: 1, exportedAt: '', settings: DEFAULT_SETTINGS, trips: [trip] }))?.trips).toEqual([trip]);
  });
});

describe('cheap dates', () => {
  const dates = [{ out: '2027-02-05', back: '2027-02-12', priceCents: 11_800 }, { out: '2027-03-05', back: '2027-03-12', priceCents: 14_000 }];
  const answer = { ...answerFor(dates[0], 'FLL', 'JFK'), priceCents: 15_000, checked: true };
  it('keep their price check, and the budget goes by the checked price', () => {
    const kept = keepAnswer(dates, answer);
    expect(answerFor(kept[0], 'FLL', 'JFK')).toEqual(answer);
    expect(withinBudget(kept, 14_500).map((d) => d.out)).toEqual(['2027-03-05']);
    expect(withinBudget(kept, null)).toHaveLength(2);
  });
  it('are marked unchecked until then', () => {
    expect(answerFor(dates[1], 'FLL', 'JFK')).toMatchObject({ priceCents: 14_000, checked: false });
    expect(keepAnswer(dates, answerFor(dates[1], 'FLL', 'JFK'))).toEqual(dates);
  });
  it('say their weekdays', () => {
    expect(fmtWeekdays('2027-02-05', '2027-02-07')).toBe('Fri to Sun');
    expect(fmtWeekdays('2027-02-05', '')).toBe('Fri');
  });
});

describe('what a found price says', () => {
  const a = { priceCents: 11_800, typical: [16_000, 24_800] as [number, number], checked: true };
  it('uses only what the search returned', () => {
    expect(routeReason({ ...a, history: [['2026-11-01', 20_000], ['2026-12-01', 11_800]] })).toBe('Lowest in 30 days. Typical is $160 to $248.');
    expect(routeReason({ ...a, typical: null, history: [['2026-11-01', 20_000], ['2026-12-01', 10_000]] })).toBe('$18 above its 30-day low.');
    expect(routeReason({ ...a, typical: null, history: [] })).toBe('Google has no price history for these dates.');
    expect(routeReason({ ...a, history: [], checked: false })).toMatch(/couldn't check/);
  });
});
