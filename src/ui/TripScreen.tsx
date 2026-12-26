import { useRef, useState } from 'react';
import type { Cabin, Settings, Trip } from '../logic/types';
import type { RouteAnswer, RouteAsk, RouteDate } from '../live/api';
import { TROUBLE_TEXT, troubleOf } from '../live/client';
import type { TripLength } from '../logic/finds';
import { todayISO } from '../logic/dates';
import { describeRoute, findPlace } from '../logic/geo';
import { centsToText, parseDollars } from '../logic/money';
import { answerFor, keepAnswer } from '../logic/tripDates';
import { googleFlightsUrl } from '../logic/links';
import { Bean, Ext, Header, Icon } from './bits';
import { PlacePicker } from './PlacePicker';
import { TripPrice } from './TripPrice';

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
  found?: RouteAnswer | null; // the search that filled in the price
  dates?: RouteDate[]; // the cheap dates a flexible search found for this route
  budget?: string; // most to pay per person, as typed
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

const LENGTHS: { id: TripLength; label: string }[] = [
  { id: 'weekend', label: 'Weekend' },
  { id: 'week', label: '1 week' },
  { id: 'two-weeks', label: '2 weeks' },
];

const POPULAR = ['NYC', 'MCO', 'LAX', 'LAS', 'CUN', 'SJU', 'LON', 'PAR'];

const tripKey = (d: Draft) => [d.from, d.to, d.round, d.depart, d.round ? d.ret : '', d.cabin].join('|');
const routeKey = (d: Draft) => [d.from, d.to, d.round, d.cabin].join('|');
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));

