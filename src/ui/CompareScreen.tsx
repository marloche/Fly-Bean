import { useState } from 'react';
import type { CheckItem, Option, PriceOverride, Settings, Trip } from '../logic/types';
import { compare } from '../logic/points';
import { describeRoute } from '../logic/geo';
import { centsToText, fmtCpp, fmtPts, fmtUsd, parseDollars, parseWhole } from '../logic/money';
import { matchRules } from '../logic/sweetSpots';
import { FACTS, RULES } from '../logic/data';
import { fmtDate, fmtRange, todayISO } from '../logic/dates';
import { SEATS_AERO_URL } from '../logic/links';
import { Back, BadgeChip, BalanceBar, Bean, Ext, Header, Icon } from './bits';

export function tripLine(t: Trip): string {
  const dates = t.depart ? ` · ${t.round && t.ret ? fmtRange(t.depart, t.ret) : fmtDate(t.depart)}` : t.round ? ' · round trip' : ' · one-way';
  return `${t.from} → ${t.to}${dates} · ${fmtUsd(t.cashCents)} cash${t.travelers > 1 ? ` · ${t.travelers} travelers` : ''}`;
}

export function CompareScreen({
  trip,
  settings,
  backLabel,
  onBack,
  onSave,
  onChange,
  onEditTrip,
}: {
  trip: Trip;
  settings: Settings;
  backLabel: string;
  onBack: () => void;
  onSave: (() => void) | null; // null once the trip is in Saved
  onChange: (t: Trip) => void;
  onEditTrip: (t: Trip) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);

  const today = todayISO();
  const route = describeRoute(trip.from, trip.to);
  const result = compare(trip, route, FACTS, settings, today);
  const rules = matchRules(RULES, { key: route.key, miles: route.miles, cabin: trip.cabin }, today);
  const people = trip.travelers;

  const setOverride = (id: string, o: PriceOverride | null) => {
    const overrides = { ...trip.overrides };
    if (o) overrides[id] = o;
    else delete overrides[id];
    onChange({ ...trip, overrides });
    setEditing(null);
  };

  return (
    <>
      <Back label={backLabel} onClick={onBack} />
      <Header
        title="Compare"
        mood={!result.best ? 'sleepy' : result.best.badge === 'good' ? 'wow' : 'happy'}
        sub={<span className="num">{tripLine(trip)}</span>}
      />

      <Verdict best={result.best} options={result.options} trip={trip} poor={settings.thresholds.poor} />

      <div className="sum">
        <h2 className="hand">Ranked by ¢ per point</h2>
        <span className="num">You have {fmtPts(settings.balance)}</span>
      </div>

      <div className="ranked">
        {result.options.map((o, i) => (
          <OptionRow
            key={o.id}
            o={o}
            rank={i + 1}
            balance={settings.balance}
            best={o.id === result.best?.id}
            people={people}
            editing={editing === o.id}
            onEdit={() => setEditing(editing === o.id ? null : o.id)}
            editor={
              o.id === 'portal' ? (
                <BoostEditor
                  value={trip.boostCpp}
                  onSave={(boostCpp) => {
                    onChange({ ...trip, boostCpp });
                    setEditing(null);
                  }}
                  onCancel={() => setEditing(null)}
                />
              ) : (
                <PriceEditor
                  round={trip.round}
                  value={trip.overrides[o.id]}
                  onSave={(v) => setOverride(o.id, v)}
                  onCancel={() => setEditing(null)}
                />
              )
            }
          />
        ))}
      </div>

      {result.check.length > 0 && (
        <section className="part">
          <h2 className="hand big-hand">Check these too</h2>
          <p className="muted small">{trip.flight ? `These partners can book ${trip.flight.airline}, but I don't know the price in miles.` : 'These partners fly the route but price by date.'} Look up the miles, type them in, and they join the ranking.</p>
          {result.check.map((c) => (
            <CheckRow
              key={c.partner.id}
              c={c}
              editing={editing === c.partner.id}
              onEdit={() => setEditing(editing === c.partner.id ? null : c.partner.id)}
              editor={<PriceEditor round={trip.round} value={undefined} onSave={(v) => setOverride(c.partner.id, v)} onCancel={() => setEditing(null)} />}
            />
          ))}
          <p className="small">
            <Ext href={SEATS_AERO_URL} className="textlink">
              Search award seats on seats.aero
            </Ext>
          </p>
        </section>
      )}

      <p className="warn" role="note">
        <b>Psst:</b> Check award seats before you transfer. Transfers can't be undone and can take up to 7 business days.
      </p>

      {rules.length > 0 && (
        <section className="part">
          <h2 className="hand big-hand">Sweet spots for this trip</h2>
          {rules.map((r) => (
            <div key={r.id} className="spot">
              <span className="sticker" aria-hidden="true">
                <Icon name="star" size={16} />
              </span>
              <div>
                <h3 className="h3">{r.title}</h3>
                <p className="small">{r.summary}</p>
                <p className="muted xsmall">
                  Last checked {r.verified} · <a href={r.source} target="_blank" rel="noopener noreferrer">source</a>
                </p>
              </div>
            </div>
          ))}
        </section>
      )}

      {onSave && (
        <button className="btn pri" onClick={onSave}>
          <Icon name="heart" size={18} /> Save this trip
        </button>
      )}
      <button className="btn sec" onClick={() => onEditTrip(trip)}>
        Edit this trip
      </button>
      <p className="muted xsmall fine">
        Estimates from published charts and typical values, not financial advice. Facts last reviewed {FACTS.lastReviewed}.
      </p>
    </>
  );
}

