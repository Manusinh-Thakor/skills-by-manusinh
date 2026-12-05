// Renders any page from the config: KPI row, charts, breakdowns, user list.
import type { BreakdownMetric, KpiMetric, Page, SeriesMetric, UsersMetric } from '../config/types';
import { getBreakdown, getSeries } from '../lib/data';
import { formatFull } from '../lib/format';
import type { DateRange } from '../lib/range';
import { useData } from '../lib/useData';
import { BarList } from '../ui/BarList';
import { Chart } from '../ui/Chart';
import { KpiCard } from '../ui/KpiCard';
import { Empty, ErrorState, Skeleton } from '../ui/State';
import { UserTable } from '../ui/UserTable';

export function MetricPage({ page, range }: { page: Page; range: DateRange }) {
  const kpis = page.metrics.filter((m): m is KpiMetric => m.kind === 'kpi');
  const series = page.metrics.filter((m): m is SeriesMetric => m.kind === 'series');
  const breakdowns = page.metrics.filter((m): m is BreakdownMetric => m.kind === 'breakdown');
  const lists = page.metrics.filter((m): m is UsersMetric => m.kind === 'users');

  if (page.metrics.length === 0) return <Empty title="Nothing on this page yet" />;

  return (
    <>
      {page.description && <p className="page-desc">{page.description}</p>}
      {kpis.length > 0 && (
        <div className="grid-kpi">
          {kpis.map((m) => <KpiCard key={m.id} metric={m} range={range} />)}
        </div>
      )}
      {series.length > 0 && (
        <div className="grid-2">
          {series.map((m) => <SeriesCard key={m.id} metric={m} range={range} wide={series.length === 1} />)}
        </div>
      )}
      {breakdowns.length > 0 && (
        <div className="grid-2">
          {breakdowns.map((m) => <BreakdownCard key={m.id} metric={m} range={range} wide={breakdowns.length === 1} />)}
        </div>
      )}
      {lists.map((m) => (
        <section className="card" key={m.id}>
          <div className="card-head">
            <h2 className="card-title">{m.label}</h2>
            {m.help && <span className="card-sub">{m.help}</span>}
          </div>
          <UserTable metric={m} />
        </section>
      ))}
    </>
  );
}

function SeriesCard({ metric, range, wide }: { metric: SeriesMetric; range: DateRange; wide: boolean }) {
  const { data, error, loading, retry } = useData(
    `series:${metric.fn}:${range.key}:${range.to.toISOString()}`,
    () => getSeries(metric, range),
  );
  const total = data?.reduce((s, p) => s + p.value, 0) ?? 0;
  const per = range.bucket === 'day' ? 'Daily' : range.bucket === 'week' ? 'Weekly' : 'Monthly';

  return (
    <section className={`card${wide ? ' wide' : ''}`} aria-busy={loading}>
      <div className="card-head">
        <h2 className="card-title">{metric.label}</h2>
        <span className="card-sub num">
          {per}
          {data && data.length > 0 && metric.format !== 'percent' ? ` · ${formatFull(total, metric.format, metric.currency)} total` : ''}
        </span>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : loading && !data ? (
        <Skeleton height={220} />
      ) : data && (data.length === 0 || total === 0) ? (
        <div style={{ height: 220, display: 'grid', placeItems: 'center' }}>
          <Empty title="No data in this range">Try a longer range.</Empty>
        </div>
      ) : data ? (
        <div className="fade-in">
          <Chart points={data} bucket={range.bucket} kind={metric.chart} format={metric.format} currency={metric.currency} label={metric.label} />
        </div>
      ) : null}
    </section>
  );
}

function BreakdownCard({ metric, range, wide }: { metric: BreakdownMetric; range: DateRange; wide: boolean }) {
  const key = metric.usesRange ? `bd:${metric.fn}:${range.key}:${range.to.toISOString()}` : `bd:${metric.fn}`;
  const { data, error, loading, retry } = useData(key, () => getBreakdown(metric, range));
  return (
    <section className={`card${wide ? ' wide' : ''}`} aria-busy={loading}>
      <div className="card-head">
        <h2 className="card-title">{metric.label}</h2>
        <span className="card-sub">{metric.usesRange ? 'In this range' : 'All time'}</span>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : loading && !data ? (
        <div style={{ display: 'grid', gap: 14 }}>
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} height={22} />)}
        </div>
      ) : data && data.length === 0 ? (
        <Empty title="Nothing to show yet" />
      ) : data ? (
        <div className="fade-in">
          <BarList rows={data} format={metric.format} currency={metric.currency} />
        </div>
      ) : null}
    </section>
  );
}
