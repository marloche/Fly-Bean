import { useLayoutEffect, useRef, useState } from 'react';
import type { Settings, Trip, Zone } from '../logic/types';
import { NO_FILTERS, tripFromFind, type Filters, type Find, type Rated } from '../logic/finds';
import { pointsVerdict } from '../logic/points';
import { describeRoute } from '../logic/geo';
import { FACTS } from '../logic/data';
import { todayISO } from '../logic/dates';
import { useFinds } from '../live/useFinds';
import { askRoute, type Live } from '../live/client';
import type { RouteAsk } from '../live/api';
import { loadDraft, loadLive, loadSettings, loadTrips, saveDraft, saveLive, saveSettings, saveTrips } from '../storage/store';
import { FindsScreen } from './FindsScreen';
import { FindDetails } from './FindDetails';
import { TripScreen, type Draft, draftFromTrip, emptyDraft } from './TripScreen';
import { CompareScreen } from './CompareScreen';
import { SweetSpotsScreen } from './SweetSpotsScreen';
import { SavedScreen } from './SavedScreen';
import { SettingsScreen } from './SettingsScreen';
import { Bean, Icon, Overhead, Sky, type IconName } from './bits';

type Tab = 'finds' | 'trip' | 'spots' | 'saved' | 'settings';
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'finds', label: 'Finds', icon: 'postcard' },
  { id: 'trip', label: 'Trip', icon: 'plane' },
  { id: 'spots', label: 'Sweet spots', icon: 'star' },
  { id: 'saved', label: 'Saved', icon: 'heart' },
  { id: 'settings', label: 'Settings', icon: 'gear' },
];

// A page opens on top of a tab and always has a way back.
type Page = { kind: 'find'; find: Find; shown: string } | { kind: 'compare'; trip: Trip };
const BACK_TO: Record<Tab, string> = { finds: 'All finds', trip: 'Your trip', spots: 'Sweet spots', saved: 'Saved trips', settings: 'Settings' };

export interface Toast {
  text: string;
  undo?: () => void;
}