export function TripScreen({
  draft,
  setDraft: saveDraft,
  settings,
  findPrice,
  searchesLeft,
  onCompare,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  settings: Settings;
  findPrice: ((ask: RouteAsk) => Promise<RouteAnswer | null>) | null; // null until live prices are set up
  searchesLeft: number | null;
  onCompare: (t: Trip) => void;
}) {
  const [error, setError] = useState('');
  const [flexible, setFlexible] = useState(false);
  const [length, setLength] = useState<TripLength>('week');
  const [searching, setSearching] = useState(false);
  const [searchSays, setSearchSays] = useState('');
  const [failed, setFailed] = useState(false);
  const result = useRef<HTMLDivElement>(null);
  const latest = useRef(draft);
  latest.current = draft;
  // A found price belongs to its route, dates and cabin. Change one and it goes.
  const setDraft = (d: Draft) => {
    const moved = tripKey(d) !== tripKey(draft);
    if (moved) setSearchSays('');
    const dates = routeKey(d) === routeKey(draft) ? d.dates : [];
    saveDraft(draft.found && moved ? { ...d, dates, found: null, cash: '' } : { ...d, dates });
  };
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

  const cost = flexible ? 2 : 1;
  const cashCents = parseDollars(draft.cash);
  const hasPrice = cashCents !== null && cashCents > 0;
  const budget = parseDollars(draft.budget ?? '') || null;
  // Prices come from a search. Typing one is only for when a search can't happen.
  const typing = !draft.found && (!findPrice || searchesLeft === 0 || failed);

  const pickDate = (d: RouteDate) => {
    const a = answerFor(d, draft.found?.from ?? draft.from, draft.found?.to ?? draft.to);
    setSearchSays('');
    saveDraft({ ...draft, depart: a.out, ret: a.back, cash: centsToText(a.priceCents), found: a });
  };

  const find = async (flexible: boolean) => {
    if (!findPrice || searching) return;
    if (!ready) return setSearchSays('Pick where you are flying from and to first.');
    if (!flexible && (!draft.depart || (draft.round && !draft.ret))) return setSearchSays('Pick your dates, or choose flexible.');
    if (!flexible && (draft.depart < todayISO() || (draft.round && draft.ret < draft.depart))) return setSearchSays('Check the dates: they are in the past or the wrong way round.');
    const airports = (code: string) => findPlace(code)?.airports ?? [code];
    const asked = tripKey(draft);
    setSearching(true);
    setSearchSays('');
    setFailed(false);
    try {
      const a = await findPrice({
        from: airports(draft.from), to: airports(draft.to), cabin: draft.cabin, round: draft.round,
        out: flexible ? '' : draft.depart, back: flexible || !draft.round ? '' : draft.ret, flexible, length,
      });
      const now = latest.current;
      if (tripKey(now) !== asked) setSearchSays('You changed the trip while I was looking, so I left the price alone.');
      else if (!a) setSearchSays('No flights found for that. Try other dates.');
      else {
        const { dates, ...found } = a;
        saveDraft({ ...now, depart: a.out, ret: a.back, cash: centsToText(a.priceCents), found, dates: keepAnswer(flexible ? (dates ?? []) : (now.dates ?? []), found) });
        setError('');
        requestAnimationFrame(() => result.current?.scrollIntoView({ block: 'start' }));
      }
    } catch (e) {
      setFailed(true);
      setSearchSays(`${TROUBLE_TEXT[troubleOf(e)]}${latest.current.found ? '' : ' You can type a price below for now.'}`);
    }
    setSearching(false);
  };

  const compare = () => {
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
          Fly-Bean doesn't know {unknown.join(' or ')} yet, so it can only price the Chase portal. You can add miles prices on the next page.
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
        {findPrice && (
          <div className="chips" role="group" aria-label="Dates">
            <button className={`chip ${flexible ? '' : 'on'}`} aria-pressed={!flexible} onClick={() => setFlexible(false)}>
              Exact dates
            </button>
            <button className={`chip ${flexible ? 'on' : ''}`} aria-pressed={flexible} onClick={() => setFlexible(true)}>
              Flexible
            </button>
          </div>
        )}
        {flexible && draft.round && (
          <div className="chips" role="group" aria-label="Trip length">
            {LENGTHS.map((l) => (
              <button key={l.id} className={`chip ${length === l.id ? 'on' : ''}`} aria-pressed={length === l.id} onClick={() => setLength(l.id)}>
                {l.label}
              </button>
            ))}
          </div>
        )}
        {flexible && <p className="muted small">I'll look for the cheapest dates in the next 6 months.</p>}
        <div className="grid2" hidden={flexible}>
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
        {draft.cabin !== 'economy' && <p className="note small">Fly-Bean only estimates points for economy. For this cabin, add the miles prices on the next page.</p>}
      </section>

      {findPrice && (
        <section className="part">
          <label>
            <span className="label">Budget per person, if you have one</span>
            <span className="budget">
              <span aria-hidden="true">$</span>
              <input className="field num" inputMode="numeric" placeholder="Any price" value={draft.budget ?? ''} onChange={(e) => set('budget', e.target.value)} />
            </span>
          </label>
          <button className={`btn ${hasPrice ? 'sec' : 'pri'}`} aria-disabled={searching || searchesLeft === 0} onClick={() => searchesLeft !== 0 && find(flexible)}>
            <Icon name="search" size={18} /> {searching ? 'Looking…' : flexible ? 'Find the cheapest dates' : 'Find the price'}
          </button>
          <p className="muted small">
            {searchesLeft === 0 ? 'No searches left to spend this month. You can type a price below.' : `Uses ${cost} ${cost === 1 ? 'search' : 'searches'}.${searchesLeft === null ? '' : ` ${searchesLeft} left this month.`}`}
          </p>
          {searchSays && (
            <p className="error small" role="alert">
              {searchSays}
            </p>
          )}
        </section>
      )}

      <div ref={result} className="result">
        {typing ? (
          <section className="part">
            <label>
              <span className="hand big-hand">Type the ticket price, per person</span>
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
        ) : (
          hasPrice && (
            <TripPrice draft={draft} cents={cashCents} budget={budget} canCheck={searchesLeft !== 0} searching={searching} onPick={pickDate} onCheck={() => find(false)} />
          )
        )}
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {(typing || hasPrice) && (
        <button className="btn pri" onClick={compare}>
          Compare with points <Icon name="plane" size={18} />
        </button>
      )}
      {draft.id && (
        <button className="btn ghost" onClick={() => setDraft({ ...emptyDraft(settings) })}>
          Start a new trip
        </button>
      )}
    </>
  );
}
