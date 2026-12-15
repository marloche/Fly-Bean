import type { Settings, Trip } from '../logic/types';
import { compare } from '../logic/points';
import { describeRoute } from '../logic/geo';
import { FACTS } from '../logic/data';
import { todayISO } from '../logic/dates';
import { BadgeChip, Bean, Header } from './bits';
import { tripLine } from './CompareScreen';

export function SavedScreen({
  trips,
  settings,
  onOpen,
  onDelete,
}: {
  trips: Trip[];
  settings: Settings;
  onOpen: (t: Trip) => void;
  onDelete: (t: Trip) => void;
}) {
  const today = todayISO();
  return (
    <>
      <Header title="Saved" sub="Trips you've priced" />
      {trips.length === 0 && (
        <section className="card empty">
          <Bean size={72} />
          <p>Trips you compare show up here.</p>
        </section>
      )}
      {trips.map((t) => {
        const best = compare(t, describeRoute(t.from, t.to), FACTS, settings, today).best;
        return (
          <article key={t.id} className="card saved">
            <button className="saved-open" onClick={() => onOpen(t)}>
              <span className="name num">{tripLine(t)}</span>
              <span className="saved-best">
                {best ? (
                  <>
                    {best.name} <BadgeChip badge={best.badge} cpp={best.cpp} />
                  </>
                ) : (
                  'Pay cash'
                )}
              </span>
            </button>
            <button className="btn small ghost" aria-label={`Delete trip ${t.from} to ${t.to}`} onClick={() => onDelete(t)}>
              Delete
            </button>
          </article>
        );
      })}
    </>
  );
}
