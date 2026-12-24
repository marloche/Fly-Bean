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

/** Gaegu has no accented letters, so a name written in it goes without them: Medellin, Sao Paulo. */
export const plainLetters = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '');

export const Back = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <div className="backbar">
    <button className="back" onClick={onClick}>
      <Icon name="back" size={20} /> {plainLetters(label)}
    </button>
  </div>
);

/** Seeded random numbers, so the sky looks the same on every visit. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const STARS = (() => {
  const r = seeded(7);
  return Array.from({ length: 56 }, () => {
    const x = r() * 100;
    const y = Math.pow(r(), 1.5) * 66; // more stars high up, fewer near the city glow
    const k = r();
    return { x, y, size: k > 0.93 ? 3 : k > 0.7 ? 2 : 1.2, delay: r() * 6, dur: 2.5 + r() * 4, still: r() < 0.35 };
  });
})();

// Up beside the title, where there is no text to get in the way of.
const SPARKLES = [
  { x: 4, y: 1.6, s: 9 },
  { x: 63, y: 2.4, s: 11 },
  { x: 92, y: 10.5, s: 8 },
];

// Miami-ish skyline: [x, width, height], standing on the waterline at y = 128.
const FAR = [
  [92, 14, 36], [106, 10, 50], [116, 18, 28], [134, 12, 62], [146, 16, 44], [162, 8, 70], [170, 20, 38],
  [190, 14, 56], [204, 22, 32], [226, 12, 84], [238, 16, 48], [254, 10, 60], [264, 18, 34], [282, 14, 52],
  [296, 12, 40], [308, 20, 28],
];
const NEAR = [[98, 30, 20], [150, 26, 16], [198, 32, 22], [246, 28, 18], [288, 34, 14]];

const WINDOWS = (() => {
  const r = seeded(21);
  const out: { x: number; y: number; blink: boolean; delay: number }[] = [];
  for (const [x, w, h] of FAR) {
    for (let wx = x + 3; wx < x + w - 2; wx += 4) {
      for (let wy = 128 - h + 6; wy < 122; wy += 6) {
        if (r() > 0.83) out.push({ x: wx, y: wy, blink: r() > 0.8, delay: r() * 20 });
      }
    }
  }
  return out;
})();

const FRONDS = [
  'M2 0 Q-14 -10 -30 2 Q-14 -4 2 3Z',
  'M2 0 Q-8 -18 -22 -20 Q-8 -10 2 2Z',
  'M2 0 Q8 -20 24 -20 Q10 -10 3 2Z',
  'M2 0 Q18 -8 34 4 Q18 -2 3 3Z',
  'M2 0 Q-4 8 -14 18 Q-2 8 2 2Z',
  'M2 0 Q10 8 18 20 Q8 8 3 2Z',
];

export const Palm = ({ x, y, s, flip = false }: { x: number; y: number; s: number; flip?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <path d="M-2 70 Q-7 35 2 0" stroke="currentColor" strokeWidth="4.5" fill="none" strokeLinecap="round" />
    {FRONDS.map((d) => (
      <path key={d} d={d} />
    ))}
    <circle cx="0" cy="4" r="2.2" />
    <circle cx="4.5" cy="4" r="2.2" />
  </g>
);

const SceneCopy = ({ flip }: { flip: boolean }) => (
  <svg className={`scene side ${flip ? 'flip' : ''}`} viewBox="0 0 400 150">
    <use href="#fly-bean-scene" />
  </svg>
);

/** The bright things in the sky: moon, a passing plane, sparkles. They sit inside the page and scroll away with it, so text never crosses them. */
export function Overhead() {
  return (
    <div className="overhead" aria-hidden="true">
      {SPARKLES.map((p, i) => (
        <svg key={i} className="sparkle" style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${i * 1.7}s` }} width={p.s} height={p.s} viewBox="0 0 10 10">
          <path d="M5 0 Q5.6 4.4 10 5 Q5.6 5.6 5 10 Q4.4 5.6 0 5 Q4.4 4.4 5 0Z" fill="#ffe9a8" />
        </svg>
      ))}
      <span className="shoot" />

      <svg className="moon" width="46" height="46" viewBox="0 0 44 44">
        <path d="M30 6 A17 17 0 1 0 38 33 A14 14 0 1 1 30 6Z" fill="#ffe9a8" />
        <circle cx="17" cy="27" r="2" fill="#f4d98a" />
        <circle cx="23" cy="34" r="1.3" fill="#f4d98a" />
        <circle cx="13" cy="19" r="1.1" fill="#f4d98a" />
      </svg>

      <div className="lane">
        <svg className="plane" width="38" height="14" viewBox="0 0 38 14">
          <path d="M-40 7.5 H10" stroke="url(#trail)" strokeWidth="1.2" />
          <defs>
            <linearGradient id="trail" x1="0" x2="1">
              <stop offset="0" stopColor="#cfd8ff" stopOpacity="0" />
              <stop offset="1" stopColor="#cfd8ff" stopOpacity=".35" />
            </linearGradient>
          </defs>
          <path d="M10 7 Q10 5.5 12 5.5 L28 5.5 Q33 6 35 7.2 Q33 8.4 28 8.6 L12 8.6 Q10 8.6 10 7Z" fill="#cfd8ff" opacity=".85" />
          <path d="M18 6.5 L22 1.5 L24.5 1.5 L22.5 6.5Z M18 7.6 L22 12.6 L24.5 12.6 L22.5 7.6Z M11 5.6 L9 2 L11.6 2 L14 5.6Z" fill="#cfd8ff" opacity=".85" />
          <circle className="blink red" cx="10.5" cy="2.6" r="1.3" />
          <circle className="blink white" cx="23.5" cy="1.6" r="1.1" />
        </svg>
      </div>
    </div>
  );
}

/** Florida night behind everything: stars, the city skyline and palms. Decoration only. */
export function Sky() {
  return (
    <div className="sky" aria-hidden="true">
      {STARS.map((s, i) => (
        <span
          key={i}
          className={`star ${s.still ? 'still' : ''}`}
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s` }}
        />
      ))}
      <svg className="wisps" viewBox="0 0 400 80" preserveAspectRatio="none">
        <path d="M30 40 Q60 26 96 36 Q120 24 150 36 Q176 32 186 42 Q120 48 30 40Z" fill="#cfd8ff" opacity=".07" />
        <path d="M230 62 Q258 50 290 58 Q318 46 350 58 Q372 56 380 64 Q300 70 230 62Z" fill="#cfd8ff" opacity=".06" />
      </svg>
      <div className="scenes">
        {[0, 1].map((i) => (
          <SceneCopy key={i} flip={i === 1} />
        ))}
        <svg className="scene" viewBox="0 0 400 150">
        <g id="fly-bean-scene">
        <g fill="#211c54">
          {FAR.map(([x, w, h]) => (
            <rect key={x} x={x} y={128 - h} width={w} height={h} rx="1" />
          ))}
          <rect x="231.5" y="34" width="1.4" height="12" />
          <rect x="165.5" y="50" width="1" height="9" />
        </g>
        <circle className="blink red" cx="232.2" cy="34" r="1.4" />
        <g fill="#ffd27a">
          {WINDOWS.map((w, i) => (
            <rect
              key={i}
              className={w.blink ? 'win' : undefined}
              style={w.blink ? { animationDelay: `${w.delay}s` } : undefined}
              x={w.x}
              y={w.y}
              width="1.8"
              height="2.4"
              opacity=".75"
            />
          ))}
        </g>
        <g fill="#16133e">
          {NEAR.map(([x, w, h]) => (
            <rect key={x} x={x} y={128 - h} width={w} height={h} />
          ))}
        </g>
        <rect x="0" y="128" width="400" height="22" fill="#0f1236" />
        <g stroke="#ffd27a" strokeWidth="1" strokeLinecap="round" opacity=".22">
          <path d="M140 133 h8 M222 136 h14 M166 140 h6 M258 134 h9 M196 145 h10 M232 142 h6" />
        </g>
        <g fill="#0b0e2c" color="#0b0e2c">
          <path d="M0 150 V130 Q26 122 64 129 Q82 134 94 150Z" />
          <path d="M400 150 V128 Q372 121 338 128 Q318 134 306 150Z" />
          <Palm x={26} y={70} s={1} />
          <Palm x={62} y={94} s={0.72} />
          <Palm x={372} y={66} s={1.05} flip />
        </g>
        </g>
        </svg>
        {[2, 3].map((i) => (
          <SceneCopy key={i} flip={i === 2} />
        ))}
      </div>
    </div>
  );
}

