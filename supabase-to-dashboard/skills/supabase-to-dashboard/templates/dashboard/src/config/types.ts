// The shape of a dashboard. The skill writes `dashboard.ts` using these types;
// the app renders every page from it, so new metrics need no new components.

export type IconName =
  | 'overview' | 'users' | 'money' | 'activity' | 'content' | 'storage' | 'health'
  | 'calendar' | 'chart' | 'logs';

export type ValueFormat = 'number' | 'money' | 'percent' | 'bytes';

interface MetricBase {
  /** Unique within the page. */
  id: string;
  label: string;
  /** Name of the Postgres function (always starts with dash_). */
  fn: string;
  /** One short line shown as help text. Say where the number comes from. */
  help?: string;
  format?: ValueFormat;
  /** ISO 4217 code for money values, for example "USD". */
  currency?: string;
}

/** One number for the range, compared with the range before. fn(p_from, p_to) -> { current_value, previous_value } */
export interface KpiMetric extends MetricBase {
  kind: 'kpi';
  /** Set when the value is a planner estimate (shown with ~). */
  estimate?: boolean;
  /** Which direction is good news. Default 'up'. Use 'down' for refunds, errors, churn. */
  goodWhen?: 'up' | 'down';
}

/** Points over time. fn(p_from, p_to, p_bucket) -> { bucket, value }[] */
export interface SeriesMetric extends MetricBase {
  kind: 'series';
  chart?: 'line' | 'bar';
}

/** Count per category. fn() or fn(p_from, p_to) -> { label, value }[] */
export interface BreakdownMetric extends MetricBase {
  kind: 'breakdown';
  /** True when fn takes p_from and p_to. */
  usesRange?: boolean;
}

/** Masked user list. fn(p_limit, p_offset, p_search) -> rows with total_count. */
export interface UsersMetric extends MetricBase {
  kind: 'users';
}

export type Metric = KpiMetric | SeriesMetric | BreakdownMetric | UsersMetric;

export interface Page {
  id: string;
  title: string;
  icon: IconName;
  description?: string;
  metrics: Metric[];
}

export interface HealthItem {
  level: 'error' | 'warn' | 'info';
  title: string;
  detail?: string;
}

export interface DashboardConfig {
  /** Shown in the sidebar and the browser tab. */
  name: string;
  pages: Page[];
  /** Security and performance findings captured when the dashboard was built. */
  health?: {
    checkedAt: string;
    items: HealthItem[];
  };
}
