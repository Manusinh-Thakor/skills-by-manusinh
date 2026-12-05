import type { DashboardConfig } from '../config/types';
import { Empty } from '../ui/State';

const LEVEL_TEXT = { error: 'Fix now', warn: 'Check', info: 'Note' } as const;

export function HealthPage({ health }: { health: NonNullable<DashboardConfig['health']> }) {
  const checked = new Date(health.checkedAt);
  const order = { error: 0, warn: 1, info: 2 };
  const items = [...health.items].sort((a, b) => order[a.level] - order[b.level]);
  const problems = items.filter((i) => i.level !== 'info').length;

  return (
    <>
      <p className="page-desc">
        Security and performance checks from Supabase, taken when this dashboard was built
        {Number.isNaN(checked.getTime()) ? '' : ` on ${checked.toLocaleDateString(undefined, { dateStyle: 'medium' })}`}.
        Run the skill again to refresh them.
      </p>
      {problems === 0 && <div className="notice good">No problems found.</div>}
      <section className="card">
        {items.length === 0 ? (
          <Empty title="No findings" />
        ) : (
          <ul className="health-list">
            {items.map((item, i) => (
              <li key={i} className="health-item">
                <span className={`level ${item.level}`}>{LEVEL_TEXT[item.level]}</span>
                <p>{item.title}</p>
                {item.detail && <span className="detail">{item.detail}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
