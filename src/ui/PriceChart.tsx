import { useEffect, useRef, useState } from 'react';
import type { Rated } from '../logic/finds';
import { fmtDate } from '../logic/dates';
import { fmtUsd } from '../logic/money';
import { Icon } from './bits';

const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
const typicalText = (t: [number, number]) => `${fmtUsd(t[0])}–${fmtUsd(t[1])}`;

/** Maps days and prices onto a box. The scale always covers the history, today's price and the typical range. */
function scale(f: Rated, left: number, right: number, top: number, bottom: number, lo: number, hi: number) {
  const first = at(f.history[0][0]);
  const last = at(f.history[f.history.length - 1][0]);
  return {
    x: (day: string) => (last === first ? right : left + ((at(day) - first) / (last - first)) * (right - left)),
    y: (cents: number) => (hi === lo ? (top + bottom) / 2 : bottom - ((cents - lo) / (hi - lo)) * (bottom - top)),
  };
}
const reach = (f: Rated) => [...f.history.map(([, c]) => c), f.priceCents, ...(f.typical ?? [])];
const path = (f: Rated, s: ReturnType<typeof scale>) => f.history.map(([d, c], i) => `${i ? 'L' : 'M'}${s.x(d).toFixed(1)} ${s.y(c).toFixed(1)}`).join('');

const summary = (f: Rated) =>
  `Price over ${f.days} days: from ${fmtUsd(f.history[0][1])} to ${fmtUsd(f.priceCents)} now.` + (f.typical ? ` Typical is ${typicalText(f.typical)}.` : '');

/** Small line for a card. The shaded band is the typical range, the dot is the price now. */
export function Spark({ f, width, height }: { f: Rated; width: number; height: number }) {
  if (f.history.length < 2) return null;
  const all = reach(f);
  const s = scale(f, 2, width - 7, 7, height - 7, Math.min(...all), Math.max(...all));
  return (
    <svg className="spark" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={summary(f)}>
      {f.typical && <rect className="band" x="0" y={s.y(f.typical[1])} width={width} height={Math.max(2, s.y(f.typical[0]) - s.y(f.typical[1]))} rx="3" />}
      <path className="line" d={path(f, s)} />
      <circle className="now" cx={width - 7} cy={s.y(f.priceCents)} r="4" />
    </svg>
  );
}

/** A few round-number gridlines, in cents, with room for a label under the lowest price. */
function ticks(lo: number, hi: number): number[] {
  const span = Math.max(hi - lo, 1_000);
  const step = [1_000, 2_000, 2_500, 5_000, 10_000, 20_000, 25_000, 50_000, 100_000].find((s) => span / s <= 4) ?? 200_000;
  const out: number[] = [];
  for (let v = Math.floor(Math.max(0, lo - span * 0.15) / step) * step; v < hi + step; v += step) out.push(v);
  return out;
}

const H = 212;
const BOX = { left: 48, right: 14, top: 12, bottom: 28 };

