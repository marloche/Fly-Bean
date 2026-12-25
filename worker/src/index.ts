// Fly-Bean's Worker: finds flights every Saturday and answers the app. It holds the SerpApi key, so the app never sees it.
import type { ErrorReply, FindsReply, RouteReply, ScanReply, Status } from '../../src/live/api';
import type { FindsFile } from '../../src/logic/finds';
import { SCAN_STEPS } from './budget';
import type { Env } from './env';
import { readAsk, searchRoute } from './route';
import { buildFinds, weeklyRun, runStep } from './scan';
import type { Fetch } from './serpapi';
import { dayOf, status, type Ctx } from './spend';
import { getState, setState } from './store';

const MIN_PASSCODE = 16;
const MAX_BODY = 2_000;

async function samePasscode(given: string, real: string): Promise<boolean> {
  const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(given), hash(real)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0; // looks at every byte, so timing says nothing
}

export async function handle(req: Request, env: Env, fetcher: Fetch = (url, init) => fetch(url, init), now = new Date()): Promise<Response> {
  const origin = req.headers.get('Origin') ?? '';
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (env.ORIGINS.split(',').includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
  const reply = (body: FindsReply | ScanReply | RouteReply | Status | ErrorReply, code = 200) => new Response(JSON.stringify(body), { status: code, headers });

  if (req.method === 'OPTIONS')
    return new Response(null, {
      status: 204,
      headers: { ...headers, 'Access-Control-Allow-Methods': 'GET, POST, PUT', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' },
    });
  if (!env.SERPAPI_KEY || !env.PASSCODE || env.PASSCODE.length < MIN_PASSCODE) return reply({ error: 'not-set-up' }, 503);
  if (!(await samePasscode((req.headers.get('Authorization') ?? '').replace(/^Bearer /, ''), env.PASSCODE))) return reply({ error: 'passcode' }, 401);

  const ctx: Ctx = { env, now, fetcher };
  const call = `${req.method} ${new URL(req.url).pathname}`;
  const finds = async (): Promise<FindsReply> => {
    const [file, s] = await Promise.all([getState<FindsFile>(env.DB, 'finds'), status(ctx)]);
    return { finds: file, status: s };
  };
  const body = async (): Promise<unknown> => {
    const text = await req.text();
    try {
      return text.length > MAX_BODY ? null : JSON.parse(text);
    } catch {
      return null;
    }
  };

  try {
    if (call === 'GET /finds') return reply(await finds());
    if (call === 'GET /status') {
      await setState(env.DB, 'quota', null); // the test button wants a fresh answer
      return reply(await status(ctx));
    }
    if (call === 'POST /scan') {
      const step = ((await body()) as { step?: unknown } | null)?.step;
      if (typeof step !== 'number' || !Number.isInteger(step) || step < 1 || step > SCAN_STEPS) return reply({ error: 'bad-request' }, 400);
      const result = await runStep(ctx, step, 'hand');
      if (result !== 'ok' && result !== 'nothing') return reply({ error: result }, result === 'no-searches' ? 429 : 502);
      return reply({ ...(await finds()), done: result === 'nothing' || step === SCAN_STEPS });
    }
    if (call === 'POST /route') {
      const ask = readAsk(await body(), dayOf(now));
      if (!ask) return reply({ error: 'bad-request' }, 400);
      const got = await searchRoute(ctx, ask);
      if (!got.ok) return reply({ error: got.problem }, got.problem === 'no-searches' ? 429 : 502);
      return reply({ answer: got.answer, status: await status(ctx) });
    }
    if (call === 'PUT /homes') {
      const homes = ((await body()) as { homes?: unknown } | null)?.homes;
      if (!Array.isArray(homes) || homes.length < 1 || homes.length > 6 || !homes.every((h) => typeof h === 'string' && /^[A-Z]{3}$/.test(h))) return reply({ error: 'bad-request' }, 400);
      await setState(env.DB, 'homes', [...new Set(homes)]);
      await buildFinds(ctx);
      return reply(await finds());
    }
    return reply({ error: 'not-found' }, 404);
  } catch (e) {
    console.error(call, e instanceof Error ? e.message : 'unknown error');
    return reply({ error: 'search-down' }, 500);
  }
}

export default {
  fetch: (req: Request, env: Env) => handle(req, env),
  async scheduled(event: { scheduledTime: number }, env: Env) {
    if (!env.SERPAPI_KEY) return console.error('SERPAPI_KEY is not set');
    await weeklyRun({ env, now: new Date(event.scheduledTime), fetcher: (url, init) => fetch(url, init) });
  },
};
