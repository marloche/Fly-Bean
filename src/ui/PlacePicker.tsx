import { useEffect, useId, useRef, useState } from 'react';
import { findPlace, placeLabel, searchPlaces, type Place } from '../logic/geo';
import { Icon, Says } from './bits';

interface Choice {
  code: string;
  place: Place | null; // null = a code Fly-Bean doesn't know
}

/** Type a city, airport code, country or nickname; pick from the list. */
export function PlacePicker({
  side,
  autoFocus,
  quick,
  quickTitle,
  onPick,
  onClose,
}: {
  side: 'from' | 'to';
  autoFocus: boolean;
  quick: string[];
  quickTitle: string;
  onPick: (code: string) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [side, autoFocus]);

  const raw = q.trim().toUpperCase();
  const choices: Choice[] = searchPlaces(q).map((p) => ({ code: p.code, place: p }));
  if (/^[A-Z]{3}$/.test(raw) && !findPlace(raw)) choices.push({ code: raw, place: null });
  const at = Math.min(active, Math.max(choices.length - 1, 0));

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(Math.min(at + 1, choices.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(Math.max(at - 1, 0));
    } else if (e.key === 'Enter' && choices[at]) {
      e.preventDefault();
      onPick(choices[at].code);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <section className="card picker" aria-label={side === 'to' ? 'Choose where to' : 'Choose where from'}>
      <div className="search">
        <Icon name="search" size={20} />
        <input
          ref={input}
          role="combobox"
          aria-expanded={choices.length > 0}
          aria-controls={listId}
          aria-activedescendant={choices[at] ? `${listId}-${at}` : undefined}
          aria-autocomplete="list"
          aria-label={side === 'to' ? 'Where to? City, airport or country' : 'Where from? City, airport or country'}
          placeholder={side === 'to' ? 'try “Cancun” or “Japan”' : 'city or airport'}
          value={q}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKey}
        />
        <button className="icon-btn" aria-label="Close search" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
      </div>

      {q.trim() === '' && (
        <div className="quick">
          <p className="hand">{quickTitle}</p>
          <div className="chips">
            {quick.map((code) => {
              const p = findPlace(code);
              return (
                <button key={code} className="chip" onClick={() => onPick(code)}>
                  {p ? p.city : code}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {choices.length > 0 && (
        <ul className="results" role="listbox" id={listId}>
          {choices.map((c, i) => (
            <li
              key={c.code}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === at}
              className={i === at ? 'on' : ''}
              onMouseEnter={() => setActive(i)}
              onClick={() => onPick(c.code)}
            >
              <span className="code-pill">{c.code}</span>
              <span className="what">
                <b>{c.place ? placeLabel(c.place) : `Use code ${c.code}`}</b>
                <small>
                  {c.place
                    ? c.place.kind === 'city'
                      ? `${c.place.airports.join(' · ')} · ${c.place.country}`
                      : c.place.country
                    : "Fly-Bean doesn't know it yet, so only the portal is priced"}
                </small>
              </span>
            </li>
          ))}
        </ul>
      )}

      {q.trim() !== '' && choices.length === 0 && (
        <Says mood="think">Hmm, no match. Try a city or a country, like “Tokyo” or “Jamaica”.</Says>
      )}
    </section>
  );
}
