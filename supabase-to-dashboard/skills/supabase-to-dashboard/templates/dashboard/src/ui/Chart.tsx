// Line and bar chart in plain SVG. Measures its own width, so text never stretches.
// Pointer (mouse or touch) shows the nearest point.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ValueFormat } from '../config/types';
import type { SeriesPoint } from '../lib/data';
import { formatDate, formatFull, formatShort } from '../lib/format';
import type { Bucket } from '../lib/range';

interface Props {
  points: SeriesPoint[];
  bucket: Bucket;
  kind?: 'line' | 'bar';
  format?: ValueFormat;
  currency?: string;
  height?: number;
  label: string;
}

const PAD = { top: 12, right: 8, bottom: 26, left: 48 };

/** Round axis steps: 1, 2, 2.5 or 5 times a power of ten. */
export function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(v);
  if (ticks[ticks.length - 1]! < max) ticks.push(ticks[ticks.length - 1]! + step);
  return ticks;
}

export function Chart({ points, bucket, kind = 'line', format = 'number', currency, height = 220, label }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(240, Math.round(entry.contentRect.width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => {
    const max = Math.max(0, ...points.map((p) => p.value));
    const ticks = niceTicks(max);
    const top = ticks[ticks.length - 1] || 1;
    const innerW = width - PAD.left - PAD.right;
    const innerH = height - PAD.top - PAD.bottom;
    const n = points.length;
    const slot = n > 0 ? innerW / n : innerW;
    const x = (i: number) => (kind === 'bar' ? PAD.left + slot * i + slot / 2 : PAD.left + (n <= 1 ? innerW / 2 : (innerW * i) / (n - 1)));
    const y = (v: number) => PAD.top + innerH - (v / top) * innerH;
    // Show at most about one date label per 80px.
    const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(innerW / 80))));
    return { ticks, x, y, slot, innerH, every, n };
  }, [points, width, height, kind]);

  const linePath = points.map((p, i) => `${i ? 'L' : 'M'}${geo.x(i).toFixed(1)},${geo.y(p.value).toFixed(1)}`).join('');
  const areaPath = points.length
    ? `${linePath}L${geo.x(points.length - 1).toFixed(1)},${geo.y(0)}L${geo.x(0).toFixed(1)},${geo.y(0)}Z`
    : '';

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!points.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    let best = 0;
    let dist = Infinity;
    for (let i = 0; i < points.length; i++) {
      const d = Math.abs(geo.x(i) - px);
      if (d < dist) {
        dist = d;
        best = i;
      }
    }
    setHover(best);
  }

  const hp = hover != null ? points[hover] : undefined;
  const total = points.reduce((s, p) => s + p.value, 0);
  const summary = `${label}: ${points.length} points, total ${formatFull(total, format, currency)}.`;

  return (
    <div className="chart" ref={wrap}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        height={height}
        role="img"
        aria-label={summary}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        style={{ touchAction: 'pan-y' }}
      >
        {geo.ticks.map((t) => (
          <g key={t}>
            <line className="gridline" x1={PAD.left} x2={width - PAD.right} y1={geo.y(t)} y2={geo.y(t)} />
            <text className="axis num" x={PAD.left - 8} y={geo.y(t) + 4} textAnchor="end">
              {formatShort(t, format === 'percent' ? 'percent' : format === 'bytes' ? 'bytes' : 'number')}
            </text>
          </g>
        ))}

        {points.map((p, i) =>
          i % geo.every === 0 ? (
            <text key={p.bucket.toISOString()} className="axis" x={geo.x(i)} y={height - 6} textAnchor="middle">
              {formatDate(p.bucket, bucket)}
            </text>
          ) : null,
        )}

        {kind === 'bar'
          ? points.map((p, i) => {
              const w = Math.max(2, Math.min(28, geo.slot * 0.68));
              const y = geo.y(p.value);
              return (
                <rect
                  key={p.bucket.toISOString()}
                  className={`bar${hover != null && hover !== i ? ' dim' : ''}`}
                  x={geo.x(i) - w / 2}
                  y={y}
                  width={w}
                  height={Math.max(0, geo.y(0) - y)}
                  rx={Math.min(4, w / 3)}
                />
              );
            })
          : points.length > 0 && (
              <>
                <path className="area" d={areaPath} />
                <path className="line" d={linePath} />
                {points.length === 1 && <circle className="dot" cx={geo.x(0)} cy={geo.y(points[0]!.value)} r={4} />}
              </>
            )}

        {hp && hover != null && (
          <g>
            <line className="cursor" x1={geo.x(hover)} x2={geo.x(hover)} y1={PAD.top} y2={geo.y(0)} />
            {kind === 'line' && <circle className="dot" cx={geo.x(hover)} cy={geo.y(hp.value)} r={4} />}
          </g>
        )}
      </svg>

      {hp && hover != null && (
        <div className="tooltip" style={{ left: `${Math.min(Math.max((geo.x(hover) / width) * 100, 12), 88)}%` }}>
          <strong className="num">{formatFull(hp.value, format, currency)}</strong>
          {bucket === 'week' ? 'Week of ' : ''}
          {formatDate(hp.bucket, bucket)}
        </div>
      )}
    </div>
  );
}
