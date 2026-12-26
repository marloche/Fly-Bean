import type { RouteAnswer, RouteDate } from '../live/api';
import { routeReason } from '../logic/finds';
import { fmtDate, fmtRange, fmtWeekdays } from '../logic/dates';
import { googleFlightsUrl } from '../logic/links';
import { fmtUsd } from '../logic/money';
import { sameDates, withinBudget } from '../logic/tripDates';
import type { Draft } from './TripScreen';
import { Ext } from './bits';
import { stopsText } from './FindBits';

const datesOf = (d: { out: string; back: string }) => (d.back ? fmtRange(d.out, d.back) : fmtDate(d.out));

/** The ticket price as a result: big, read-only, and next to the dates it belongs to. */
export function TripPrice({
  draft,
  cents,
  budget,
  canCheck,
  searching,
  onPick,
  onCheck,
}: {
  draft: Draft;
  cents: number;
  budget: number | null;
  canCheck: boolean;
  searching: boolean;
  onPick: (d: RouteDate) => void;
  onCheck: () => void;
}) {
  const found: RouteAnswer | null = draft.found ?? null;
  const all = draft.dates ?? [];
  const inBudget = withinBudget(all, budget);
  const shown = inBudget.length > 0 ? inBudget : all;
  const chosen = { out: draft.depart, back: draft.round ? draft.ret : '' };
  const over = budget !== null && cents > budget;

  return (
    <section className="part" aria-label="Ticket price">
      <h2 className="hand big-hand">Ticket price</h2>
      <div role="status">
        <p className="price-tag">
          <span className="hole" aria-hidden="true" />
          <b className="price num">{fmtUsd(cents)}</b>
          <span className="per">
            per person
            <br />
            {draft.round ? 'round trip' : 'one-way'}
          </span>
        </p>
        <p className="small">
          {chosen.out && <b>{datesOf(chosen)}</b>}
          {found && `, ${found.from} to ${found.to}`}
          {found?.airline && `, ${found.airline}`}
          {found && found.stops !== null && `, ${stopsText(found.stops)}${found.back ? ' way out' : ''}`}
          {found ? `. ${found.checked ? routeReason(found) : 'From the price calendar, not checked yet.'}` : `${chosen.out ? '. ' : ''}The price you entered before.`}
        </p>
        {draft.travelers > 1 && (
          <p className="small num">
            {fmtUsd(cents * draft.travelers)} for {draft.travelers} travelers
          </p>
        )}
        {over && <p className="note small">{`That's ${fmtUsd(cents - budget)} over your ${fmtUsd(budget)} budget.`}</p>}
      </div>
      <div className="actions">
        {found && !found.checked && canCheck && (
          <button className="btn small sec" aria-disabled={searching} onClick={onCheck}>
            {searching ? 'Checking…' : 'Check this price (1 search)'}
          </button>
        )}
        <Ext href={found?.link ?? googleFlightsUrl(draft)} className="textlink">
          See it on Google Flights
        </Ext>
      </div>

      {shown.length > 1 && (
        <>
          <h3 className="hand">{inBudget.length > 0 && budget !== null ? 'Dates in your budget' : 'Cheapest dates'}</h3>
          <ul className="dates">
            {shown.map((d) => {
              const on = sameDates(d, chosen);
              return (
                <li key={d.out + d.back}>
                  <button className={on ? 'on' : ''} aria-pressed={on} onClick={() => onPick(d)}>
                    <span>
                      <b>{datesOf(d)}</b>
                      <small>
                        {fmtWeekdays(d.out, d.back)}
                        {d.answer ? ' · checked' : ''}
                      </small>
                    </span>
                    <b className="num">{fmtUsd(d.answer?.priceCents ?? d.priceCents)}</b>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="muted small">Tap a date to use it. Prices are per person, and can change until you check them.</p>
        </>
      )}
    </section>
  );
}
