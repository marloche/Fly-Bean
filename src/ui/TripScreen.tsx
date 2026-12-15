import { useState } from 'react';
import type { Cabin, Settings, Trip } from '../logic/types';
import { AIRPORTS, describeRoute, findAirport } from '../logic/geo';
import { centsToText, parseDollars } from '../logic/money';
import { googleFlightsUrl } from '../logic/links';
import { Ext, Header } from './bits';

export interface Draft {
  id: string | null; // set once compared, so editing updates the same saved trip
  from: string;
  to: string;
  round: boolean;
  depart: string;
  ret: string;
  travelers: number;
  cabin: Cabin;
  cash: string;
}

export const emptyDraft = (s: Settings): Draft => ({
  id: null,
  from: s.homeAirports[0] ?? '',
  to: '',
  round: true,
  depart: '',
  ret: '',
  travelers: 1,
  cabin: 'economy',
  cash: '',
});

export const draftFromTrip = (t: Trip): Draft => ({
  id: t.id,
  from: t.from,
  to: t.to,
  round: t.round,
  depart: t.depart,
  ret: t.ret,
  travelers: t.travelers,
  cabin: t.cabin,
  cash: centsToText(t.cashCents),
});

const CABINS: { id: Cabin; label: string }[] = [
  { id: 'economy', label: 'Economy' },
  { id: 'premium', label: 'Premium economy' },
  { id: 'business', label: 'Business' },
  { id: 'first', label: 'First' },
];

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));

export function TripScreen({
  draft,
  setDraft,
  settings,
  onCompare,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  settings: Settings;
  onCompare: (t: Trip) => void;
}) {
  const [error, setError] = useState('');
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft({ ...draft, [k]: v });

  const route = describeRoute(draft.from, draft.to);
  const unknown = [draft.from, draft.to].filter((c) => c.trim().length === 3 && !findAirport(c)).map((c) => c.toUpperCase());
  const canSearch = draft.from.trim().length === 3 && draft.to.trim().length === 3;

  const compare = () => {
    const cashCents = parseDollars(draft.cash);
    if (!canSearch) return setError('Enter both airports as 3-letter codes.');
    if (cashCents === null || cashCents <= 0) return setError('Enter the cash price per person, like 389 or 389.50.');
    if (draft.round && draft.depart && draft.ret && draft.ret < draft.depart) return setError('The return date is before the departure date.');
    setError('');
    const now = new Date().toISOString();
    const id = draft.id ?? newId();
    onCompare({
      id,
      createdAt: now,
      updatedAt: now,
      from: draft.from.trim().toUpperCase(),
      to: draft.to.trim().toUpperCase(),
      round: draft.round,
      depart: draft.depart,
      ret: draft.round ? draft.ret : '',
      travelers: draft.travelers,
      cabin: draft.cabin,
      cashCents,
      boostCpp: null,
      overrides: {},
    });
  };

  return (
    <>
      <Header title="Fly-Bean" sub="Where are we hopping?" />

      <section className="card">
        <div className="grid2">
          <label>
            <span className="label">From</span>
            <input
              className="field code"
              value={draft.from}
              maxLength={3}
              list="airports"
              autoCapitalize="characters"
              onChange={(e) => set('from', e.target.value.toUpperCase())}
            />
          </label>
          <label>
            <span className="label">To</span>
            <input
              className="field code"
              value={draft.to}
              maxLength={3}
              list="airports"
              placeholder="LAX"
              autoCapitalize="characters"
              onChange={(e) => set('to', e.target.value.toUpperCase())}
            />
          </label>
        </div>
        <div className="chips" aria-label="Home airports">
          {settings.homeAirports.map((code) => (
            <button key={code} className={`chip ${draft.from === code ? 'on' : ''}`} onClick={() => set('from', code)}>
              {code}
            </button>
          ))}
          <button
            className="chip"
            aria-label="Swap from and to"
            onClick={() => setDraft({ ...draft, from: draft.to, to: draft.from })}
          >
            ⇄ swap
          </button>
        </div>
        {route.miles !== null && (
          <p className="muted small num">
            {route.from!.city} → {route.to!.city} · {route.miles.toLocaleString('en-US')} miles nonstop
          </p>
        )}
        {unknown.length > 0 && (
          <p className="note small">
            Fly-Bean doesn't know {unknown.join(' or ')} yet, so it can only price the Chase portal. You can still type in partner prices.
          </p>
        )}
        <datalist id="airports">
          {AIRPORTS.map((a) => (
            <option key={a.code} value={a.code}>
              {a.city}
            </option>
          ))}
        </datalist>
      </section>

      <section className="card">
        <div className="seg" role="group" aria-label="Trip type">
          <button className={!draft.round ? 'on' : ''} aria-pressed={!draft.round} onClick={() => set('round', false)}>
            One-way
          </button>
          <button className={draft.round ? 'on' : ''} aria-pressed={draft.round} onClick={() => set('round', true)}>
            Round trip
          </button>
        </div>
        <div className="grid2">
          <label>
            <span className="label">Leave</span>
            <input className="field num" type="date" value={draft.depart} onChange={(e) => set('depart', e.target.value)} />
          </label>
          {draft.round && (
            <label>
              <span className="label">Return</span>
              <input className="field num" type="date" value={draft.ret} min={draft.depart || undefined} onChange={(e) => set('ret', e.target.value)} />
            </label>
          )}
        </div>
        <div className="grid2">
          <div>
            <span className="label" id="trav">Travelers</span>
            <div className="stepper" role="group" aria-labelledby="trav">
              <button aria-label="One fewer traveler" disabled={draft.travelers <= 1} onClick={() => set('travelers', draft.travelers - 1)}>
                −
              </button>
              <span className="num" aria-live="polite">{draft.travelers}</span>
              <button aria-label="One more traveler" disabled={draft.travelers >= 9} onClick={() => set('travelers', draft.travelers + 1)}>
                +
              </button>
            </div>
          </div>
          <label>
            <span className="label">Cabin</span>
            <select className="field" value={draft.cabin} onChange={(e) => set('cabin', e.target.value as Cabin)}>
              {CABINS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {draft.cabin !== 'economy' && <p className="note small">Fly-Bean only estimates economy. For this cabin, type in the prices you find.</p>}
      </section>

      <section className="card">
        <label>
          <span className="label">Cash price per person (whole trip)</span>
          <div className="money">
            <span aria-hidden="true">$</span>
            <input
              className="price num"
              inputMode="decimal"
              placeholder="389"
              value={draft.cash}
              onChange={(e) => set('cash', e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && compare()}
            />
          </div>
        </label>
        <p className="muted small">Find it on Google Flights, then type it here.</p>
        {canSearch ? (
          <Ext href={googleFlightsUrl(draft)}>Open in Google Flights</Ext>
        ) : (
          <button className="btn sec" disabled>
            Open in Google Flights
          </button>
        )}
      </section>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn pri" onClick={compare}>
        Compare with points
      </button>
      {draft.id && (
        <button className="btn ghost" onClick={() => setDraft({ ...emptyDraft(settings) })}>
          Start a new trip
        </button>
      )}
    </>
  );
}
