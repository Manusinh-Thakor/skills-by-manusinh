// One place that turns a metric into numbers. Real mode calls Postgres functions with
// supabase.rpc(); demo mode returns made-up numbers so the app can be seen without a project.
import type { BreakdownMetric, KpiMetric, SeriesMetric, UsersMetric } from '../config/types';
import type { DateRange } from './range';
import { isDemo, supabase } from './supabase';
import * as demo from './demo';

/** current is null when there is nothing to measure (for example an average with no orders). */
export interface KpiResult { current: number | null; previous: number | null }
export interface SeriesPoint { bucket: Date; value: number }
export interface BreakdownRow { label: string; value: number }
export interface UserRow { id: string; email: string | null; createdAt: Date | null; lastSignInAt: Date | null }
export interface UserPage { rows: UserRow[]; total: number }

export class DataError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = 'DataError';
  }
}

function toNumber(v: unknown): number {
  if (v == null) return 0;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!/^dash_[a-z0-9_]+$/.test(fn)) throw new DataError(`Function name "${fn}" must start with dash_`);
  const { data, error } = await supabase().rpc(fn, args ?? {});
  if (error) throw new DataError(friendly(error.message, error.code), error.code);
  return data as T;
}

function friendly(message: string, code?: string): string {
  if (code === '42501' || /not allowed/i.test(message)) return 'Your account is not on the admin list.';
  if (code === 'PGRST202' || /could not find the function/i.test(message)) return 'This metric’s database function is missing. Run the dashboard migration again.';
  if (code === '57014' || /statement timeout/i.test(message)) return 'This query took too long. Try a shorter range, or add an index.';
  if (/failed to fetch|network/i.test(message)) return 'Could not reach Supabase. Check your connection.';
  return message;
}

const iso = (d: Date) => d.toISOString();

export async function getKpi(m: KpiMetric, r: DateRange): Promise<KpiResult> {
  if (isDemo) return demo.kpi(m, r);
  const rows = await rpc<{ current_value: unknown; previous_value: unknown }[]>(m.fn, { p_from: iso(r.from), p_to: iso(r.to) });
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row) return { current: 0, previous: 0 };
  return { current: row.current_value == null ? null : toNumber(row.current_value), previous: row.previous_value == null ? null : toNumber(row.previous_value) };
}

export async function getSeries(m: SeriesMetric, r: DateRange): Promise<SeriesPoint[]> {
  if (isDemo) return demo.series(m, r);
  const rows = await rpc<{ bucket: string; value: unknown }[]>(m.fn, { p_from: iso(r.from), p_to: iso(r.to), p_bucket: r.bucket });
  return (rows ?? []).map((x) => ({ bucket: new Date(x.bucket), value: toNumber(x.value) }));
}

export async function getBreakdown(m: BreakdownMetric, r: DateRange): Promise<BreakdownRow[]> {
  if (isDemo) return demo.breakdown(m, r);
  const rows = await rpc<{ label: string | null; value: unknown }[]>(m.fn, m.usesRange ? { p_from: iso(r.from), p_to: iso(r.to) } : undefined);
  return (rows ?? []).map((x) => ({ label: x.label ?? 'Unknown', value: toNumber(x.value) }));
}

export async function getUsers(m: UsersMetric, page: number, pageSize: number, search: string): Promise<UserPage> {
  if (isDemo) return demo.users(page, pageSize, search);
  const rows = await rpc<{ id: string; email_masked: string | null; created_at: string | null; last_sign_in_at: string | null; total_count: unknown }[]>(
    m.fn,
    { p_limit: pageSize, p_offset: page * pageSize, p_search: search.trim() || null },
  );
  const list = rows ?? [];
  return {
    total: list.length ? toNumber(list[0]!.total_count) : 0,
    rows: list.map((x) => ({
      id: x.id,
      email: x.email_masked,
      createdAt: x.created_at ? new Date(x.created_at) : null,
      lastSignInAt: x.last_sign_in_at ? new Date(x.last_sign_in_at) : null,
    })),
  };
}

/** True when the signed-in user is on the admin list. */
export async function checkAdmin(): Promise<boolean> {
  if (isDemo) return true;
  return Boolean(await rpc<boolean>('dash_is_admin'));
}
