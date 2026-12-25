// The only way to SerpApi: every search goes through the monthly cap here.
import type { Problem, Status } from '../../src/live/api';
import { MONTH_CAP, SCAN_STEPS, isScanDay, searchesLeft, type Quota } from './budget';
import type { Env } from './env';
import { readQuota, search, type Fetch, type Params } from './serpapi';
import { bookSearch, getState, searchesUsed, setState, uncount } from './store';

export interface Ctx {
  env: Env;
  now: Date;
  fetcher: Fetch;
}
export type Kind = 'weekly' | 'hand';
export interface Progress {
  day: string;
  step: number; // the next step to run; past SCAN_STEPS = finished
  tries: number;
}
interface SavedQuota {
  at: string;
  quota: Quota | null;
  badKey: boolean;
}

export const dayOf = (d: Date) => d.toISOString().slice(0, 10);
const QUOTA_FRESH = 10 * 60_000;

async function currentQuota({ env, now, fetcher }: Ctx): Promise<SavedQuota> {
  const saved = await getState<SavedQuota>(env.DB, 'quota');
  if (saved?.quota && now.getTime() - Date.parse(saved.at) < QUOTA_FRESH) return saved;
  const answer = await readQuota(env.SERPAPI_KEY!, fetcher);
  const fresh: SavedQuota = { at: now.toISOString(), quota: answer === 'bad-key' ? null : answer, badKey: answer === 'bad-key' };
  await setState(env.DB, 'quota', fresh);
  return fresh;
}

async function left(ctx: Ctx, kind: Kind) {
  const today = dayOf(ctx.now);
  const [used, weekly, saved] = await Promise.all([searchesUsed(ctx.env.DB, today.slice(0, 7)), getState<Progress>(ctx.env.DB, 'weekly'), currentQuota(ctx)]);
  const stepsLeftToday = !isScanDay(today) ? 0 : weekly?.day === today ? Math.max(0, SCAN_STEPS + 1 - weekly.step) : SCAN_STEPS;
  return { used, saved, left: searchesLeft(kind, { today, used, stepsLeftToday, quota: saved.quota }) };
}

export type Spent = { ok: true; body: Record<string, unknown> } | { ok: false; problem: Problem };

export async function spend(ctx: Ctx, kind: Kind, params: Params): Promise<Spent> {
  const db = ctx.env.DB;
  const fail = async (problem: Problem): Promise<Spent> => {
    await setState(db, 'problem', problem);
    return { ok: false, problem };
  };
  const budget = await left(ctx, kind);
  if (budget.saved.badKey) return fail('bad-key');
  if (budget.left < 1) return { ok: false, problem: 'no-searches' };
  const id = await bookSearch(db, { at: ctx.now.toISOString(), kind, engine: params.engine, limit: budget.used + budget.left });
  if (id === null) return { ok: false, problem: 'no-searches' };

  const answer = await search(params, ctx.env.SERPAPI_KEY!, ctx.fetcher);
  const counted = answer.ok || answer.counted;
  if (!counted) await uncount(db, id);
  else if (budget.saved.quota) await setState(db, 'quota', { ...budget.saved, quota: { ...budget.saved.quota, left: budget.saved.quota.left - 1 } });
  if (!answer.ok) return fail(answer.problem);
  await setState(db, 'problem', null);
  return answer;
}

export const DEFAULT_HOMES = ['FLL', 'MIA'];
export const homesOf = async (ctx: Ctx) => (await getState<string[]>(ctx.env.DB, 'homes')) ?? DEFAULT_HOMES;

export async function status(ctx: Ctx): Promise<Status> {
  const [budget, problem, homes, lastScan] = await Promise.all([
    left(ctx, 'hand'),
    getState<Problem>(ctx.env.DB, 'problem'),
    homesOf(ctx),
    getState<string>(ctx.env.DB, 'lastScan'),
  ]);
  return { left: budget.left, used: budget.used, cap: MONTH_CAP, lastScan, problem: budget.saved.badKey ? 'bad-key' : problem, homes };
}