export function App() {
  const [tab, setTab] = useState<Tab>('finds');
  const [pages, setPages] = useState<Page[]>([]);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const [live, setLiveState] = useState<Live | null>(loadLive);
  const { state: finds, workerStatus, setWorkerStatus } = useFinds(live, settings.homeAirports);
  const [trips, setTripsState] = useState<Trip[]>(loadTrips);
  const [draft, setDraftState] = useState<Draft>(() => loadDraft(emptyDraft(loadSettings())));
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number>(undefined);
  const main = useRef<HTMLElement>(null);
  const places = useRef<{ top: number; focus: string | null }[]>([]); // where each covered screen was
  const restore = useRef<{ top: number; focus: string | null } | null>(null);

  const setSettings = (s: Settings) => {
    setSettingsState(s);
    saveSettings(s);
  };
  const setTrips = (t: Trip[]) => {
    setTripsState(t);
    saveTrips(t);
  };
  const setDraft = (d: Draft) => {
    setDraftState(d);
    saveDraft(d);
  };

  const showToast = (t: Toast) => {
    window.clearTimeout(toastTimer.current);
    setToast(t);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };

  const setLive = (l: Live | null) => {
    setLiveState(l);
    saveLive(l);
  };
  // Runs here on the device, so the Chase balance never goes to the Worker.
  const pointsFor = (f: Rated, region: Zone | null) => {
    const trip = tripFromFind(f, region, '');
    return pointsVerdict(trip, describeRoute(trip.from, trip.to), FACTS, settings, todayISO());
  };
  const findPrice = live
    ? async (ask: RouteAsk) => {
        const reply = await askRoute(live, ask);
        setWorkerStatus(reply.status);
        return reply.answer;
      }
    : null;

  const goTo = (t: Tab) => {
    places.current = [];
    setPages([]);
    setTab(t);
  };
  const open = (page: Page) => {
    places.current.push({ top: main.current?.scrollTop ?? 0, focus: page.kind === 'find' ? `find-${page.find.place.id}` : null });
    setPages([...pages, page]);
  };
  const replace = (page: Page) => setPages([...pages.slice(0, -1), page]);
  const back = () => {
    restore.current = places.current.pop() ?? null;
    setPages(pages.slice(0, -1));
  };

  // A new screen starts at its top; going back returns to the same spot and the same card.
  useLayoutEffect(() => {
    const to = restore.current;
    restore.current = null;
    main.current?.scrollTo(0, to?.top ?? 0);
    ((to?.focus && document.getElementById(to.focus)) || main.current)?.focus({ preventScroll: true });
  }, [tab, pages.length]);

  const page = pages[pages.length - 1];
  const below = pages[pages.length - 2];

  const upsertTrip = (trip: Trip) => {
    const rest = trips.filter((t) => t.id !== trip.id);
    setTrips([trip, ...rest]);
  };

  const openTrip = (trip: Trip) => open({ kind: 'compare', trip });

  const comparePage = (opened: Trip) => {
    const saved = trips.find((t) => t.id === opened.id);
    return (
      <CompareScreen
        trip={saved ?? opened}
        settings={settings}
        backLabel={below?.kind === 'find' ? below.find.place.city : BACK_TO[tab]}
        onBack={back}
        onSave={
          saved
            ? null
            : () => {
                upsertTrip(opened);
                showToast({ text: 'Saved' });
              }
        }
        onChange={(t) => {
          const next = { ...t, updatedAt: new Date().toISOString() };
          if (saved) upsertTrip(next);
          else replace({ kind: 'compare', trip: next });
        }}
        onEditTrip={(t) => {
          setDraft(draftFromTrip(t));
          goTo('trip');
        }}
      />
    );
  };

  return (
    <div className="app">
      <div className="stage">
        <Sky />
        <main ref={main} className="screen" tabIndex={-1}>
          <Overhead />
          {import.meta.env.DEV && finds.sample && <p className="sample">Sample: made-up fares for testing</p>}
          {page?.kind === 'find' && (
            <FindDetails
              find={page.find}
              shown={page.shown}
              onShow={(shown) => replace({ ...page, shown })}
              pointsFor={(f) => pointsFor(f, page.find.place.region)}
              onBack={back}
              onCompare={(f) => open({ kind: 'compare', trip: tripFromFind(f, page.find.place.region, new Date().toISOString()) })}
            />
          )}
          {page?.kind === 'compare' && comparePage(page.trip)}
          {!page && tab === 'finds' && (
            <FindsScreen
              state={finds}
              pointsFor={(f) => pointsFor(f, f.place.region)}
              filters={filters}
              setFilters={setFilters}
              onOpen={(find) => open({ kind: 'find', find, shown: find.option.id })}
              onSettings={() => goTo('settings')}
              onTrip={() => goTo('trip')}
            />
          )}
          {!page && tab === 'trip' && (
            <TripScreen
              draft={draft}
              setDraft={setDraft}
              settings={settings}
              findPrice={findPrice}
              searchesLeft={workerStatus?.left ?? null}
              onCompare={(trip) => {
                // Re-comparing a saved trip keeps typed-in prices, unless the route or cabin changed.
                const old = trips.find((t) => t.id === trip.id);
                const same = old && old.from === trip.from && old.to === trip.to && old.round === trip.round && old.cabin === trip.cabin;
                const merged = old ? { ...trip, createdAt: old.createdAt, ...(same ? { boostCpp: old.boostCpp, overrides: old.overrides } : {}) } : trip;
                upsertTrip(merged);
                setDraft({ ...draft, id: trip.id });
                openTrip(merged);
              }}
            />
          )}
          {!page && tab === 'spots' && <SweetSpotsScreen />}
          {!page && tab === 'saved' && (
            <SavedScreen
              trips={trips}
              settings={settings}
              onOpen={openTrip}
              onDelete={(trip) => {
                const before = trips;
                setTrips(trips.filter((t) => t.id !== trip.id));
                showToast({ text: 'Trip deleted', undo: () => setTrips(before) });
              }}
            />
          )}
          {!page && tab === 'settings' && (
            <SettingsScreen
              settings={settings}
              trips={trips}
              setSettings={setSettings}
              live={live}
              setLive={setLive}
              workerStatus={workerStatus}
              setWorkerStatus={setWorkerStatus}
              onImport={(s, t) => {
                setSettings(s);
                setTrips(t);
                showToast({ text: `Backup loaded: ${t.length} trips` });
              }}
              toast={showToast}
            />
          )}
        </main>
      </div>

      {toast && (
        <div className="toast" role="status">
          <Bean size={26} mood="happy" />
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              className="link"
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}

      <nav className="nav" aria-label="Screens">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => goTo(t.id)}>
            <Icon name={t.icon} size={22} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
