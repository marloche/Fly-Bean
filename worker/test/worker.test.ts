import { describe, expect, it } from 'vitest';
import { NO_FILTERS, rankFinds } from '../../src/logic/finds';
import type { FindsReply, RouteAsk, RouteReply } from '../../src/live/api';
import { MONTH_CAP, searchesLeft } from '../src/budget';
import { handle } from '../src';
import { cheapest, searchRoute } from '../src/route';
import { buildFinds, weeklyRun, runStep } from '../src/scan';
import { dealsParams, readDeals, readFlights } from '../src/serpapi';
import { status, type Ctx } from '../src/spend';
import { savePrices, searchesUsed } from '../src/store';
import { PASSCODE, deal, fakeEnv, fakeSerp, flight, insights, okBody } from './fakes';

const NOW = new Date('2026-12-24T09:00:00Z');
const at = (days: number, minutes = 0) => new Date(NOW.getTime() + days * 86_400_000 + minutes * 60_000);
const places = (n: number) => Array.from({ length: n }, (_, i) => deal({ destination_id: `/m/${i}`, name: `City ${i}`, price: 100 + i, outbound_date: `2027-03-${10 + i}`, return_date: `2027-03-${17 + i}` }));
const good = { deals: () => okBody({ deals: places(6) }), flights: () => okBody({ best_flights: [flight(100)], price_insights: insights(100) }) };
const day = async (ctx: Ctx, d: number) => {
  for (let i = 0; i < 12; i++) await weeklyRun({ ...ctx, now: at(d, i * 5) });
};

describe('search budget', () => {
  it('keeps room for every Saturday scan left this month', () => {
    const start = (today: string) => searchesLeft('hand', { today, used: 0, stepsLeftToday: 0, quota: null });
    expect([start('2027-01-01'), start('2027-02-01'), start('2027-01-31')]).toEqual([210, 216, 240]); // 5, 4 and 0 Saturdays ahead
  });
  it('never lets weekly scans pass the cap, and believes SerpApi when it has less', () => {
    const now = { today: '2027-01-31', used: 238, stepsLeftToday: 0, quota: null };
    expect(searchesLeft('weekly', now)).toBe(2);
    expect(searchesLeft('weekly', { ...now, used: MONTH_CAP })).toBe(0);
    expect(searchesLeft('weekly', { ...now, quota: { left: 1, renews: null } })).toBe(1);
    expect(searchesLeft('hand', { ...now, used: 100, quota: { left: 20, renews: '2027-02-10' } })).toBe(14); // one Saturday before it renews
  });
  it('stops at 240 even when many requests arrive at once', async () => {
    const serp = fakeSerp(good);
    const ctx: Ctx = { env: fakeEnv(), now: new Date('2027-01-30T08:00:00Z'), fetcher: serp.fetcher };
    for (let i = 0; i < 232; i++) await ctx.env.DB.prepare("INSERT INTO searches (at, month, kind, engine) VALUES ('x', '2027-01', 'hand', 'e')").run();
    const results = await Promise.all(Array.from({ length: 10 }, () => runStep(ctx, 1, 'hand')));
    expect(results.filter((r) => r === 'ok')).toHaveLength(2); // 240 - 232 - 6 set aside for today's scan
    expect(serp.calls).toHaveLength(2);
    await day({ ...ctx }, 37);
    expect(await searchesUsed(ctx.env.DB, '2027-01')).toBe(MONTH_CAP);
  });
});

