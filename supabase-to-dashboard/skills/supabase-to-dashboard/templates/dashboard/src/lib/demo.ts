// Made-up data for `npm run demo`. Same numbers on every load (seeded), so screenshots are stable.
// Add ?scenario=empty | huge | error | slow to the URL to see the other states.
import type { BreakdownMetric, KpiMetric, SeriesMetric } from '../config/types';
import type { BreakdownRow, KpiResult, SeriesPoint, UserPage } from './data';
import type { DateRange } from './range';

export type Scenario = 'normal' | 'empty' | 'huge' | 'error' | 'slow';

export function scenario(): Scenario {
  if (typeof location === 'undefined') return 'normal';
  const s = new URLSearchParams(location.search).get('scenario');
  return s === 'empty' || s === 'huge' || s === 'error' || s === 'slow' ? s : 'normal';
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function wait(): Promise<void> {
  const s = scenario();
  const ms = s === 'slow' ? 2500 : 250 + Math.random() * 250;
  await new Promise((r) => setTimeout(r, ms));
  if (s === 'error') throw new Error('Could not reach Supabase. Check your connection.');
}

/** Typical size of a metric per day in the demo shop. */
const DAILY: Record<string, number> = {
  revenue: 2400, orders: 38, signups: 64, refunds: 90,
};

function base(fn: string): number {
  const k = Object.keys(DAILY).find((key) => fn.includes(key));
  return k ? DAILY[k]! : 25;
}

const DAY = 86_400_000;

/** One made-up value per metric per calendar day, so cards and charts always agree. */
function dayValue(fn: string, day: Date): number {
  const s = scenario();
  if (s === 'empty') return 0;
  const key = Object.keys(DAILY).find((k) => fn.includes(k)) ?? fn;
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const daysAgo = Math.max(0, (Date.now() - start.getTime()) / DAY);
  const growth = Math.max(0.35, 1 - daysAgo / 500);
  const weekday = start.getDay() === 0 || start.getDay() === 6 ? 0.78 : 1.06;
  const noise = 0.75 + rng(hash(key + start.toDateString()))() * 0.5;
  return Math.round(base(fn) * growth * weekday * noise * (s === 'huge' ? 48_000 : 1));
}

function sumDays(fn: string, from: Date, to: Date): number {
  let total = 0;
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  while (d < to) {
    total += dayValue(fn, d);
    d.setDate(d.getDate() + 1);
  }
  return total;
}

export async function kpi(m: KpiMetric, r: DateRange): Promise<KpiResult> {
  await wait();
  const s = scenario();
  if (s === 'empty') return m.fn.includes('avg') || m.format === 'percent' ? { current: null, previous: null } : { current: 0, previous: 0 };
  const rand = rng(hash(m.fn + r.key));
  const prevFrom = new Date(r.from.getTime() - (r.to.getTime() - r.from.getTime()));
  if (m.format === 'percent') return { current: 2 + rand() * 3, previous: 2 + rand() * 3 };
  if (m.fn.includes('avg')) {
    const cur = sumDays('revenue', r.from, r.to) / Math.max(1, sumDays('orders', r.from, r.to));
    const prev = sumDays('revenue', prevFrom, r.from) / Math.max(1, sumDays('orders', prevFrom, r.from));
    return { current: cur, previous: prev };
  }
  if (m.format === 'bytes') {
    const cur = (s === 'huge' ? 8.4e12 : 3.1e9) * (0.9 + rand() * 0.2);
    return { current: cur, previous: cur * 0.86 };
  }
  if (m.fn.includes('total_users') || m.fn.includes('storage_objects')) {
    const cur = Math.round((s === 'huge' ? 9_200_000 : 12_480) * (0.95 + rand() * 0.1));
    return { current: cur, previous: cur - sumDays('signups', r.from, r.to) };
  }
  if (m.fn.includes('active')) {
    const share = { '7d': 0.18, '30d': 0.34, '90d': 0.52, '12m': 0.71 }[r.key];
    const total = s === 'huge' ? 9_200_000 : 12_480;
    return { current: Math.round(total * share * (0.95 + rand() * 0.1)), previous: Math.round(total * share * (0.85 + rand() * 0.1)) };
  }
  if (m.fn.includes('unconfirmed') || m.fn.includes('repeat')) {
    const share = m.fn.includes('unconfirmed') ? 0.06 : 0.31;
    return {
      current: Math.round(sumDays('signups', r.from, r.to) * share),
      previous: Math.round(sumDays('signups', prevFrom, r.from) * share * (0.9 + rand() * 0.2)),
    };
  }
  return { current: sumDays(m.fn, r.from, r.to), previous: sumDays(m.fn, prevFrom, r.from) };
}

export async function series(m: SeriesMetric, r: DateRange): Promise<SeriesPoint[]> {
  await wait();
  const points: SeriesPoint[] = [];
  const d = new Date(r.from);
  if (r.bucket === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  let i = 0;
  while (d < r.to && i < 1200) {
    const next = new Date(d);
    if (r.bucket === 'day') next.setDate(next.getDate() + 1);
    else if (r.bucket === 'week') next.setDate(next.getDate() + 7);
    else next.setMonth(next.getMonth() + 1);
    const from = d < r.from ? r.from : d;
    const to = next > r.to ? r.to : next;
    points.push({ bucket: new Date(d), value: sumDays(m.fn, from, to) });
    d.setTime(next.getTime());
    i++;
  }
  return points;
}

const LABELS: Record<string, string[]> = {
  dash_breakdown_auth_providers: ['email', 'google', 'github', 'apple'],
  dash_breakdown_order_status: ['paid', 'shipped', 'pending', 'refunded', 'cancelled'],
  dash_breakdown_top_products: ['Canvas tote bag', 'Ceramic pour-over set', 'Linen apron', 'Walnut desk tray', 'Enamel mug, large size with a long product name that wraps', 'Beeswax candle'],
  dash_breakdown_buckets: ['product-images', 'invoices', 'avatars'],
};

export async function breakdown(m: BreakdownMetric, r: DateRange): Promise<BreakdownRow[]> {
  await wait();
  if (scenario() === 'empty') return [];
  const rand = rng(hash(m.fn + r.key));
  const labels = LABELS[m.fn] ?? ['A', 'B', 'C', 'D'];
  const scale = scenario() === 'huge' ? 48_000 : 1;
  const weights: number[] = [];
  let w = 1;
  for (let i = 0; i < labels.length; i++) {
    weights.push(w);
    w *= 0.35 + rand() * 0.35;
  }
  const sum = weights.reduce((a, b) => a + b, 0);
  // Order status adds up to the orders in the range, so the page agrees with itself.
  const total = m.fn.includes('order_status')
    ? sumDays('orders', r.from, r.to)
    : m.fn.includes('top_products')
      ? Math.round(sumDays('orders', r.from, r.to) * 1.6)
      : (m.format === 'bytes' ? 3.1e9 : 1900) * scale;
  return labels.map((label, i) => ({ label, value: Math.round((total * weights[i]!) / sum) }));
}

const DOMAINS = ['example.com', 'example.org', 'example.net', 'mail.example', 'shop.example'];

export async function users(page: number, pageSize: number, search: string): Promise<UserPage> {
  await wait();
  const s = scenario();
  if (s === 'empty') return { rows: [], total: 0 };
  const total = s === 'huge' ? 9_200_000 : 12_480;
  const rand = rng(7);
  const all = Array.from({ length: Math.min(total, 300) }, (_, i) => {
    const letter = String.fromCharCode(97 + Math.floor(rand() * 26));
    const created = new Date(Date.now() - i * 3.3 * 3_600_000 - rand() * 3_600_000);
    return {
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      email: `${letter}***@${DOMAINS[Math.floor(rand() * DOMAINS.length)]}`,
      createdAt: created,
      lastSignInAt: rand() > 0.2 ? new Date(Math.min(Date.now() - rand() * 3_600_000, created.getTime() + rand() * 20 * DAY)) : null,
    };
  });
  const q = search.trim().toLowerCase();
  const filtered = q ? all.filter((u) => u.email.startsWith(q.slice(0, 1))) : all;
  const shownTotal = q ? filtered.length : total;
  return { rows: filtered.slice(page * pageSize, page * pageSize + pageSize), total: shownTotal };
}
