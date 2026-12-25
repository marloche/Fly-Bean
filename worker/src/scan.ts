// The hunt: one deals search per trip length, then price checks on the best finds that need one.
import { NO_FILTERS, RANKING, rankFinds, type DealOption, type Destination, type Find, type FindsFile, type TripLength } from '../../src/logic/finds';
import { describeRoute, findPlace } from '../../src/logic/geo';
import type { Problem } from '../../src/live/api';
import { DEAL_STEPS, SCAN_STEPS } from './budget';
import { dealsParams, flightsParams, readDeals, readFlights, type Deal } from './serpapi';
import { dayOf, homesOf, spend, type Ctx, type Progress, type Kind } from './spend';
import { checksSince, getState, historyKey, ownHistory, saveCheck, savePrices, setState, type SavedCheck } from './store';

const LENGTHS: TripLength[] = ['weekend', 'week', 'two-weeks'];
const CHECK_DAYS = 3; // a check holds this long, unless the deal's price moves
const DEALS_GOOD_FOR = 8 * 86_400_000; // a week and a day: when the weekly search fails, its old deals drop out
const HISTORY_DAYS = 90;
const TRIES = 2;
const DAY = 86_400_000;

interface SavedDeals {
  at: string;
  deals: Deal[];
}
const idOf = (d: Deal) => `${d.from}-${d.to}-${d.out}-${d.back}`;

/** Puts the last deals, their checks and our own price history together into the list the app shows. */
export async function buildFinds(ctx: Ctx): Promise<{ file: FindsFile | null; checks: Map<string, SavedCheck> }> {
  const { DB: db } = ctx.env;
  const [homes, checks, own, ...lists] = await Promise.all([
    homesOf(ctx),
    checksSince(db, dayOf(new Date(ctx.now.getTime() - (CHECK_DAYS - 1) * DAY))),
    ownHistory(db, dayOf(new Date(ctx.now.getTime() - HISTORY_DAYS * DAY)), RANKING.ownHistoryDays),
    ...LENGTHS.map((l) => getState<SavedDeals>(db, `deals:${l}`)),
  ]);
  const places = new Map<string, Destination>();
  const taken = new Set<string>();
  let oldest = '';
  lists.forEach((list, i) => {
    if (!list || ctx.now.getTime() - Date.parse(list.at) > DEALS_GOOD_FOR) return;
    if (!oldest || list.at < oldest) oldest = list.at;
    for (const d of list.deals) {
      const id = idOf(d);
      if (!homes.includes(d.from) || taken.has(id)) continue;
      taken.add(id);
      const check = checks.get(id);
      const option: DealOption = {
        id,
        from: d.from,
        to: d.to,
        out: d.out,
        back: d.back,
        length: LENGTHS[i],
        miles: describeRoute(d.from, d.to).miles,
        priceCents: d.priceCents,
        usualCents: d.usualCents,
        airline: d.airline,
        airlineCode: d.airlineCode,
        stops: d.stops,
        minutes: d.minutes,
        link: d.link,
        check: check?.dealCents === d.priceCents ? check.answer : null,
        seen: own.get(historyKey(d.from, d.to, LENGTHS[i])) ?? [],
      };
      const place = places.get(d.place);
      if (place) place.options.push(option);
      else places.set(d.place, { id: d.place, city: d.city, country: d.country, region: findPlace(d.to)?.zone ?? null, photo: d.photo, options: [option] });
    }
  });
  const file = oldest ? { scannedAt: oldest, homes, places: [...places.values()] } : null;
  await setState(db, 'finds', file);
  return { file, checks };
}

/** The best find without a current price check. Ones that couldn't rank higher anyway come last. */
export function nextToCheck(file: FindsFile, checks: Map<string, SavedCheck>, today: string): Find | null {
  const open = rankFinds(file.places, NO_FILTERS, today).filter((f) => checks.get(f.option.id)?.dealCents !== f.option.priceCents);
  return open.find((f) => f.rough === null) ?? open[0] ?? null;
}

export type StepResult = 'ok' | 'nothing' | Problem;

export async function runStep(ctx: Ctx, step: number, kind: Kind): Promise<StepResult> {
  const { DB: db } = ctx.env;
  const at = ctx.now.toISOString();
  if (step <= DEAL_STEPS) {
    const length = LENGTHS[step - 1];
    const got = await spend(ctx, kind, dealsParams(await homesOf(ctx), length));
    if (!got.ok) return got.problem;
    const deals = readDeals(got.body);
    await savePrices(db, at, deals.map((d) => ({ ...d, length })));
    await setState(db, `deals:${length}`, { at, deals } satisfies SavedDeals);
    await setState(db, 'lastScan', at);
    await buildFinds(ctx);
    return 'ok';
  }
  const { file, checks } = await buildFinds(ctx);
  const pick = file && nextToCheck(file, checks, dayOf(ctx.now));
  if (!pick) return 'nothing';
  const o = pick.option;
  const got = await spend(ctx, kind, flightsParams({ from: [o.from], to: [o.to], out: o.out, back: o.back, cabin: 'economy' }));
  if (!got.ok) return got.problem;
  const flight = readFlights(got.body, at);
  if (flight) await savePrices(db, at, [{ ...o, priceCents: flight.priceCents }]);
  const { from: _from, to: _to, link: _link, ...answer } = flight ?? { from: '', to: '', link: '' };
  await saveCheck(db, o.id, { at, dealCents: o.priceCents, answer: flight ? (answer as SavedCheck['answer']) : null });
  await buildFinds(ctx);
  return 'ok';
}

/** One cron run does one search, so each stays small. Spare runs repeat a search that failed. */
export async function weeklyRun(ctx: Ctx): Promise<void> {
  const today = dayOf(ctx.now);
  const saved = await getState<Progress>(ctx.env.DB, 'weekly');
  const { step, tries } = saved?.day === today ? saved : { step: 1, tries: 0 };
  if (step > SCAN_STEPS) return;
  const result = await runStep(ctx, step, 'weekly');
  const next: Progress =
    result === 'search-down' && tries + 1 < TRIES
      ? { day: today, step, tries: tries + 1 }
      : { day: today, step: result === 'ok' || result === 'search-down' ? step + 1 : SCAN_STEPS + 1, tries: 0 };
  await setState(ctx.env.DB, 'weekly', next);
}
