import { useState } from 'react';
import type { Cabin, Settings, Trip } from '../logic/types';
import { describeRoute, findPlace } from '../logic/geo';
import { centsToText, parseDollars } from '../logic/money';
import { googleFlightsUrl } from '../logic/links';
import { Bean, Ext, Header, Icon } from './bits';
import { PlacePicker } from './PlacePicker';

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
  { id: 'premium', label: 'Premium' },
  { id: 'business', label: 'Business' },
  { id: 'first', label: 'First' },
];

const POPULAR = ['NYC', 'MCO', 'LAX', 'LAS', 'CUN', 'SJU', 'LON', 'PAR'];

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
  // With no destination yet, the "where to?" search starts open, but without popping the keyboard.
  const [picking, setPickingState] = useState<'from' | 'to' | null>(() => (draft.to ? null : 'to'));
  const [tapped, setTapped] = useState(false);
  const setPicking = (p: 'from' | 'to' | null) => {
    setTapped(true);
    setPickingState(p);
  };
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft({ ...draft, [k]: v });

  const route = describeRoute(draft.from, draft.to);
  const from = findPlace(draft.from);
  const to = findPlace(draft.to);
  const unknown = [draft.from, draft.to].filter((c) => c && !findPlace(c));
  const ready = draft.from.length >= 3 && draft.to.length >= 3;

  const compare = () => {
    const cashCents = parseDollars(draft.cash);
    if (!ready) return setError('Pick where you are flying from and to first.');
    if (cashCents === null || cashCents <= 0) return setError('Type the cash price per person, like 389 or 389.50.');
    if (draft.round && draft.depart && draft.ret && draft.ret < draft.depart) return setError('The return date is before the departure date.');
    setError('');
    const now = new Date().toISOString();
    onCompare({
      id: draft.id ?? newId(),
      createdAt: now,
      updatedAt: now,
      from: draft.from,
      to: draft.to,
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

  const pick = (code: string) => {
    if (picking === 'from') setDraft({ ...draft, from: code });
    else setDraft({ ...draft, to: code });
    setPicking(null);
    setError('');
  };

  return (
    <>
      <Header title="Your trip" sub="Where are we hopping?" />

      <section className="ticket" aria-label="Route">
        <div className="ends">
          <button
            className={`end ${picking === 'from' ? 'picking' : ''}`}
            aria-label={`From: ${from ? `${from.city} (${from.code})` : draft.from || 'not set'}. Change`}
            onClick={() => setPicking(picking === 'from' ? null : 'from')}
          >
            <span className="hand">From</span>
            <span className="code">{draft.from || '···'}</span>
            <span className="city">{from ? from.city : draft.from ? 'Unknown airport' : 'Tap to pick'}</span>
          </button>

          <div className="path" aria-hidden="true">
            <svg viewBox="0 0 100 40" preserveAspectRatio="none">
              <path d="M4 34 Q50 -6 96 34" fill="none" stroke="#4a548f" strokeWidth="2" strokeDasharray="1 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="flyer">
              <Bean size={30} mood={ready ? 'wow' : 'happy'} />
            </span>
          </div>

          <button
            className={`end right ${picking === 'to' ? 'picking' : ''}`}
            aria-label={`To: ${to ? `${to.city} (${to.code})` : draft.to || 'not set'}. Change`}
            onClick={() => setPicking(picking === 'to' ? null : 'to')}
          >
            <span className="hand">To</span>
            <span className={`code ${draft.to ? '' : 'unset'}`}>{draft.to || '?'}</span>
            <span className="city">{to ? to.city : draft.to ? 'Unknown airport' : 'Where to?'}</span>
          </button>
        </div>

        <div className="stub">
          <span className="muted small num">
            {route.miles !== null ? `${route.miles.toLocaleString('en-US')} miles as the bean flies` : 'Pick a city, airport or country'}
          </span>
          <button
            className="icon-btn swap"
            aria-label="Swap from and to"
            disabled={!draft.from && !draft.to}
            onClick={() => setDraft({ ...draft, from: draft.to, to: draft.from })}
          >
            <Icon name="swap" size={18} />
          </button>
        </div>
      </section>

      {picking && (
        <PlacePicker
          key={picking}
          side={picking}
          autoFocus={tapped}
          quick={picking === 'to' ? POPULAR.filter((c) => c !== draft.from) : settings.homeAirports}
          quickTitle={picking === 'to' ? 'Popular picks' : 'Your airports'}
          onPick={pick}
          onClose={() => setPicking(null)}
        />
      )}

      {unknown.length > 0 && (
        <p className="note small pad">
          Fly-Bean doesn't know {unknown.join(' or ')} yet, so it can only price the Chase portal. You can still type in partner prices.
        </p>
      )}

      <section className="part">
        <h2 className="hand big-hand">When?</h2>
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
              <span className="label">Come home</span>
              <input className="field num" type="date" value={draft.ret} min={draft.depart || undefined} onChange={(e) => set('ret', e.target.value)} />
            </label>
          )}
        </div>
      </section>

      <section className="part">
        <h2 className="hand big-hand" id="who">Who's going?</h2>
        <div className="who" role="group" aria-labelledby="who">
          <button className="icon-btn round" aria-label="One fewer traveler" disabled={draft.travelers <= 1} onClick={() => set('travelers', draft.travelers - 1)}>
            −
          </button>
          <span className="beans" aria-live="polite">
            {Array.from({ length: draft.travelers }, (_, i) => (
              <Bean key={i} size={draft.travelers > 5 ? 22 : 28} mood={i === 0 ? 'happy' : 'wow'} />
            ))}
            <span className="sr">
              {draft.travelers} {draft.travelers === 1 ? 'traveler' : 'travelers'}
            </span>
          </span>
          <button className="icon-btn round" aria-label="One more traveler" disabled={draft.travelers >= 9} onClick={() => set('travelers', draft.travelers + 1)}>
            +
          </button>
        </div>
        <div className="chips" role="group" aria-label="Cabin">
          {CABINS.map((c) => (
            <button key={c.id} className={`chip ${draft.cabin === c.id ? 'on' : ''}`} aria-pressed={draft.cabin === c.id} onClick={() => set('cabin', c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        {draft.cabin !== 'economy' && <p className="note small">Fly-Bean only estimates economy. For this cabin, type in the prices you find.</p>}
      </section>

      <section className="part">
        <label>
          <span className="hand big-hand">Cash price, per person</span>
          <span className="price-tag">
            <span className="hole" aria-hidden="true" />
            <span className="dollar" aria-hidden="true">$</span>
            <input
              className="price num"
              inputMode="decimal"
              placeholder="389"
              value={draft.cash}
              onChange={(e) => set('cash', e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && compare()}
            />
          </span>
        </label>
        <p className="muted small">
          The whole trip's price.{' '}
          {ready ? (
            <Ext href={googleFlightsUrl(draft)} className="textlink">
              Look it up on Google Flights
            </Ext>
          ) : (
            'Pick both ends to look it up on Google Flights.'
          )}
        </p>
      </section>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn pri" onClick={compare}>
        Compare with points <Icon name="plane" size={18} />
      </button>
      {draft.id && (
        <button className="btn ghost" onClick={() => setDraft({ ...emptyDraft(settings) })}>
          Start a new trip
        </button>
      )}
    </>
  );
}
