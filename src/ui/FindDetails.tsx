import { useEffect, useRef } from 'react';
import type { Find, Rated } from '../logic/finds';
import type { PointsVerdict } from '../logic/types';
import { fmtRange } from '../logic/dates';
import { fmtUsd } from '../logic/money';
import { Back, Ext, Icon, plainLetters } from './bits';
import { Facts, PointsLine, Postcard, stopsText } from './FindBits';
import { HistoryChart } from './PriceChart';

export function FindDetails({
  find,
  shown,
  onShow,
  pointsFor,
  onBack,
  onCompare,
}: {
  find: Find;
  shown: string; // id of the option on screen
  onShow: (id: string) => void;
  pointsFor: (f: Rated) => PointsVerdict;
  onBack: () => void;
  onCompare: (f: Rated) => void;
}) {
  const all: Rated[] = [find, ...find.others];
  const f = all.find((x) => x.option.id === shown) ?? find;
  const others = all.filter((x) => x !== f);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), [shown]);

  return (
    <>
      <Back label="All finds" onClick={onBack} />
      <div className="finds detail">
        <div className="finds-lead">
          <Postcard
            f={f}
            place={find.place}
            title={
              <h1 ref={title} tabIndex={-1}>
                {plainLetters(find.place.city)}
              </h1>
            }
          />
          <Facts f={f} />
          <Ext href={f.option.link} className="btn pri">
            See it on Google Flights
          </Ext>
          <p className="muted small">This may be a basic economy fare without bags. Stops and time are for the way out only.</p>
        </div>

        <div className="finds-rest">
          <section className="part">
            <h2 className="hand big-hand">Price history</h2>
            {f.history.length > 1 ? (
              <>
                <HistoryChart key={f.option.id} f={f} />
                {f.historyFrom === 'own' && <p className="muted small">The lowest price I've seen each day for this route and trip length.</p>}
              </>
            ) : (
              <p>{f.checked ? 'Google has no price history for these dates.' : 'Not checked yet. I check the 3 best new finds each time I look.'}</p>
            )}
          </section>

          {others.length > 0 && (
            <section className="part">
              <h2 className="hand big-hand">Other dates and airports</h2>
              <ul className="plain dates">
                {others.map((x) => (
                  <li key={x.option.id}>
                    <button
                      onClick={(e) => {
                        onShow(x.option.id);
                        e.currentTarget.closest('.screen')?.scrollTo({ top: 0 });
                      }}
                    >
                      <span>
                        <b>{fmtRange(x.option.out, x.option.back)}</b>, {x.option.from} to {x.option.to}
                        <small>
                          {x.airline}, {stopsText(x.stops)}
                          {x.under !== null && x.under > 0 && `, ${Math.round(x.under * 100)}% under usual`}
                        </small>
                      </span>
                      <b className="cost">{fmtUsd(x.priceCents)}</b>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="part">
            <h2 className="hand big-hand">With Chase points</h2>
            <PointsLine v={pointsFor(f)} />
            <p className="muted small">Points prices are estimates. Check for award seats before you transfer: transfers can't be undone.</p>
            <button className="btn sec" onClick={() => onCompare(f)}>
              <Icon name="scale" size={18} /> Compare every option
            </button>
          </section>
        </div>
      </div>
    </>
  );
}