describe('weekly scan', () => {
  it('runs three deals searches and three checks, then stops', async () => {
    const serp = fakeSerp(good);
    const ctx: Ctx = { env: fakeEnv(), now: NOW, fetcher: serp.fetcher };
    await day(ctx, 0);
    expect(serp.calls.map((c) => c.get('travel_duration') ?? c.get('engine'))).toEqual(['2', '1', '3', 'google_flights', 'google_flights', 'google_flights']);
    expect(serp.calls[0].get('departure_id')).toBe('FLL,MIA');
    const { file } = await buildFinds(ctx);
    const finds = rankFinds(file!.places, NO_FILTERS, '2026-12-24');
    expect(finds).toHaveLength(6);
    expect(finds.map((f) => f.tier)).toEqual(['unreal', 'unreal', 'unreal', 'good', 'good', 'good']);
  });
  it('spends checks on new finds for 3 days, then checks the first ones again', async () => {
    const serp = fakeSerp(good);
    const ctx: Ctx = { env: fakeEnv(), now: NOW, fetcher: serp.fetcher };
    const checked = async (d: number) => {
      const before = serp.calls.length;
      await day(ctx, d);
      return serp.calls.length - before - 3;
    };
    expect([await checked(0), await checked(1), await checked(2), await checked(3)]).toEqual([3, 3, 0, 3]);
  });
  it('checks again at once when the price moves', async () => {
    let price = 118;
    const serp = fakeSerp({ ...good, deals: () => okBody({ deals: [deal({ price })] }) });
    const ctx: Ctx = { env: fakeEnv(), now: NOW, fetcher: serp.fetcher };
    await day(ctx, 0);
    expect(serp.calls).toHaveLength(4);
    price = 109;
    await day(ctx, 1);
    expect(serp.calls).toHaveLength(8);
  });
  it('repeats a failed search once, does not count it, and carries on', async () => {
    let fails = 2;
    const serp = fakeSerp({ ...good, deals: () => (fails-- > 0 ? new Response('{}', { status: 503 }) : okBody({ deals: places(6) })) });
    const ctx: Ctx = { env: fakeEnv(), now: NOW, fetcher: serp.fetcher };
    await day(ctx, 0);
    expect(serp.calls).toHaveLength(7);
    expect(await searchesUsed(ctx.env.DB, '2026-12')).toBe(5);
  });
  it('builds its own history after 14 days', async () => {
    const ctx: Ctx = { env: fakeEnv(), now: NOW, fetcher: fakeSerp(good).fetcher };
    const seen = { from: 'FLL', to: 'JFK', length: 'weekend' as const, out: '2027-01-15', back: '2027-01-22' };
    for (let d = -14; d < 0; d++) await savePrices(ctx.env.DB, at(d).toISOString(), [{ ...seen, priceCents: 20_000 + d }]);
    await runStep(ctx, 1, 'weekly');
    const { file } = await buildFinds(ctx);
    expect(file!.places[0].options[0].seen).toHaveLength(15);
  });
});

describe('a week between scans', () => {
  it('sets nothing aside on other days, and today\'s steps on a Saturday', async () => {
    const left = async (now: string) => (await status({ env: fakeEnv(), now: new Date(now), fetcher: fakeSerp().fetcher })).left;
    expect(await left('2027-01-28T12:00:00Z')).toBe(234); // Thursday, one Saturday ahead
    expect(await left('2027-01-30T08:00:00Z')).toBe(234); // that Saturday, before its scan
    expect(await left('2027-01-31T08:00:00Z')).toBe(240);
  });
  it('keeps the finds until the next scan, then lets them go', async () => {
    const ctx: Ctx = { env: fakeEnv(), now: NOW, fetcher: fakeSerp(good).fetcher };
    await day(ctx, 0);
    expect((await buildFinds({ ...ctx, now: at(7) })).file!.places).toHaveLength(6);
    expect((await buildFinds({ ...ctx, now: at(9) })).file).toBeNull();
  });
});

