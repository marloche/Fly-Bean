import { FACTS, RULES } from '../logic/data';
import { isExpired } from '../logic/sweetSpots';
import { todayISO } from '../logic/dates';
import { Header, Icon, routeName } from './bits';

export function SweetSpotsScreen() {
  const today = todayISO();
  return (
    <>
      <Header title="Sweet spots" sub="Low-point plays for Chase points" />
      <section className="part">
        {RULES.map((r) => {
          const expired = isExpired(r, today);
          return (
            <div key={r.id} className={`spot ${expired ? 'expired' : ''}`}>
              <span className="sticker" aria-hidden="true">
                <Icon name="star" size={16} />
              </span>
              <div>
                <h2 className="h3">
                  {r.title} {expired && <span className="badge poor">ended {r.validUntil}</span>}
                </h2>
                <p className="small">{r.summary}</p>
                <p className="muted xsmall">{r.routes.map(routeName).join(' · ')}</p>
                <p className="muted xsmall">
                  Last checked {r.verified} · <a href={r.source} target="_blank" rel="noopener noreferrer">source</a>
                </p>
              </div>
            </div>
          );
        })}
      </section>

      <section className="part">
        <h2 className="hand big-hand">Program facts</h2>
        <p className="small">
          Chase Travel: {FACTS.portal.baseCpp}¢ a point, Points Boost up to {FACTS.portal.boostMaxCpp}¢. {FACTS.portal.note}
        </p>
        <h3 className="hand">Airline partners</h3>
        <ul className="plain">
          {FACTS.partners.map((p) => (
            <li key={p.id} className="small">
              <span className="num">{p.ratio}:1</span> {p.name} {p.program}
              {p.status === 'news-only' && <span className="note small"> · not on chase.com yet</span>}
            </li>
          ))}
        </ul>
        {FACTS.notListed.map((n) => (
          <p key={n.name} className="muted xsmall">
            Left out: {n.name}. {n.note}
          </p>
        ))}
        <p className="muted xsmall">
          {FACTS.partnerListSource.note} Partner list checked {FACTS.partnerListSource.verified} on{' '}
          <a href={FACTS.partnerListSource.url} target="_blank" rel="noopener noreferrer">
            chase.com
          </a>
          .
        </p>
      </section>
    </>
  );
}
