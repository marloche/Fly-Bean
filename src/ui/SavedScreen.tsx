import type { Settings, Trip } from '../logic/types';
import { compare } from '../logic/points';
import { describeRoute, findPlace } from '../logic/geo';
import { FACTS } from '../logic/data';
import { fmtDate, fmtRange, todayISO } from '../logic/dates';
import { fmtUsd } from '../logic/money';
import { BadgeChip, Header, Icon, Says } from './bits';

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
      <Header title="Saved" sub="Trips you've priced" mood={trips.length ? 'happy' : 'think'} />
      {trips.length === 0 && (
        <section className="part empty">
          <Says mood="think">Nothing here yet. Trips you price and finds you save land here.</Says>
        </section>
      )}
      {trips.map((t) => {
        const best = compare(t, describeRoute(t.from, t.to), FACTS, settings, today).best;
        const dates = t.depart ? `${t.round && t.ret ? fmtRange(t.depart, t.ret) : fmtDate(t.depart)}` : t.round ? 'round trip' : 'one-way';
        return (
          <article key={t.id} className="pass">
            <button className="pass-open" onClick={() => onOpen(t)}>
              <span className="pass-codes">
                <b>{t.from}</b>
                <Icon name="plane" size={16} />
                <b>{t.to}</b>
              </span>
              <span className="muted small">
                {findPlace(t.to)?.city ?? t.to} · <span className="num">{dates} · {fmtUsd(t.cashCents)}</span>
                {t.travelers > 1 && ` · ${t.travelers} people`}
              </span>
              <span className="saved-best">
                {best ? (
                  <>
                    {best.name} <BadgeChip badge={best.badge} cpp={best.cpp} />
                  </>
                ) : (
                  'pay cash'
                )}
              </span>
            </button>
            <button className="icon-btn" aria-label={`Delete trip ${t.from} to ${t.to}`} onClick={() => onDelete(t)}>
              <Icon name="close" size={16} />
            </button>
          </article>
        );
      })}
    </>
  );
}