describe('reading answers', () => {
  it('works back the usual price, and leaves it empty when nothing says it', () => {
    const [a, b, c] = readDeals({ deals: [deal(), deal({ average_price: undefined }), deal({ average_price: undefined, discount_percentage: undefined })] });
    expect([a.usualCents, b.usualCents, c.usualCents]).toEqual([21_400, 21_455, null]);
  });
  it('skips broken deals', () => {
    expect(readDeals({ deals: [deal({ price: null }), deal({ outbound_date: 'soon' }), deal({ flight_link: 'https://evil.example/' }), null] })).toEqual([]);
    expect(readDeals({})).toEqual([]);
  });
  it('takes the cheapest flight anywhere in the answer', () => {
    const f = readFlights({ best_flights: [flight(200)], other_flights: [flight(undefined), flight(150, ['AA', 'BA'])], price_insights: insights(150) }, 'now')!;
    expect(f).toMatchObject({ priceCents: 15_000, airline: 'AA + BA', airlineCode: 'AA/BA', stops: 1, typical: [16_000, 24_800] });
    expect(f.history).toEqual([['2026-10-25', 21_400], ['2026-11-20', 19_000], ['2026-12-23', 15_000]]);
  });
  it('copes with no price insights', () => {
    expect(readFlights({ other_flights: [flight(200)] }, 'now')).toMatchObject({ typical: null, history: [] });
    expect(readFlights({ error: "Google hasn't returned any results for this query." }, 'now')).toBeNull();
  });
  it('shows the higher price when the check costs more than the deal', async () => {
    const serp = fakeSerp({ deals: () => okBody({ deals: [deal()] }), flights: () => okBody({ best_flights: [flight(180)], price_insights: insights(180) }) });
    const ctx: Ctx = { env: fakeEnv(), now: NOW, fetcher: serp.fetcher };
    await day(ctx, 0);
    const [top] = rankFinds((await buildFinds(ctx)).file!.places, NO_FILTERS, '2026-12-24');
    expect([top.priceCents, top.tier]).toEqual([18_000, 'good']);
  });
  it('asks for one adult in dollars', () => {
    expect(dealsParams(['FLL', 'MIA'], 'week')).toMatchObject({ adults: '1', currency: 'USD', travel_duration: '1' });
  });
});

describe('one route', () => {
  const ask: RouteAsk = { from: ['FLL'], to: ['JFK', 'LGA', 'EWR'], cabin: 'economy', round: true, out: '2027-01-15', back: '2027-01-22', flexible: false, length: 'week' };
  const calendar = () => okBody({ prices: [{ outbound_date: '2027-02-03', return_date: '2027-02-10', price: 90 }, { outbound_date: '2027-02-05', return_date: '2027-02-12', price: 99 }] });
  it('exact dates cost one search', async () => {
    const serp = fakeSerp(good);
    const got = await searchRoute({ env: fakeEnv(), now: NOW, fetcher: serp.fetcher }, ask);
    expect(got).toMatchObject({ ok: true, answer: { priceCents: 10_000, to: 'JFK', checked: true } });
    expect(serp.calls.map((c) => c.get('arrival_id'))).toEqual(['JFK,LGA,EWR']);
  });
  it('flexible dates find the cheapest day, then check it', async () => {
    const serp = fakeSerp({ ...good, calendar });
    const got = await searchRoute({ env: fakeEnv(), now: NOW, fetcher: serp.fetcher }, { ...ask, flexible: true });
    expect(got).toMatchObject({ ok: true, answer: { out: '2027-02-03', back: '2027-02-10', checked: true } });
    expect(serp.calls).toHaveLength(2);
  });
  it('keeps the calendar price when the check fails, and says it is unchecked', async () => {
    const serp = fakeSerp({ calendar, flights: () => new Response('{}', { status: 500 }) });
    const got = await searchRoute({ env: fakeEnv(), now: NOW, fetcher: serp.fetcher }, { ...ask, flexible: true });
    expect(got).toMatchObject({ ok: true, answer: { priceCents: 9_000, checked: false, airline: '' } });
  });
  it('a weekend leaves on a Friday', () => {
    const days = [{ out: '2027-02-03', back: '', priceCents: 1 }, { out: '2027-02-05', back: '', priceCents: 2 }];
    expect(cheapest(days, true)[0].out).toBe('2027-02-05');
  });
  it('offers 8 cheap dates, cheapest first and at least 3 days apart', () => {
    const days = Array.from({ length: 60 }, (_, i) => ({ out: at(i).toISOString().slice(0, 10), back: '', priceCents: 10_000 + i * 100 }));
    const got = cheapest(days, false);
    expect(got.map((d) => d.priceCents)).toEqual([10_000, 10_300, 10_600, 10_900, 11_200, 11_500, 11_800, 12_100]);
  });
  it('sends the other dates along without another search', async () => {
    const serp = fakeSerp({ ...good, calendar: () => okBody({ prices: [{ outbound_date: '2027-02-03', return_date: '2027-02-10', price: 90 }, { outbound_date: '2027-03-03', return_date: '2027-03-10', price: 95 }] }) });
    const got = await searchRoute({ env: fakeEnv(), now: NOW, fetcher: serp.fetcher }, { ...ask, flexible: true });
    expect(got.ok && got.answer?.dates?.map((d) => d.out)).toEqual(['2027-02-03', '2027-03-03']);
    expect(serp.calls).toHaveLength(2);
  });
});

