import { useEffect, useRef, useState } from 'react';
import type { Settings, Trip } from '../logic/types';
import { loadDraft, loadSettings, loadTrips, saveDraft, saveSettings, saveTrips } from '../storage/store';
import { TripScreen, type Draft, draftFromTrip, emptyDraft } from './TripScreen';
import { CompareScreen } from './CompareScreen';
import { SweetSpotsScreen } from './SweetSpotsScreen';
import { SavedScreen } from './SavedScreen';
import { SettingsScreen } from './SettingsScreen';
import { Bean, Icon, Sky } from './bits';

type Tab = 'trip' | 'compare' | 'spots' | 'saved' | 'settings';
const TABS: { id: Tab; label: string; icon: 'plane' | 'scale' | 'star' | 'heart' | 'gear' }[] = [
  { id: 'trip', label: 'Trip', icon: 'plane' },
  { id: 'compare', label: 'Compare', icon: 'scale' },
  { id: 'spots', label: 'Sweet spots', icon: 'star' },
  { id: 'saved', label: 'Saved', icon: 'heart' },
  { id: 'settings', label: 'Settings', icon: 'gear' },
];

export interface Toast {
  text: string;
  undo?: () => void;
}

export function App() {
  const [tab, setTab] = useState<Tab>('trip');
  const [settings, setSettingsState] = useState<Settings>(loadSettings);
  const [trips, setTripsState] = useState<Trip[]>(loadTrips);
  const [draft, setDraftState] = useState<Draft>(() => loadDraft(emptyDraft(loadSettings())));
  const [currentId, setCurrentId] = useState<string | null>(() => loadTrips()[0]?.id ?? null);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number>(undefined);
  const main = useRef<HTMLElement>(null);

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

  useEffect(() => {
    main.current?.scrollTo(0, 0);
  }, [tab]);

  const current = trips.find((t) => t.id === currentId) ?? null;

  const upsertTrip = (trip: Trip) => {
    const rest = trips.filter((t) => t.id !== trip.id);
    setTrips([trip, ...rest]);
  };

  const openTrip = (trip: Trip) => {
    setCurrentId(trip.id);
    setTab('compare');
  };

  return (
    <div className="app">
      <div className="stage">
        <Sky />
        <main ref={main} className="screen">
          {tab === 'trip' && (
            <TripScreen
              draft={draft}
              setDraft={setDraft}
              settings={settings}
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
          {tab === 'compare' && (
            <CompareScreen
              trip={current}
              settings={settings}
              onChange={(t) => upsertTrip({ ...t, updatedAt: new Date().toISOString() })}
              onNewTrip={() => setTab('trip')}
              onEditTrip={(t) => {
                setDraft(draftFromTrip(t));
                setTab('trip');
              }}
            />
          )}
          {tab === 'spots' && <SweetSpotsScreen />}
          {tab === 'saved' && (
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
          {tab === 'settings' && (
            <SettingsScreen
              settings={settings}
              trips={trips}
              setSettings={setSettings}
              onImport={(s, t) => {
                setSettings(s);
                setTrips(t);
                setCurrentId(t[0]?.id ?? null);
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
          <button key={t.id} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} size={22} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