/** Full history with a day picker: drag, hover or arrow keys. Every number is also in the table below it. */
export function HistoryChart({ f }: { f: Rated }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(354);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    const seen = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    seen.observe(wrap.current!);
    return () => seen.disconnect();
  }, []);

  const h = f.history;
  const end = h.length - 1;
  const all = reach(f);
  const grid = ticks(Math.min(...all), Math.max(...all));
  const s = scale(f, BOX.left, w - BOX.right, BOX.top, H - BOX.bottom, grid[0], grid[grid.length - 1]);
  const i = picked ?? end;
  const [day, cents] = picked === null || picked === end ? [h[end][0], f.priceCents] : h[i];
  const lowAt = h.map(([, c]) => c).lastIndexOf(f.lowCents ?? -1);
  const showLow = f.lowCents !== null && f.priceCents > f.lowCents;
  // The label sits at the bottom of the band, or at the top when the early prices run through that spot.
  const lineIsLow = f.typical !== null && h.slice(0, Math.ceil(h.length * 0.45)).some(([, c]) => Math.abs(s.y(c) - s.y(f.typical![0]) + 12) < 14);

  const nearest = (clientX: number) => {
    const px = clientX - wrap.current!.getBoundingClientRect().left;
    let best = 0;
    h.forEach(([d], k) => {
      if (Math.abs(s.x(d) - px) < Math.abs(s.x(h[best][0]) - px)) best = k;
    });
    setPicked(best);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const to = { ArrowLeft: i - 1, ArrowRight: i + 1, PageDown: i - 7, PageUp: i + 7, Home: 0, End: end }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setPicked(Math.max(0, Math.min(end, to)));
  };

  return (
    <div className="history">
      <p className="readout">
        <b>{fmtUsd(cents)}</b> on {fmtDate(day)}
      </p>
      <div
        ref={wrap}
        className="chart"
        role="slider"
        tabIndex={0}
        aria-label={`${summary(f)} Pick a day`}
        aria-valuemin={0}
        aria-valuemax={end}
        aria-valuenow={i}
        aria-valuetext={`${fmtDate(day)}: ${fmtUsd(cents)}`}
        onKeyDown={onKey}
        onPointerDown={(e) => nearest(e.clientX)}
        onPointerMove={(e) => nearest(e.clientX)}
        onPointerLeave={() => setPicked(null)}
        onBlur={() => setPicked(null)}
      >
        <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden="true">
          {f.typical && <rect className="band" x={BOX.left} y={s.y(f.typical[1])} width={w - BOX.left - BOX.right} height={s.y(f.typical[0]) - s.y(f.typical[1])} />}
          {grid.map((v) => (
            <g key={v}>
              <line className="grid" x1={BOX.left} x2={w - BOX.right} y1={s.y(v)} y2={s.y(v)} />
              <text className="tick" x={BOX.left - 8} y={s.y(v) + 4} textAnchor="end">
                {fmtUsd(v)}
              </text>
            </g>
          ))}
          {[0, Math.floor(end / 2), end].map((k, n) => (
            <text key={k} className="tick" x={s.x(h[k][0])} y={H - 6} textAnchor={n === 0 ? 'start' : n === 1 ? 'middle' : 'end'}>
              {fmtDate(h[k][0])}
            </text>
          ))}
          <path className="line" d={path(f, s)} />
          {f.typical && (
            <text className="mark" x={BOX.left + 8} y={lineIsLow ? s.y(f.typical[1]) + 17 : s.y(f.typical[0]) - 7}>
              Typical {typicalText(f.typical)}
            </text>
          )}
          {showLow && (
            <>
              <circle className="low" cx={s.x(h[lowAt][0])} cy={s.y(f.lowCents!)} r="4" />
              <text className="mark" x={Math.max(BOX.left + 32, Math.min(w - BOX.right - 24, s.x(h[lowAt][0])))} y={s.y(f.lowCents!) + 19} textAnchor="middle">
                {fmtUsd(f.lowCents!)} low
              </text>
            </>
          )}
          {picked !== null && picked !== end && (
            <>
              <line className="cross" x1={s.x(day)} x2={s.x(day)} y1={BOX.top} y2={H - BOX.bottom} />
              <circle className="at" cx={s.x(day)} cy={s.y(cents)} r="4.5" />
            </>
          )}
          <circle className="now" cx={s.x(h[end][0])} cy={s.y(f.priceCents)} r="5" />
        </svg>
      </div>
      <details className="numbers">
        <summary>
          See every price <Icon name="down" size={16} />
        </summary>
        <div className="numbers-scroll" tabIndex={0} role="group" aria-label="Every price in the history">
          <table>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Lowest price</th>
              </tr>
            </thead>
            <tbody>
              {[...h].reverse().map(([d, c]) => (
                <tr key={d}>
                  <td>{fmtDate(d)}</td>
                  <td>{fmtUsd(c)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
