import type { ReactNode } from 'react';
import type { Badge, Zone } from '../logic/types';
import { fmtCpp } from '../logic/money';

export type Mood = 'happy' | 'wow' | 'sleepy' | 'think';

const INK = '#1a1f45';

/** The Fly-Bean mascot. Moods: happy (default), wow (great deal), sleepy (pay cash), think (empty). */
export function Bean({ size = 48, mood = 'happy', bob = false }: { size?: number; mood?: Mood; bob?: boolean }) {
  return (
    <svg className={`bean ${bob ? 'bob' : ''}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g className="wing wing-l">
        <path d="M10 30 C2 22 4 14 12 18 C16 20 18 26 18 30Z" fill="#cfd8ff" />
      </g>
      <g className="wing wing-r">
        <path d="M54 30 C62 22 60 14 52 18 C48 20 46 26 46 30Z" fill="#cfd8ff" />
      </g>
      <path d="M32 10 C46 10 52 22 50 34 C48 48 40 56 30 54 C18 52 14 42 16 30 C18 18 22 10 32 10Z" fill="#8fe388" />
      <path d="M24 16 C27 13 31 12 34 13" stroke="#c9f5c2" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {mood === 'happy' && (
        <>
          <circle cx="26" cy="30" r="2.6" fill={INK} />
          <circle cx="38" cy="30" r="2.6" fill={INK} />
          <circle cx="26.9" cy="29.1" r="0.8" fill="#fff" />
          <circle cx="38.9" cy="29.1" r="0.8" fill="#fff" />
          <path d="M29 37 Q32 40 35 37" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      )}
      {mood === 'wow' && (
        <>
          <path d="M26 26 L27.2 29 L30 30 L27.2 31 L26 34 L24.8 31 L22 30 L24.8 29Z" fill={INK} />
          <path d="M38 26 L39.2 29 L42 30 L39.2 31 L38 34 L36.8 31 L34 30 L36.8 29Z" fill={INK} />
          <ellipse cx="32" cy="39" rx="2.6" ry="3" fill={INK} />
        </>
      )}
      {mood === 'sleepy' && (
        <>
          <path d="M23 30 Q26 32.5 29 30" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M35 30 Q38 32.5 41 30" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M30 38 Q32 37 34 38" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
          <text x="46" y="14" fontSize="10" fill="#cfd8ff" fontFamily="Gaegu, sans-serif" fontWeight="700">z</text>
          <text x="52" y="8" fontSize="7" fill="#cfd8ff" fontFamily="Gaegu, sans-serif" fontWeight="700">z</text>
        </>
      )}
      {mood === 'think' && (
        <>
          <circle cx="26" cy="30" r="2.6" fill={INK} />
          <circle cx="38" cy="30" r="2.6" fill={INK} />
          <circle cx="27" cy="28.8" r="0.9" fill="#fff" />
          <circle cx="39" cy="28.8" r="0.9" fill="#fff" />
          <path d="M29.5 38.5 L34.5 37.5" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      <circle cx="22" cy="35" r="2.4" fill="#ff9cb8" opacity=".75" />
      <circle cx="42" cy="35" r="2.4" fill="#ff9cb8" opacity=".75" />
    </svg>
  );
}

/** Bean with a speech bubble. */
export function Says({ mood = 'happy', children }: { mood?: Mood; children: ReactNode }) {
  return (
    <div className="says">
      <Bean size={56} mood={mood} bob />
      <p className="bubble">{children}</p>
    </div>
  );
}

export function Header({ title, sub, mood = 'happy' }: { title: string; sub?: ReactNode; mood?: Mood }) {
  return (
    <header className="top">
      <Bean mood={mood} bob />
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted small">{sub}</p>}
      </div>
    </header>
  );
}

/** Stars, a moon and a cloud bank behind everything. Decoration only. */
export function Sky() {
  const stars = [
    [8, 9, 0], [22, 4, 1.2], [37, 13, 2.1], [55, 6, 0.6], [71, 11, 1.7], [90, 5, 2.6],
    [14, 28, 0.9], [48, 24, 2.4], [83, 30, 1.4], [6, 52, 2], [93, 48, 0.3], [30, 62, 1.1], [65, 70, 2.8],
  ];
  return (
    <div className="sky" aria-hidden="true">
      {stars.map(([x, y, d], i) => (
        <span key={i} className={`star ${i % 3 === 0 ? 'big' : ''}`} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />
      ))}
      <svg className="moon" width="44" height="44" viewBox="0 0 44 44">
        <path d="M30 6 A17 17 0 1 0 38 33 A14 14 0 1 1 30 6Z" fill="#ffe9a8" />
        <circle cx="17" cy="27" r="2" fill="#f4d98a" />
        <circle cx="23" cy="34" r="1.3" fill="#f4d98a" />
      </svg>
      <svg className="clouds" viewBox="0 0 400 60" preserveAspectRatio="none">
        <path d="M0 60 V38 Q20 20 44 32 Q60 12 88 28 Q110 14 132 30 Q160 10 190 30 Q214 16 236 32 Q262 12 290 30 Q312 18 334 32 Q360 14 384 30 Q394 26 400 30 V60Z" fill="#1c2350" />
      </svg>
    </div>
  );
}

type IconName = 'plane' | 'scale' | 'star' | 'heart' | 'gear' | 'swap' | 'search' | 'close';
const ICONS: Record<IconName, ReactNode> = {
  plane: <path d="M3 13 L21 5 L15 20 L12 14 Z M12 14 L21 5" />,
  scale: (
    <>
      <path d="M12 4 V20 M7 20 H17 M5 8 H19" />
      <path d="M5 8 L2.5 14 Q5 16.5 7.5 14 Z M19 8 L16.5 14 Q19 16.5 21.5 14 Z" />
    </>
  ),
  star: <path d="M12 3.5 L14.4 9 L20.3 9.5 L15.8 13.4 L17.2 19.3 L12 16.2 L6.8 19.3 L8.2 13.4 L3.7 9.5 L9.6 9 Z" />,
  heart: <path d="M12 20 C5 15 3 11.5 3 8.6 C3 6 5 4 7.5 4 C9.5 4 11 5.2 12 7 C13 5.2 14.5 4 16.5 4 C19 4 21 6 21 8.6 C21 11.5 19 15 12 20 Z" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5 V5.5 M12 18.5 V21.5 M2.5 12 H5.5 M18.5 12 H21.5 M5.3 5.3 L7.4 7.4 M16.6 16.6 L18.7 18.7 M5.3 18.7 L7.4 16.6 M16.6 7.4 L18.7 5.3" />
    </>
  ),
  swap: <path d="M7 4 L4 7 L7 10 M4 7 H17 M17 14 L20 17 L17 20 M20 17 H7" />,
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15 L20 20" />
    </>
  ),
  close: <path d="M6 6 L18 18 M18 6 L6 18" />,
};

export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

const BADGE: Record<Badge, { word: string; mark: string }> = {
  good: { word: 'great', mark: '✦' },
  ok: { word: 'okay', mark: '•' },
  poor: { word: 'meh', mark: '☁' },
};
export const BadgeChip = ({ badge, cpp }: { badge: Badge; cpp: number }) => (
  <span className={`badge ${badge}`}>
    <span aria-hidden="true">{BADGE[badge].mark}</span> <span className="num">{fmtCpp(cpp)}</span> {BADGE[badge].word}
  </span>
);

export const ZONE_NAMES: Record<Zone, string> = {
  NA: 'US & Canada',
  PAC: 'Hawaii',
  CAR: 'Mexico, Caribbean & Central America',
  SA: 'South America',
  EU: 'Europe',
  ME: 'Middle East',
  ASIA: 'Asia',
  OCE: 'Australia & NZ',
};

export function routeName(key: string): string {
  if (key === '*') return 'Any route';
  const [a, b] = key.split('-') as Zone[];
  return a === b ? `Within ${ZONE_NAMES[a]}` : `${ZONE_NAMES[a]} ↔ ${ZONE_NAMES[b]}`;
}

export const Ext = ({ href, children, className = 'btn sec' }: { href: string; children: ReactNode; className?: string }) => (
  <a className={className} href={href} target="_blank" rel="noopener noreferrer">
    {children} <span aria-hidden="true">↗</span>
    <span className="sr">(opens in a new tab)</span>
  </a>
);

/** Thin bar: how much of the balance an option uses. */
export function BalanceBar({ use, balance }: { use: number; balance: number }) {
  const pct = balance > 0 ? Math.min(100, (use / balance) * 100) : 100;
  return (
    <span className={`bar ${use > balance ? 'over' : ''}`} aria-hidden="true">
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}
