// Lightweight SVG charts for the admin dashboard (single series, one hue).

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { num, pct } from './format';

/** Series colour, validated for contrast and lightness on the dark card surface. */
export const SERIES = '#9b72f0';

function niceMax(v: number): number {
  if (v <= 4) return 4;
  const mag = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * mag >= v) return m * mag;
  return 10 * mag;
}

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Path for a bar with 4px rounded top corners, square at the baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export interface Column {
  key: string;
  label: string;
  title: string;
  value: number;
}

export function ColumnChart({
  data,
  metric,
  height = 230,
  showTable,
}: {
  data: Column[];
  metric: string;
  height?: number;
  showTable: boolean;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = useMemo(() => niceMax(Math.max(0, ...data.map((d) => d.value))), [data]);
  const total = data.reduce((n, d) => n + d.value, 0);

  if (showTable) {
    return (
      <div className="max-h-[260px] overflow-auto rounded-xl ring-1 ring-white/[0.06]">
        <table className="w-full text-left text-[13px]">
          <thead className="sticky top-0 bg-ink-850 text-[11px] uppercase tracking-wider text-ink-400">
            <tr>
              <th className="px-3 py-2 font-medium">Period</th>
              <th className="px-3 py-2 text-right font-medium">{metric}</th>
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((d) => (
              <tr key={d.key} className="border-t border-white/[0.04]">
                <td className="px-3 py-1.5 text-ink-200">{d.title}</td>
                <td className="px-3 py-1.5 text-right font-mono tabular-nums text-ink-100">{num(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const padL = 40;
  const padR = 8;
  const padT = 10;
  const padB = 26;
  const innerW = Math.max(0, width - padL - padR);
  const innerH = height - padT - padB;
  const band = data.length ? innerW / data.length : 0;
  const barW = Math.max(2, Math.min(28, band * 0.62));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(innerW / 56))));
  const y = (v: number) => padT + innerH - (v / max) * innerH;
  const h = hover != null ? data[hover] : null;

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${metric} per period, ${num(total)} in total`}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={y(t)} y2={y(t)} stroke="rgb(255 255 255 / 0.06)" />
              <text x={padL - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-400 font-mono text-[10px]">
                {num(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = padL + band * i + band / 2;
            const bh = (d.value / max) * innerH;
            const active = hover == null || hover === i;
            return (
              <g key={d.key}>
                {bh > 0 && (
                  <path
                    d={barPath(cx - barW / 2, padT + innerH - bh, barW, bh)}
                    fill={SERIES}
                    opacity={active ? 1 : 0.4}
                  />
                )}
                {i % labelEvery === 0 && (
                  <text x={cx} y={height - 8} textAnchor="middle" className="fill-ink-400 text-[10px]">
                    {d.label}
                  </text>
                )}
                {/* Hit target: the whole column, wider than the bar. */}
                <rect
                  x={padL + band * i}
                  y={padT}
                  width={band}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => setHover(i)}
                  onTouchStart={() => setHover(i)}
                />
              </g>
            );
          })}
          <line x1={padL} x2={width - padR} y1={padT + innerH} y2={padT + innerH} stroke="rgb(255 255 255 / 0.14)" />
        </svg>
      )}
      {h && hover != null && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-ink-800/95 px-3 py-2 text-[12px] shadow-xl ring-1 ring-white/10"
          style={{
            left: Math.min(Math.max(padL + band * hover + band / 2, 70), width - 70),
            top: Math.max(0, y(h.value) - 66),
          }}
        >
          <div className="whitespace-nowrap text-ink-300">{h.title}</div>
          <div className="mt-0.5 flex items-center gap-2 whitespace-nowrap">
            <span className="h-2 w-2 rounded-sm" style={{ background: SERIES }} />
            <span className="font-mono font-semibold tabular-nums text-white">{num(h.value)}</span>
            <span className="text-ink-300">{metric.toLowerCase()}</span>
          </div>
        </div>
      )}
      {total === 0 && width > 0 && (
        <div className="absolute inset-0 grid place-items-center text-[13px] text-ink-400">
          No {metric.toLowerCase()} in this period yet
        </div>
      )}
    </div>
  );
}

export interface BarRow {
  key: string;
  label: ReactNode;
  value: number;
  sub?: ReactNode;
}

/** Ranked horizontal bars: label and exact value as text, the bar shows share of the top row. */
export function BarList({
  rows,
  total,
  empty = 'No data yet',
  limit = 8,
}: {
  rows: BarRow[];
  total: number;
  empty?: string;
  limit?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!rows.length) return <p className="py-6 text-center text-[13px] text-ink-400">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  const shown = expanded ? rows : rows.slice(0, limit);
  return (
    <div>
      <ul className="space-y-2.5">
        {shown.map((r) => (
          <li key={r.key} className="group" title={`${num(r.value)} · ${pct(r.value, total)} of total`}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="min-w-0 truncate text-ink-100">{r.label}</span>
              <span className="shrink-0 font-mono tabular-nums text-ink-100">
                {num(r.value)}
                <span className="ml-2 text-[11px] text-ink-400">{pct(r.value, total)}</span>
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
              <div
                className="h-full rounded-full transition-[width] duration-500 group-hover:brightness-125"
                style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%`, background: SERIES }}
              />
            </div>
            {r.sub && <div className="mt-1 text-[11px] text-ink-400">{r.sub}</div>}
          </li>
        ))}
      </ul>
      {rows.length > limit && (
        <button
          onClick={() => setExpanded((e) => !e)}
          className="mt-3 text-[12px] font-medium text-violet-300 transition hover:text-violet-200"
        >
          {expanded ? 'Show less' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  );
}