function Verdict({ best, options, trip, poor }: { best: Option | null; options: Option[]; trip: Trip; poor: number }) {
  if (best) {
    const saved = (trip.cashCents - best.taxCentsPerPerson) * trip.travelers;
    return (
      <section className="verdict" aria-live="polite">
        <div className="verdict-main">
          <p className="hand">{best.badge === 'good' ? 'Ooh, nice one!' : 'Best use of points'}</p>
          <p className="big">{best.name}</p>
          <p className="small">
            <span className="num">{fmtPts(best.chaseToMove)}</span> Chase points cover <span className="num">{fmtUsd(saved)}</span> of fare.
            {best.source === 'estimate' && best.id !== 'portal' && ' Estimate, so check seats first.'}
          </p>
        </div>
        <div className="verdict-stub">
          <span className="num cpp-big">{fmtCpp(best.cpp)}</span>
          <span className="xsmall">a point</span>
          <Bean size={34} mood={best.badge === 'good' ? 'wow' : 'happy'} />
        </div>
      </section>
    );
  }
  const anyBetter = options.some((o) => o.badge !== 'poor');
  return (
    <section className="verdict cash" aria-live="polite">
      <div className="verdict-main">
        <p className="hand">Save them for later</p>
        <p className="big">Pay cash, keep your points</p>
        <p className="small">{anyBetter ? "Your balance doesn't cover the better options." : `Nothing here reaches ${fmtCpp(poor)} a point.`}</p>
      </div>
      <div className="verdict-stub">
        <Bean size={44} mood="sleepy" />
      </div>
    </section>
  );
}

function OptionRow({
  o,
  rank,
  balance,
  best,
  people,
  editing,
  onEdit,
  editor,
}: {
  o: Option;
  rank: number;
  balance: number;
  best: boolean;
  people: number;
  editing: boolean;
  onEdit: () => void;
  editor: React.ReactNode;
}) {
  const portal = o.id === 'portal';
  const tag = o.source === 'entered' ? 'You entered this price.' : portal ? '' : 'Estimate, check space.';
  const note = o.note && o.source === 'estimate' ? o.note : '';
  return (
    <article className={`opt ${best ? 'best' : ''}`}>
      <div className="opt-head">
        <span className="rank num" aria-label={`Rank ${rank}`}>
          {rank}
        </span>
        <h2 className="name">
          {o.name} {best && <span className="pick">best pick</span>}
        </h2>
        <p className="pts num">
          {fmtPts(o.milesPerPerson)}
          {o.taxCentsPerPerson > 0 && ` + ${fmtUsd(o.taxCentsPerPerson)}`}
        </p>
      </div>
      <p className="sub">
        {o.sub}
        {people > 1 && ' · per person'}
      </p>
      {(tag || note) && (
        <p className="muted small">
          <span className={`src ${o.source}`}>{tag}</span>
          {note && ` ${note}`}
        </p>
      )}
      {o.warning && <p className="note small">{o.warning}</p>}
      <div className="meta">
        <BadgeChip badge={o.badge} cpp={o.cpp} />
        <span className={`num ${o.affordable ? '' : 'short'}`}>
          {portal ? 'Uses' : 'Transfer'} {fmtPts(o.chaseToMove)} · {o.affordable ? `${fmtPts(o.left)} left` : `short ${fmtPts(-o.left)}`}
        </span>
      </div>
      <BalanceBar use={o.chaseToMove} balance={balance} />
      <div className="actions">
        <Ext href={o.bookUrl} className="textlink">
          {portal ? 'Chase Travel' : 'Check space'}
        </Ext>
        <button className="textlink" aria-expanded={editing} onClick={onEdit}>
          {portal ? 'Enter a Boost' : 'Edit price'}
        </button>
      </div>
      {editing && editor}
    </article>
  );
}

