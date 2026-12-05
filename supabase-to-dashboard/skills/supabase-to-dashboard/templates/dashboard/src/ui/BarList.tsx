import type { ValueFormat } from '../config/types';
import type { BreakdownRow } from '../lib/data';
import { formatFull, formatShort } from '../lib/format';

export function BarList({ rows, format = 'number', currency }: { rows: BreakdownRow[]; format?: ValueFormat; currency?: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <ul className="barlist">
      {rows.map((r, i) => (
        <li key={`${r.label}-${i}`}>
          <div className="barlist-row">
            <span className="barlist-label" title={r.label}>{r.label}</span>
            <span className="num" title={formatFull(r.value, format, currency)}>
              {formatShort(r.value, format, currency)}
              {format === 'number' && total > 0 && <span className="muted"> · {Math.round((r.value / total) * 100)}%</span>}
            </span>
          </div>
          <div className="barlist-track" aria-hidden="true">
            <div className="barlist-fill" style={{ width: `${max > 0 ? (r.value / max) * 100 : 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
