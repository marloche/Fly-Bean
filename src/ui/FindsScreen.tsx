import { useMemo, type ReactNode } from 'react';
import { NO_FILTERS, isFiltered, rankFinds, type Filters, type Find, type TripLength } from '../logic/finds';
import type { PointsVerdict, Zone } from '../logic/types';
import { TROUBLE_TEXT } from '../live/client';
import { fmtAge, todayISO } from '../logic/dates';
import { fmtUsd } from '../logic/money';
import { SCAN_STEPS, type FindsState } from '../live/useFinds';
import { Header, Icon, Says, ZONE_SHORT, plainLetters } from './bits';
import { Facts, Photo, PointsLine, Postcard, TierTag, Why } from './FindBits';
import { Spark } from './PriceChart';
import { StateCard } from './StateCard';

const LENGTHS: { id: TripLength; label: string }[] = [
  { id: 'weekend', label: 'Weekend' },
  { id: 'week', label: '1 week' },
  { id: 'two-weeks', label: '2 weeks' },
];
const PRICES = [15_000, 25_000, 40_000, 60_000, 100_000];

export function FindsScreen({
  state,
  pointsFor,
  filters,
  setFilters,
  onOpen,
  onSettings,
  onTrip,
}: {
  state: FindsState;
  pointsFor: (f: Find) => PointsVerdict;
  filters: Filters;
  setFilters: (f: Filters) => void;
  onOpen: (f: Find) => void;
  onSettings: () => void;
  onTrip: () => void;
}) {
  const { file, offline, status } = state;
  const finds = useMemo(() => (file ? rankFinds(file.places, filters, todayISO()) : []), [file, filters]);

  const byHand = (look: string) => (
    <button className={`btn ${look}`} onClick={onTrip}>
      Price a trip by hand
    </button>
  );
  if (!file) {
    return (
      <>
        <Header title="Fly-Bean" sub="Cheap seats, sniffed out" />
        {status === 'loading' && <StateCard kind="loading" says="Hold on, I'm peeking at today's fares." />}
        {status === 'setup' && (
          <StateCard kind="setup" says="Connect live prices and I'll hunt for cheap flights every Saturday.">
            <button className="btn pri" onClick={onSettings}>
              Set up live prices
            </button>
            {byHand('ghost')}
          </StateCard>
        )}
        {status !== 'loading' && status !== 'setup' && offline && (
          <StateCard kind="offline" says="You're offline, and I have no finds saved on this device yet.">
            {byHand('sec')}
          </StateCard>
        )}
        {status === 'ready' && !offline && (
          <>
            <StateCard kind="setup" says="Connected! I'll look every Saturday, or right now if you like." />
            <LookAgain state={state} />
          </>
        )}
        {status === 'error' && !offline && (
          <StateCard kind="error" says={state.trouble && state.trouble !== 'unreachable' ? TROUBLE_TEXT[state.trouble] : "I couldn't reach your Worker. Try again, or check its address and passcode."}>
            <button className="btn pri" onClick={state.retry}>
              Try again
            </button>
            <button className="btn sec" onClick={onSettings}>
              Open Settings
            </button>
            {byHand('ghost')}
          </StateCard>
        )}
      </>
    );
  }

  const [top, ...rest] = finds;
  const lookAgain = <LookAgain state={state} />;

  return (
    <div className="finds">
      <div className="finds-lead">
        <Header title="Fly-Bean" mood={top?.tier === 'unreal' ? 'wow' : top ? 'happy' : 'sleepy'} sub={<Age text={`Found ${fmtAge(file.scannedAt)}`} />} />
        {offline && (
          <p className="stale" role="status">
            You're offline, so these are the last finds I have.
          </p>
        )}
        {status === 'error' && !offline && (
          <p className="stale" role="status">
            {state.trouble ? TROUBLE_TEXT[state.trouble] : "I couldn't reach your Worker."} These are the last finds I have.{' '}
            <button className="textlink" onClick={state.retry}>
              Try again
            </button>
          </p>
        )}
        {file.places.length > 0 && <FilterBar filters={filters} setFilters={setFilters} regions={[...new Set(file.places.map((p) => p.region))].filter((r) => r !== null)} />}
        {top ? (
          <article className="find hero" onClick={() => onOpen(top)}>
            <Postcard
              f={top}
              place={top.place}
              title={
                <h2>
                  <OpenButton f={top} />
                </h2>
              }
            />
            <div className="under">
              <Facts f={top} />
              {top.history.length > 1 && (
                <figure>
                  <Spark f={top} width={150} height={52} />
                  <figcaption>Last {top.days} days</figcaption>
                </figure>
              )}
            </div>
            <PointsLine v={pointsFor(top)} />
          </article>
        ) : isFiltered(filters) && file.places.length > 0 ? (
          <section className="part empty">
            <Says mood="think">Nothing fits those filters.</Says>
            <button className="btn sec" onClick={() => setFilters(NO_FILTERS)}>
              Clear filters
            </button>
          </section>
        ) : (
          <StateCard kind="empty" says="I only show fares well under their usual price, and there are none today." />
        )}
        {rest.length === 0 && lookAgain}
      </div>

      {rest.length > 0 && (
        <div className="finds-rest">
          <h2 className="hand big-hand">More good ones</h2>
          {rest.map((f) => (
            <Row key={f.place.id} f={f} onOpen={onOpen} points={<PointsLine v={pointsFor(f)} />} />
          ))}
          {lookAgain}
        </div>
      )}
    </div>
  );
}