function CheckRow({ c, editing, onEdit, editor }: { c: CheckItem; editing: boolean; onEdit: () => void; editor: React.ReactNode }) {
  return (
    <div className="check">
      <div className="check-head">
        <div>
          <p className="name">{c.partner.name}</p>
          <p className="muted small">
            {c.partner.ratio}:1 · {c.partner.program}
            {c.hint && ` · ${c.hint}`}
          </p>
          {c.partner.statusNote && <p className="note small">{c.partner.statusNote}</p>}
        </div>
      </div>
      <div className="actions">
        <Ext href={c.partner.bookUrl} className="textlink">
          Check price
        </Ext>
        <button className="textlink" aria-expanded={editing} onClick={onEdit}>
          Enter price
        </button>
      </div>
      {editing && editor}
    </div>
  );
}

function PriceEditor({
  round,
  value,
  onSave,
  onCancel,
}: {
  round: boolean;
  value: PriceOverride | undefined;
  onSave: (v: PriceOverride | null) => void;
  onCancel: () => void;
}) {
  const [miles, setMiles] = useState(value ? String(value.points) : '');
  const [tax, setTax] = useState(value ? centsToText(value.taxCents) : '');
  const [err, setErr] = useState('');
  const save = () => {
    const m = parseWhole(miles);
    const t = tax.trim() === '' ? 0 : parseDollars(tax);
    if (m === null || m <= 0) return setErr('Enter the miles as a whole number.');
    if (t === null) return setErr('Enter taxes like 11.20, or leave it empty.');
    onSave({ points: m, taxCents: t });
  };
  return (
    <div className="editor">
      <div className="grid2">
        <label>
          <span className="label">Miles per person</span>
          <input className="field num" inputMode="numeric" value={miles} onChange={(e) => setMiles(e.target.value)} />
        </label>
        <label>
          <span className="label">Taxes per person ($)</span>
          <input className="field num" inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} />
        </label>
      </div>
      <p className="muted xsmall">{round ? 'Whole trip: add both directions.' : 'One-way price.'}</p>
      {err && <p className="error xsmall" role="alert">{err}</p>}
      <div className="actions">
        <button className="btn small pri" onClick={save}>
          Save
        </button>
        {value && (
          <button className="btn small ghost" onClick={() => onSave(null)}>
            Use estimate
          </button>
        )}
        <button className="btn small ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function BoostEditor({ value, onSave, onCancel }: { value: number | null; onSave: (v: number | null) => void; onCancel: () => void }) {
  const [text, setText] = useState(value ? String(value) : '');
  const [err, setErr] = useState('');
  const save = () => {
    const v = Number(text);
    if (!/^\d+(\.\d{1,2})?$/.test(text.trim()) || v < 0.5 || v > 3) return setErr('Enter cents per point, like 1.5.');
    onSave(v);
  };
  return (
    <div className="editor">
      <label>
        <span className="label">Points Boost seen in Chase Travel (¢ per point)</span>
        <input className="field num" inputMode="decimal" placeholder={String(FACTS.portal.boostMaxCpp)} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <p className="muted xsmall">Sapphire Preferred Boosts go up to {FACTS.portal.boostMaxCpp}¢. Only some flights have one.</p>
      {err && <p className="error xsmall" role="alert">{err}</p>}
      <div className="actions">
        <button className="btn small pri" onClick={save}>
          Save
        </button>
        {value && (
          <button className="btn small ghost" onClick={() => onSave(null)}>
            Use base rate
          </button>
        )}
        <button className="btn small ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
