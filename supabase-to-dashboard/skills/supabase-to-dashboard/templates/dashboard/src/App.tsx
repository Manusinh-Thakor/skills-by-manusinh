import { useEffect, useMemo } from 'react';
import { dashboard } from './config/dashboard';
import { Gate } from './auth/Gate';
import { makeRange } from './lib/range';
import { useRangeKey, useRoute, useTheme } from './lib/prefs';
import { Shell } from './shell/Shell';
import { MetricPage } from './pages/MetricPage';
import { HealthPage } from './pages/HealthPage';
import { Empty } from './ui/State';

export function App() {
  const [theme, setTheme] = useTheme();
  const [rangeKey, setRangeKey] = useRangeKey();
  const first = dashboard.pages[0]?.id ?? 'health';
  const [route] = useRoute(first);
  // Recompute once a minute so a dashboard left open rolls over at midnight.
  const range = useMemo(() => makeRange(rangeKey), [rangeKey, Math.floor(Date.now() / 60_000)]);

  const page = dashboard.pages.find((p) => p.id === route);
  const isHealth = route === 'health' && Boolean(dashboard.health);
  const title = isHealth ? 'Health' : page?.title ?? 'Not found';

  useEffect(() => {
    document.title = `${title} · ${dashboard.name}`;
  }, [title]);

  return (
    <Gate>
      {({ email, signOut }) => (
        <Shell
          name={dashboard.name}
          pages={dashboard.pages}
          showHealth={Boolean(dashboard.health)}
          current={isHealth ? 'health' : page?.id ?? ''}
          title={title}
          rangeKey={rangeKey}
          onRange={setRangeKey}
          showRange={!isHealth}
          theme={theme}
          onTheme={setTheme}
          email={email}
          onSignOut={signOut}
        >
          {isHealth && dashboard.health ? (
            <HealthPage health={dashboard.health} />
          ) : page ? (
            <MetricPage key={page.id} page={page} range={range} />
          ) : (
            <Empty title="This page does not exist">
              <a href={`#/${first}`}>Go to the first page</a>
            </Empty>
          )}
        </Shell>
      )}
    </Gate>
  );
}