// Opening happens on the card, so a click anywhere works; the button gives it to keyboards and screen readers.
const OpenButton = ({ f }: { f: Find }) => (
  <button className="find-open" id={`find-${f.place.id}`}>
    {plainLetters(f.place.city)}
    <span className="sr">, {fmtUsd(f.priceCents)}. Open details</span>
  </button>
);

function Row({ f, onOpen, points }: { f: Find; onOpen: (f: Find) => void; points: ReactNode }) {
  return (
    <article className="find row" onClick={() => onOpen(f)}>
      <div className="row-side">
        <div className="print">
          <Photo place={f.place} />
          {f.tier && <TierTag tier={f.tier} />}
        </div>
        <Spark f={f} width={112} height={38} />
      </div>
      <div className="row-main">
        <div className="row-head">
          <h3>
            <OpenButton f={f} />
          </h3>
          <p className="cost">{fmtUsd(f.priceCents)}</p>
        </div>
        <Why f={f} />
        <Facts f={f} />
        {points}
      </div>
    </article>
  );
}

/** Keeps the numbers in a sentence out of the handwriting font. */
const Age = ({ text }: { text: string }) => (
  <>
    {text.split(/(\d+|[A-Z]{3}\b)/).map((part, i) =>
      i % 2 ? (
        <span key={i} className="num">
          {part}
        </span>
      ) : (
        part
      ),
    )}
  </>
);

function FilterBar({ filters, setFilters, regions }: { filters: Filters; setFilters: (f: Filters) => void; regions: Zone[] }) {
  const set = (f: Partial<Filters>) => setFilters({ ...filters, ...f });
  return (
    <div className="filters" role="group" aria-label="Filters">
      <Pick label="Trip length" shown={LENGTHS.find((l) => l.id === filters.length)?.label ?? 'Length'} value={filters.length} onChange={(v) => set({ length: v as Filters['length'] })}>
        <option value="any">Any length</option>
        {LENGTHS.map((l) => (
          <option key={l.id} value={l.id}>
            {l.label}
          </option>
        ))}
      </Pick>
      <Pick label="Region" shown={filters.region === 'any' ? 'Where' : ZONE_SHORT[filters.region]} value={filters.region} onChange={(v) => set({ region: v as Filters['region'] })}>
        <option value="any">Anywhere</option>
        {regions.map((r) => (
          <option key={r} value={r}>
            {ZONE_SHORT[r]}
          </option>
        ))}
      </Pick>
      <button className={`chip ${filters.nonstop ? 'on' : ''}`} aria-pressed={filters.nonstop} onClick={() => set({ nonstop: !filters.nonstop })}>
        Nonstop
      </button>
      <Pick
        label="Highest price"
        shown={filters.maxCents === null ? 'Price' : `Under ${fmtUsd(filters.maxCents)}`}
        value={filters.maxCents === null ? 'any' : String(filters.maxCents)}
        onChange={(v) => set({ maxCents: v === 'any' ? null : Number(v) })}
      >
        <option value="any">Any price</option>
        {PRICES.map((p) => (
          <option key={p} value={p}>
            Under {fmtUsd(p)}
          </option>
        ))}
      </Pick>
    </div>
  );
}

/** A chip with a real select on top, so phones get their own picker and the chip can stay short. */
function Pick({ label, shown, value, onChange, children }: { label: string; shown: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <span className={`chip pick-chip ${value === 'any' ? '' : 'on'}`}>
      <span aria-hidden="true">{shown}</span>
      <Icon name="down" size={14} />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </span>
  );
}

function LookAgain({ state }: { state: FindsState }) {
  const { scanStep, searchesLeft } = state;
  if (state.offline || searchesLeft === null) return null;
  const busy = scanStep !== null;
  const trouble = !busy && state.status === 'ready' && state.trouble && state.trouble !== 'no-searches' && <p className="stale" role="status">{TROUBLE_TEXT[state.trouble]}</p>;
  if (!busy && searchesLeft < 1) return <p className="again muted small">No searches left to spend this month. I still look every Saturday.</p>;
  return (
    <div className="again">
      {trouble}
      <button className="btn sec" aria-disabled={busy} onClick={() => !busy && state.scan()}>
        <Icon name="search" size={18} /> {busy ? `Looking, ${scanStep} of ${SCAN_STEPS}` : 'Look again now'}
      </button>
      <p className="muted small">
        Uses up to {SCAN_STEPS} searches. {searchesLeft} left this month.
      </p>
    </div>
  );
}
