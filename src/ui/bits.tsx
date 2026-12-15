import type { ReactNode } from 'react';
import type { Badge, Zone } from '../logic/types';
import { fmtCpp } from '../logic/money';

export function Bean({ size = 48 }: { size?: number }) {
  return (
    <svg className="bean" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M10 30 C2 22 4 14 12 18 C16 20 18 26 18 30Z" fill="#cfd8ff" />
      <path d="M54 30 C62 22 60 14 52 18 C48 20 46 26 46 30Z" fill="#cfd8ff" />
      <path d="M32 10 C46 10 52 22 50 34 C48 48 40 56 30 54 C18 52 14 42 16 30 C18 18 22 10 32 10Z" fill="#8fe388" />
      <circle cx="26" cy="30" r="2.6" fill="#1a1f45" />
      <circle cx="38" cy="30" r="2.6" fill="#1a1f45" />
      <path d="M29 37 Q32 40 35 37" stroke="#1a1f45" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="22" cy="35" r="2.4" fill="#ff9cb8" opacity=".7" />
      <circle cx="42" cy="35" r="2.4" fill="#ff9cb8" opacity=".7" />
    </svg>
  );
}

export function Header({ title, sub }: { title: string; sub?: ReactNode }) {
  return (
    <header className="top">
      <Bean />
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted small">{sub}</p>}
      </div>
    </header>
  );
}

const BADGE_TEXT: Record<Badge, string> = { good: 'good', ok: 'ok', poor: 'poor' };
export const BadgeChip = ({ badge, cpp }: { badge: Badge; cpp: number }) => (
  <span className={`badge ${badge}`}>
    <span className="num">{fmtCpp(cpp)}</span> {BADGE_TEXT[badge]}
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
