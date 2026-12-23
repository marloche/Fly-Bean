import { useEffect, useState } from 'react';
import type { FindsFile, Rated } from '../logic/finds';
import type { PointsVerdict } from '../logic/types';

/** A full look: one search per trip length, then a price check on the top three. */
export const SCAN_STEPS = 6;

export interface FindsState {
  status: 'setup' | 'loading' | 'ready' | 'error';
  file: FindsFile | null; // the last finds, even when loading, offline or failed
  offline: boolean;
  searchesLeft: number | null;
  scanStep: number | null; // the search running right now, 1 to SCAN_STEPS
  sample: boolean;
  pointsFor: (f: Rated) => PointsVerdict | null;
  scan: () => void;
  retry: () => void;
}

export const NOT_SET_UP: FindsState = {
  status: 'setup',
  file: null,
  offline: false,
  searchesLeft: null,
  scanStep: null,
  sample: false,
  pointsFor: () => null,
  scan: () => {},
  retry: () => {},
};

/** The finds to show. The Worker isn't connected yet, so outside of ?sample in development this is "not set up". */
export function useFinds(): FindsState {
  const [state, setState] = useState<FindsState>(NOT_SET_UP);
  useEffect(() => {
    // Sample fares are for development only: this whole branch, and the file it loads, is dropped from the live build.
    if (!import.meta.env.DEV) return;
    const wanted = new URLSearchParams(location.search).get('sample');
    if (wanted !== null) import('../dev/sampleFinds').then((m) => setState(m.sampleState(wanted, setState)));
  }, []);
  return state;
}
