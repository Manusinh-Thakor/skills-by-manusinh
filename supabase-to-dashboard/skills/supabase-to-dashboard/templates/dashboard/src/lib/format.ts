import type { ValueFormat } from '../config/types';

const nf = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const compactNf = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });

/** Full value, for tooltips and tables. */
export function formatFull(value: number | null | undefined, format: ValueFormat = 'number', currency?: string): string {
  if (value == null || !Number.isFinite(value)) return '—';
  switch (format) {
    case 'money':
      return money(value, currency, false);
    case 'percent':
      return `${round1(value)}%`;
    case 'bytes':
      return bytes(value);
    default:
      return nf.format(value);
  }
}

/** Short value for KPI cards and chart axes: 1.2M instead of 1,234,567 above 100,000. */
export function formatShort(value: number | null | undefined, format: ValueFormat = 'number', currency?: string): string {
  if (value == null || !Number.isFinite(value)) return '—';
  switch (format) {
    case 'money':
      return money(value, currency, Math.abs(value) >= 100_000);
    case 'percent':
      return `${round1(value)}%`;
    case 'bytes':
      return bytes(value);
    default:
      return Math.abs(value) >= 100_000 ? compactNf.format(value) : nf.format(value);
  }
}

function money(value: number, currency: string | undefined, compact: boolean): string {
  if (!currency) return compact ? compactNf.format(value) : nf.format(value);
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      notation: compact ? 'compact' : 'standard',
      maximumFractionDigits: compact ? 1 : 0,
    }).format(value);
  } catch {
    // Unknown currency code: show the number with the code after it.
    return `${compact ? compactNf.format(value) : nf.format(value)} ${currency}`;
  }
}

function round1(v: number): string {
  return (Math.round(v * 10) / 10).toString();
}

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
export function bytes(value: number): string {
  if (!Number.isFinite(value)) return '—';
  let v = Math.abs(value);
  let i = 0;
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024;
    i++;
  }
  const shown = i === 0 || v >= 100 ? Math.round(v).toString() : (Math.round(v * 10) / 10).toString();
  return `${value < 0 ? '-' : ''}${shown} ${UNITS[i]}`;
}

export type Delta =
  | { kind: 'up' | 'down'; text: string }
  | { kind: 'flat'; text: string }
  | { kind: 'new'; text: string }
  | { kind: 'none'; text: string };

/** Change against the previous range. */
export function delta(current: number | null | undefined, previous: number | null | undefined): Delta {
  if (current == null || previous == null || !Number.isFinite(current) || !Number.isFinite(previous)) {
    return { kind: 'none', text: '' };
  }
  if (previous === 0) return current === 0 ? { kind: 'flat', text: 'No change' } : { kind: 'new', text: 'New' };
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  if (Math.abs(pct) < 0.5) return { kind: 'flat', text: 'No change' };
  const shown = Math.abs(pct) >= 1000 ? `${Math.round(pct / 100) / 10}k` : Math.round(pct).toString();
  return pct > 0 ? { kind: 'up', text: `+${shown}%` } : { kind: 'down', text: `${shown}%` };
}

export function formatDate(d: Date, bucket: 'day' | 'week' | 'month'): string {
  if (bucket === 'month') return d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
