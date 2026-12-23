import type { ReactNode } from 'react';
import { Bean } from './bits';
import { PlaceArt } from './PlaceArt';

export type StateKind = 'setup' | 'loading' | 'empty' | 'offline' | 'error';

const CAPTIONS: Partial<Record<StateKind, string>> = {
  setup: 'Wish you were here',
  empty: 'Nothing worth a stamp',
  offline: 'No signal up here',
  error: 'Return to sender',
};

const Zzz = ({ x, y }: { x: number; y: number }) => (
  <g className="zzz" fill="#ffe9a8">
    <text x={x} y={y} fontSize="17">z</text>
    <text x={x + 13} y={y - 13} fontSize="23">z</text>
    <text x={x + 30} y={y - 29} fontSize="30">z</text>
  </g>
);

const ART: Record<Exclude<StateKind, 'setup'>, ReactNode> = {
  loading: (
    <>
      <path className="trail" d="M-10 118 Q70 24 150 88 T262 62" />
      <g transform="translate(258 28) rotate(-8)">
        <Bean size={56} mood="happy" />
      </g>
    </>
  ),
  empty: (
    <>
      <path transform="translate(62 20) scale(2.9)" d="M30 6 A17 17 0 1 0 38 33 A14 14 0 1 1 30 6Z" fill="#ffe9a8" />
      <g transform="translate(130 40) rotate(10)">
        <Bean size={60} mood="sleepy" />
      </g>
      <Zzz x={190} y={62} />
    </>
  ),
  offline: (
    <>
      <path className="trail still" d="M-10 60 Q50 20 104 62" />
      <path d="M112 132 a21 21 0 0 1 4 -41 a30 30 0 0 1 54 -10 a25 25 0 0 1 43 12 a20 20 0 0 1 1 39Z" fill="#cfd8ff" opacity=".92" />
      <g transform="translate(134 26)">
        <Bean size={64} mood="sleepy" />
      </g>
      <g transform="translate(262 62)" fill="none" stroke="#ffe9a8" strokeWidth="4.5" strokeLinecap="round">
        <path d="M-22 -10 a31 31 0 0 1 44 0 M-12 1 a17 17 0 0 1 24 0" />
        <circle cx="0" cy="12" r="1.6" fill="#ffe9a8" />
        <path d="M-18 16 L18 -24" stroke="#ff8fa3" />
      </g>
    </>
  ),
  error: (
    <>
      <path className="trail still" d="M-10 96 Q90 10 190 52 Q246 82 206 108 Q172 124 108 118 T-10 150" />
      <g transform="translate(212 34) scale(-1 1) translate(-60 0) rotate(-6)">
        <Bean size={60} mood="think" />
      </g>
    </>
  ),
};

/** A postcard with no flight on it, for every screen that has no finds to show. */
export function StateCard({ kind, says, children }: { kind: StateKind; says: string; children?: ReactNode }) {
  const caption = CAPTIONS[kind];
  return (
    <section className="state">
      <div className={`postcard card-${kind}`} aria-hidden="true">
        <div className="photo">
          {kind === 'setup' ? (
            <PlaceArt region="CAR" />
          ) : (
            <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice">
              <g fill="#fff" opacity=".75">
                <circle cx="34" cy="24" r="1.4" /><circle cx="86" cy="42" r="1" /><circle cx="124" cy="16" r="1.3" /><circle cx="204" cy="22" r="1" /><circle cx="290" cy="18" r="1.4" /><circle cx="52" cy="78" r="1" /><circle cx="300" cy="72" r="1.1" />
              </g>
              {ART[kind]}
            </svg>
          )}
        </div>
        {(kind === 'setup' || kind === 'empty') && <span className="stamp-spot" />}
        {caption ? (
          <p className="state-caption">{caption}</p>
        ) : (
          <>
            <span className="scribble wide" />
            <span className="scribble" />
          </>
        )}
      </div>
      <p className="state-says" role="status">
        {says}
      </p>
      {children}
    </section>
  );
}
