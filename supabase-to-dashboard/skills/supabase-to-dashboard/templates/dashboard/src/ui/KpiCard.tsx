import type { KpiMetric } from '../config/types';
import { getKpi } from '../lib/data';
import { delta, formatFull, formatShort } from '../lib/format';
import type { DateRange } from '../lib/range';
import { useData } from '../lib/useData';
import { Skeleton } from './State';
import { Icon } from './Icon';

export function KpiCard({ metric, range }: { metric: KpiMetric; range: DateRange }) {
  const { data, error, loading, retry } = useData(`kpi:${metric.fn}:${range.key}:${range.to.toISOString()}`, () => getKpi(metric, range));
  const fmt = metric.format ?? 'number';

  return (
    <section className="card" aria-busy={loading} aria-labelledby={`kpi-${metric.id}`}>
      <div className="kpi-label" id={`kpi-${metric.id}`}>
        {metric.label}
        {metric.help && (
          <button type="button" className="help" title={metric.help} aria-label={`About ${metric.label}: ${metric.help}`}>
            ?
          </button>
        )}
      </div>

      {loading && !data ? (
        <div style={{ marginTop: 10, display: 'grid', gap: 10 }}>
          <Skeleton width="60%" height={28} />
          <Skeleton width="40%" height={14} />
        </div>
      ) : error ? (
        <div className="kpi-foot" role="alert" style={{ color: 'var(--crit)', marginTop: 12 }}>
          <span title={error.message}>Could not load</span>
          <button className="link-btn" onClick={retry}>
            <Icon name="refresh" size={14} /> Retry
          </button>
        </div>
      ) : data ? (
        <div className="fade-in">
          <div className="kpi-value num" title={data.current == null ? 'No data in this range' : formatFull(data.current, fmt, metric.currency)}>
            {data.current != null && metric.estimate ? '~' : ''}
            {formatShort(data.current, fmt, metric.currency)}
          </div>
          {data.current == null ? (
            <div className="kpi-foot">No data in this range</div>
          ) : (
            <Foot current={data.current} previous={data.previous} rangeLabel={rangeWord(range)} goodWhen={metric.goodWhen ?? 'up'} />
          )}
        </div>
      ) : null}
    </section>
  );
}

function Foot({ current, previous, rangeLabel, goodWhen }: { current: number; previous: number | null; rangeLabel: string; goodWhen: 'up' | 'down' }) {
  const d = delta(current, previous);
  if (d.kind === 'none') return <div className="kpi-foot">{rangeLabel}</div>;
  // Colour follows good or bad news, not the arrow direction.
  const tone = d.kind === 'up' || d.kind === 'down' ? ((d.kind === 'up') === (goodWhen === 'up') ? 'good' : 'bad') : d.kind;
  return (
    <div className="kpi-foot">
      <span className={`delta ${tone}`}>{d.text}</span>
      <span>vs previous {rangeLabel}</span>
    </div>
  );
}

function rangeWord(r: DateRange): string {
  switch (r.key) {
    case '7d': return '7 days';
    case '30d': return '30 days';
    case '90d': return '90 days';
    case '12m': return '12 months';
  }
}
