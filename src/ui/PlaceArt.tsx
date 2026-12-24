import { useId } from 'react';
import type { Zone } from '../logic/types';
import { Bean, Palm } from './bits';

type Scene = 'beach' | 'city' | 'town' | 'peaks';
const SCENES: Record<Zone, Scene> = { CAR: 'beach', PAC: 'beach', OCE: 'beach', NA: 'city', ASIA: 'city', ME: 'city', EU: 'town', AF: 'town', SA: 'peaks' };

const SKIES: Record<Scene, [string, string, string, string]> = {
  beach: ['#2c2a72', '#8b4f9f', '#ff9cb8', '#ffd27a'],
  city: ['#171a4a', '#3b2f7c', '#8b4f9f', '#ff9cb8'],
  town: ['#34368a', '#8a5aa8', '#ff9cb8', '#ffd9a0'],
  peaks: ['#1a1d52', '#4a4aa0', '#b77fc0', '#ffc9a8'],
};

const TOWERS = [[84, 58], [104, 86], [120, 44], [138, 104], [158, 66], [176, 92], [196, 52], [214, 112], [234, 74], [252, 50], [270, 88]];
const HOUSES = [
  [76, 34, '#f6dfb8', '#c4566a'], [106, 26, '#f3c9a5', '#a8475f'], [132, 40, '#fbe9c8', '#b84f66'], [190, 30, '#f3c9a5', '#c4566a'],
  [220, 42, '#f6dfb8', '#a8475f'], [250, 28, '#fbe9c8', '#b84f66'],
] as const;

/** Drawn when a place has no photo: a little scene for its part of the world, with Bean passing through. */
export function PlaceArt({ region }: { region: Zone | null }) {
  const id = useId();
  const scene = region ? SCENES[region] : 'peaks';
  return (
    <svg viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          {SKIES[scene].map((c, i) => (
            <stop key={c} offset={[0, 0.4, 0.72, 1][i]} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <rect width="360" height="180" fill={`url(#${id})`} />
      <g fill="#fff" opacity=".8">
        <circle cx="96" cy="22" r="1.2" /><circle cx="140" cy="40" r="1" /><circle cx="252" cy="18" r="1.3" /><circle cx="270" cy="52" r="1" /><circle cx="42" cy="30" r="1.2" /><circle cx="318" cy="34" r="1.2" />
      </g>

      {scene === 'beach' && (
        <>
          <circle cx="188" cy="112" r="30" fill="#fff0c2" />
          <rect y="112" width="360" height="68" fill="#3d4a9e" />
          <path d="M152 121 H226 M164 130 H212 M176 139 H204" stroke="#ffe9a8" strokeWidth="2.4" strokeLinecap="round" opacity=".75" />
          <path d="M232 112 q12 7 24 0 z" fill="#fff3d6" />
          <path d="M243 110 V84 L256 107 Z" fill="#fff" />
          <path d="M0 164 Q90 140 196 156 T360 150 V180 H0Z" fill="#f3d9a6" />
          <g fill="#1f1d52" color="#1f1d52">
            <Palm x={102} y={74} s={1.15} />
          </g>
        </>
      )}

      {scene === 'city' && (
        <>
          <path d="M250 30 a17 17 0 1 0 8 27 a14 14 0 1 1 -8 -27Z" fill="#ffe9a8" />
          {TOWERS.map(([x, h], i) => (
            <g key={x}>
              <rect x={x} y={164 - h} width="17" height={h} rx="1.5" fill={i % 2 ? '#211c54' : '#2d2768'} />
              {Array.from({ length: Math.floor(h / 13) }, (_, k) => (
                <rect key={k} x={x + 4 + ((i + k) % 2) * 6} y={164 - h + 7 + k * 12} width="3" height="4.5" fill="#ffd27a" opacity=".85" />
              ))}
            </g>
          ))}
          <path d="M0 164 V132 H34 V146 H58 V120 H84 V164Z M287 164 V126 H308 V142 H330 V116 H360 V164Z" fill="#2d2768" />
          <rect y="164" width="360" height="16" fill="#171642" />
          <path d="M96 171 h20 M150 174 h14 M206 170 h22 M262 174 h12" stroke="#ffd27a" strokeWidth="1.6" strokeLinecap="round" opacity=".4" />
        </>
      )}

      {scene === 'town' && (
        <>
          <path d="M0 132 Q70 84 150 118 T360 96 V180 H0Z" fill="#6a4f97" />
          <path d="M0 148 Q100 118 200 138 T360 128 V180 H0Z" fill="#4d3d80" />
          {HOUSES.map(([x, h, wall, roof]) => (
            <g key={x}>
              <rect x={x} y={160 - h} width="26" height={h} fill={wall} />
              <path d={`M${x - 3} ${160 - h} L${x + 13} ${146 - h} L${x + 29} ${160 - h}Z`} fill={roof} />
              <rect x={x + 5} y={168 - h} width="5" height="7" rx="1" fill="#4a3a72" />
              <rect x={x + 16} y={168 - h} width="5" height="7" rx="1" fill="#ffb84d" />
            </g>
          ))}
          <rect x="164" y="92" width="22" height="68" fill="#fff3d6" />
          <path d="M161 92 Q175 66 189 92Z" fill="#5fa8a0" />
          <path d="M175 74 V62 M171 66 H179" stroke="#ffd27a" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="175" cy="108" r="5.5" fill="#4a3a72" />
          <rect y="160" width="360" height="20" fill="#3a3576" />
          <path d="M90 168 h26 M150 173 h16 M200 167 h30 M256 173 h18" stroke="#ffd9a0" strokeWidth="1.6" strokeLinecap="round" opacity=".45" />
        </>
      )}

      {scene === 'peaks' && (
        <>
          <path d="M20 150 L104 62 L160 120 L214 48 L300 150Z" fill="#5a5ab0" />
          <path d="M104 62 L88 79 L98 84 L106 78 L114 85 L121 80Z M214 48 L194 74 L206 80 L215 72 L224 82 L236 74Z" fill="#fff" />
          <path d="M0 158 L70 104 L132 150 L188 104 L262 156 L320 112 L360 146 V180 H0Z" fill="#3a3a88" />
          <path d="M0 164 Q120 142 240 158 T360 154 V180 H0Z" fill="#232463" />
          <g fill="#171642">
            {[84, 100, 240, 262, 278].map((x, i) => (
              <path key={x} d={`M${x} ${134 + (i % 2) * 6} l-8 15 h4 l-7 13 h22 l-7 -13 h4Z`} />
            ))}
          </g>
        </>
      )}

      {/* Bean keeps left of the postmark and stamp, and right of the small tier label. */}
      <path d="M70 62 Q98 24 138 38" stroke="#fff" strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" fill="none" opacity=".7" />
      <g transform="translate(142 14) rotate(6)">
        <Bean size={46} mood="happy" />
      </g>
    </svg>
  );
}