describe('endpoints', () => {
  const env = fakeEnv();
  const serp = fakeSerp(good);
  const call = (method: string, path: string, body?: unknown, passcode = PASSCODE, e = env) =>
    handle(new Request(`https://w.example${path}`, { method, headers: { Authorization: `Bearer ${passcode}`, Origin: 'https://marloche.github.io' }, body: body ? JSON.stringify(body) : undefined }), e, serp.fetcher, NOW);

  it('need the passcode, and refuse a short or missing one', async () => {
    for (const [m, p] of [['GET', '/finds'], ['GET', '/status'], ['POST', '/scan'], ['POST', '/route'], ['PUT', '/homes']]) expect((await call(m, p, undefined, 'wrong')).status).toBe(401);
    expect((await call('GET', '/finds', undefined, 'short', fakeEnv({ PASSCODE: 'short' }))).status).toBe(503);
    expect((await call('GET', '/finds', undefined, '', fakeEnv({ PASSCODE: undefined }))).status).toBe(503);
  });
  it('reading finds uses no search', async () => {
    await call('POST', '/scan', { step: 1 });
    const before = serp.calls.length;
    const res = await call('GET', '/finds');
    const reply = (await res.json()) as FindsReply;
    expect(reply.finds!.places).toHaveLength(6);
    expect(serp.calls).toHaveLength(before);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://marloche.github.io');
  });
  it('reject nonsense before spending anything', async () => {
    const before = serp.calls.length;
    for (const body of [{ step: 9 }, { step: '1' }, null]) expect((await call('POST', '/scan', body)).status).toBe(400);
    expect((await call('POST', '/route', { from: ['FLL&x=1'], to: ['JFK'] })).status).toBe(400);
    expect((await call('PUT', '/homes', { homes: ['nope'] })).status).toBe(400);
    expect(serp.calls).toHaveLength(before);
  });
  it('price a route and change homes', async () => {
    const res = await call('POST', '/route', { from: ['FLL'], to: ['JFK'], cabin: 'economy', round: true, out: '2027-01-15', back: '2027-01-22', flexible: false, length: 'week' });
    expect(((await res.json()) as RouteReply).answer?.priceCents).toBe(10_000);
    const moved = (await (await call('PUT', '/homes', { homes: ['BOS'] })).json()) as FindsReply;
    expect([moved.status.homes, moved.finds!.places]).toEqual([['BOS'], []]);
  });
  it('say when the SerpApi key is wrong', async () => {
    const ctx: Ctx = { env: fakeEnv(), now: NOW, fetcher: async () => new Response('{}', { status: 401 }) };
    expect((await status(ctx)).problem).toBe('bad-key');
    expect(await runStep(ctx, 1, 'hand')).toBe('bad-key');
  });
});
