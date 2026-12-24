// Talks to the Worker. The passcode goes in a header, never in an address.
import type { ErrorReply, FindsReply, RouteAsk, RouteReply, ScanReply, Status } from './api';

export interface Live {
  url: string; // origin only, like https://fly-bean.name.workers.dev
  passcode: string;
}
export type Trouble = ErrorReply['error'] | 'unreachable';
export class WorkerError extends Error {
  constructor(public trouble: Trouble) {
    super(trouble);
  }
}

/** The address as typed, tidied up. null when it isn't one we'd send a passcode to. */
export function cleanUrl(text: string): string | null {
  try {
    const u = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`);
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    return (u.protocol === 'https:' && u.hostname.includes('.')) || local ? u.origin : null;
  } catch {
    return null;
  }
}

async function call<T>(live: Live, method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  let reply: unknown;
  try {
    res = await fetch(live.url + path, {
      method,
      headers: { Authorization: `Bearer ${live.passcode}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(100_000),
    });
    reply = await res.json();
  } catch {
    throw new WorkerError('unreachable');
  }
  if (!res.ok) throw new WorkerError((reply as ErrorReply).error ?? 'unreachable');
  return reply as T;
}

export const getFinds = (l: Live) => call<FindsReply>(l, 'GET', '/finds');
export const getStatus = (l: Live) => call<Status>(l, 'GET', '/status');
export const scanStep = (l: Live, step: number) => call<ScanReply>(l, 'POST', '/scan', { step });
export const putHomes = (l: Live, homes: string[]) => call<FindsReply>(l, 'PUT', '/homes', { homes });
export const askRoute = (l: Live, ask: RouteAsk) => call<RouteReply>(l, 'POST', '/route', ask);

export const troubleOf = (e: unknown): Trouble => (e instanceof WorkerError ? e.trouble : 'unreachable');
export const TROUBLE_TEXT: Record<Trouble, string> = {
  passcode: "That passcode doesn't match the Worker's.",
  'not-set-up': 'The Worker is there, but its key or passcode is missing. The passcode needs 16 letters or more.',
  'bad-key': "SerpApi doesn't accept the Worker's key.",
  'no-searches': 'No searches left to spend this month.',
  'search-down': "The flight search didn't answer. Try again in a bit.",
  'bad-request': "The Worker didn't understand that. Check the airports and dates.",
  'not-found': "Something answered, but it isn't Fly-Bean's Worker.",
  unreachable: "I couldn't reach your Worker.",
};