export type IconName = 'postcard' | 'plane' | 'scale' | 'star' | 'heart' | 'gear' | 'swap' | 'search' | 'close' | 'down' | 'back';
const ICONS: Record<IconName, ReactNode> = {
  postcard: (
    <>
      <path d="M4.5 5 H19.5 A1.5 1.5 0 0 1 21 6.5 V17.5 A1.5 1.5 0 0 1 19.5 19 H4.5 A1.5 1.5 0 0 1 3 17.5 V6.5 A1.5 1.5 0 0 1 4.5 5 Z" />
      <path d="M14.5 8 H18 V12 H14.5 Z M6 9 H11 M6 12.5 H11 M6 16 H18" />
    </>
  ),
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
  down: <path d="M6 9.5 L12 15.5 L18 9.5" />,
  back: <path d="M14.5 5.5 L8 12 L14.5 18.5" />,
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
  AF: 'Africa',
  NA: 'US & Canada',
  PAC: 'Hawaii',
  CAR: 'Mexico, Caribbean & Central America',
  SA: 'South America',
  EU: 'Europe',
  ME: 'Middle East',
  ASIA: 'Asia',
  OCE: 'Australia & Pacific',
};

/** Short enough for a filter chip. */
export const ZONE_SHORT: Record<Zone, string> = {
  AF: 'Africa',
  NA: 'US & Canada',
  PAC: 'Hawaii',
  CAR: 'Mexico & Caribbean',
  SA: 'South America',
  EU: 'Europe',
  ME: 'Middle East',
  ASIA: 'Asia',
  OCE: 'Australia & Pacific',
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
