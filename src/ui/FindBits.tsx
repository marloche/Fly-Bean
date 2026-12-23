// Pieces shared by the Finds list and the details page.
import { useState, type ReactNode } from 'react';
import { reason, type Destination, type Rated, type Tier } from '../logic/finds';
import type { PointsVerdict } from '../logic/types';
import { fmtMinutes, fmtRange } from '../logic/dates';
import { fmtCpp, fmtPts, fmtUsd } from '../logic/money';
import { Bean, type Mood } from './bits';
import { PlaceArt } from './PlaceArt';

const TIER_NAMES: Record<Tier, string> = { unreal: 'Unreal', great: 'Great', good: 'Good' };
const TIER_MOODS: Record<Tier, Mood> = { unreal: 'wow', great: 'happy', good: 'happy' };

export const stopsText = (n: number) => (n === 0 ? 'nonstop' : n === 1 ? '1 stop' : `${n} stops`);

/** The photo on top of drawn art. The art shows when there is no photo, when it fails, and while a slow one loads. */
function PhotoOrArt({ place, eager }: { place: Destination; eager: boolean }) {
  const [failed, setFailed] = useState(false);
  const photo = failed ? null : place.photo;
  return (
    <>
      <div className={`art ${photo ? 'waiting' : ''}`}>
        <PlaceArt region={place.region} />
      </div>
      {photo && <img src={photo} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />}
    </>
  );
}
export const Photo = ({ place, eager = false }: { place: Destination; eager?: boolean }) => (
  <div className="photo">
    <PhotoOrArt key={place.photo} place={place} eager={eager} />
  </div>
);

/** Outline of a postage stamp: a rectangle with a row of bites out of each edge. */
function perforated(w: number, h: number, across: number, down: number, r: number): string {
  const [sx, sy] = [w / across, h / down];
  const each = (n: number, cut: (middle: number) => string) => Array.from({ length: n }, (_, i) => cut(i + 0.5)).join('');
  return (
    `M0 0${each(across, (m) => `H${m * sx - r}a${r} ${r} 0 0 0 ${2 * r} 0`)}H${w}` +
    `${each(down, (m) => `V${m * sy - r}a${r} ${r} 0 0 0 0 ${2 * r}`)}V${h}` +
    `${each(across, (m) => `H${w - m * sx + r}a${r} ${r} 0 0 0 ${-2 * r} 0`)}H0` +
    `${each(down, (m) => `V${h - m * sy + r}a${r} ${r} 0 0 0 0 ${-2 * r}`)}Z`
  );
}
const BIG = perforated(68, 84, 7, 9, 2.6);
const SMALL = perforated(62, 28, 8, 4, 1.9);

/** The tier as a postage stamp with Bean on it. */
export function TierStamp({ tier }: { tier: Tier }) {
  return (
    <span className={`stamp ${tier}`}>
      <svg viewBox="0 0 68 84" aria-hidden="true">
        <path className="stamp-paper" d={BIG} />
        <rect x="7" y="7" width="54" height="50" rx="2" fill="#262a66" />
        <g fill="#ffe9a8">
          <circle cx="14" cy="16" r="1.2" /><circle cx="53" cy="13" r="1.4" /><circle cx="55" cy="33" r="1" /><circle cx="13" cy="37" r="1" />
        </g>
        <path d="M7 50 Q22 43 36 49 T61 46 V55 a2 2 0 0 1 -2 2 H9 a2 2 0 0 1 -2 -2Z" fill="#4a2f78" />
        <g transform="translate(13 9)">
          <Bean size={42} mood={TIER_MOODS[tier]} />
        </g>
        <text x="34" y="74.5" textAnchor="middle">
          {TIER_NAMES[tier]}
        </text>
      </svg>
      <span className="sr">{TIER_NAMES[tier]} find.</span>
    </span>
  );
}

/** The tier as a small perforated label, for rows. */
export const TierTag = ({ tier }: { tier: Tier }) => (
  <span className={`tier ${tier}`}>
    <svg viewBox="0 0 62 28" aria-hidden="true">
      <path className="stamp-paper" d={SMALL} />
      <text x="31" y="19.5" textAnchor="middle">
        {TIER_NAMES[tier]}
      </text>
    </svg>
    <span className="sr">{TIER_NAMES[tier]} find.</span>
  </span>
);

const Postmark = () => (
  <svg className="postmark" viewBox="0 0 110 44" aria-hidden="true">
    {[6, 17, 28, 39].map((y) => (
      <path key={y} d={`M2 ${y} q9 -7 18 0 t18 0 t18 0 t18 0 t18 0 t18 0`} />
    ))}
  </svg>
);

export function Why({ f }: { f: Rated }) {
  const { lead, rest } = reason(f);
  return (
    <p className="why">
      <b>{lead}</b>, {rest.replace(/(\d+) (days|stops)/g, '$1\u00a0$2')}
    </p>
  );
}

/** The big photo postcard: city, price and why it's here, written on the paper. */
export const Postcard = ({ f, place, title }: { f: Rated; place: Destination; title: ReactNode }) => (
  <div className="postcard">
    <Photo place={place} eager />
    {f.tier && (
      <>
        <Postmark />
        <TierStamp tier={f.tier} />
      </>
    )}
    <div className="caption">
      {title}
      <p className="cost">{fmtUsd(f.priceCents)}</p>
    </div>
    <Why f={f} />
  </div>
);

export function Facts({ f }: { f: Rated }) {
  const o = f.option;
  return (
    <p className="facts">
      <span>
        <b>{fmtRange(o.out, o.back)}</b>, {o.from} to {o.to}
      </span>
      <span>
        {f.airline}, {stopsText(f.stops)} way&nbsp;out
        {f.minutes !== null && (
          <>
            , <i className="keep">{fmtMinutes(f.minutes)}</i>
          </>
        )}
      </span>
    </p>
  );
}

const POINTS_MOOD: Record<PointsVerdict['kind'], Mood> = { works: 'wow', unknown: 'think', cash: 'sleepy' };

export function PointsLine({ v }: { v: PointsVerdict | null }) {
  if (!v) return null;
  return (
    <p className={`points ${v.kind}`}>
      <Bean size={22} mood={POINTS_MOOD[v.kind]} />
      <span>
        {v.kind === 'works' && (
          <>
            <b>Points work:</b> about {fmtPts(v.chasePoints)} via {v.partner} ({fmtCpp(v.cpp)})
          </>
        )}
        {v.kind === 'unknown' && `Can transfer to ${v.partner}, miles price unknown`}
        {v.kind === 'cash' && 'Pay cash, keep your points'}
      </span>
    </p>
  );
}
