import { useCallback, useEffect, useRef, useState } from 'react';
import type { FindsFile } from '../logic/finds';
import { clearCachedFinds, loadCachedFinds, saveCachedFinds } from '../storage/store';
import type { FindsReply, Status } from './api';
import { getFinds, putHomes, scanStep, troubleOf, type Live, type Trouble } from './client';

/** A full look: one search per trip length, then a price check on the top three. */
export const SCAN_STEPS = 6;
const LOOK_AGAIN_AFTER = 10 * 60_000; // coming back to the app later than this reads the finds again

export interface FindsState {
  status: 'setup' | 'loading' | 'ready' | 'error';
  file: FindsFile | null; // the last finds, even when loading, offline or failed
  offline: boolean;
  searchesLeft: number | null;
  scanStep: number | null; // the search running right now, 1 to SCAN_STEPS
  trouble: Trouble | null; // what went wrong last, if anything
  sample: boolean;
  scan: () => void;
  retry: () => void;
}

export const NOT_SET_UP: FindsState = {
  status: 'setup',
  file: null,
  offline: false,
  searchesLeft: null,
  scanStep: null,
  trouble: null,
  sample: false,
  scan: () => {},
  retry: () => {},
};

/** Keeps the finds: shows the saved ones at once, then reads the Worker's. */
export function useFinds(live: Live | null, homes: string[]) {
  const [sample, setSample] = useState<FindsState | null>(null);
  const [data, setData] = useState<FindsReply | null>(() => (live ? loadCachedFinds() : null));
  const [status, setStatusLine] = useState<FindsState['status']>(live ? 'loading' : 'setup');
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [offline, setOffline] = useState(false);
  const [step, setStep] = useState<number | null>(null);
  const run = useRef(0); // answers from an older address or passcode are ignored
  const lastRead = useRef(0);
  const homesKey = homes.slice(0, 6).join(',');

  const keep = useCallback((reply: FindsReply) => {
    setData(reply);
    saveCachedFinds({ finds: reply.finds, status: reply.status });
    setTrouble(reply.status.problem);
    setOffline(false);
    setStatusLine('ready');
  }, []);
  const failed = useCallback((e: unknown) => {
    const t = troubleOf(e);
    setTrouble(t);
    setOffline(t === 'unreachable' && !navigator.onLine);
    setStatusLine('error');
  }, []);

  const read = useCallback(async () => {
    if (!live) return;
    const mine = ++run.current;
    lastRead.current = Date.now();
    setStep(null);
    setStatusLine('loading');
    try {
      let reply = await getFinds(live);
      if (mine === run.current && reply.status.homes.join(',') !== homesKey) reply = await putHomes(live, homesKey.split(','));
      if (mine === run.current) keep(reply);
    } catch (e) {
      if (mine === run.current) failed(e);
    }
  }, [live, homesKey, keep, failed]);

  useEffect(() => {
    if (live) {
      read();
      return;
    }
    run.current++;
    setData(null);
    setTrouble(null);
    setStep(null);
    setStatusLine('setup');
    clearCachedFinds();
  }, [live, read]);

  // An installed app stays in memory overnight, so it has to notice being opened again.
  useEffect(() => {
    const seen = () => {
      if (document.visibilityState === 'visible' && step === null && Date.now() - lastRead.current > LOOK_AGAIN_AFTER) read();
    };
    document.addEventListener('visibilitychange', seen);
    window.addEventListener('online', read);
    return () => {
      document.removeEventListener('visibilitychange', seen);
      window.removeEventListener('online', read);
    };
  }, [read, step]);

  const scan = async () => {
    if (!live || step !== null) return;
    const mine = ++run.current;
    try {
      for (let n = 1; n <= SCAN_STEPS; n++) {
        setStep(n);
        const reply = await scanStep(live, n);
        if (mine !== run.current) return;
        keep(reply);
        if (reply.done) break;
      }
    } catch (e) {
      if (mine !== run.current) return;
      // The finds on screen are still good, so a failed look only says what happened.
      setTrouble(troubleOf(e));
    }
    setStep(null);
  };

  useEffect(() => {
    // Sample fares are for development only: this whole branch, and the file it loads, is dropped from the live build.
    if (!import.meta.env.DEV) return;
    const wanted = new URLSearchParams(location.search).get('sample');
    if (wanted !== null) import('../dev/sampleFinds').then((m) => setSample(m.sampleState(wanted, (change) => setSample((s) => s && change(s)))));
  }, []);

  const setWorkerStatus = useCallback(
    (s: Status) => {
      setData((d) => {
        const next = { finds: d?.finds ?? null, status: s };
        saveCachedFinds(next);
        return next;
      });
    },
    [],
  );
  const state: FindsState = sample ?? { status, file: data?.finds ?? null, offline, searchesLeft: data?.status.left ?? null, scanStep: step, trouble, sample: false, scan, retry: read };
  return { state, workerStatus: data?.status ?? null, setWorkerStatus };
}
