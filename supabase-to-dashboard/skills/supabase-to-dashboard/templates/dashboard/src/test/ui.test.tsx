import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { Chart } from '../ui/Chart';
import { BarList } from '../ui/BarList';
import { KpiCard } from '../ui/KpiCard';
import { makeRange } from '../lib/range';
import { clearDataCache } from '../lib/useData';
import { dashboard } from '../config/dashboard';

vi.mock('../lib/data', async (orig) => {
  const real = await orig<typeof import('../lib/data')>();
  return { ...real, getKpi: vi.fn() };
});
import { getKpi } from '../lib/data';

// jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const range = makeRange('30d', new Date(2026, 11, 5));
const day = (i: number) => new Date(2026, 10, 6 + i);

describe('Chart', () => {
  it('draws a line for normal data', () => {
    const { container } = render(<Chart label="Sign-ups" bucket="day" points={[0, 1, 2].map((i) => ({ bucket: day(i), value: i * 10 }))} />);
    expect(container.querySelector('path.line')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Sign-ups: 3 points, total 30/ })).toBeInTheDocument();
  });
  it('handles a single point and all zeros without NaN', () => {
    const { container } = render(<Chart label="x" bucket="day" points={[{ bucket: day(0), value: 0 }]} />);
    expect(container.innerHTML).not.toContain('NaN');
    expect(container.querySelector('circle.dot')).toBeInTheDocument();
  });
  it('draws bars', () => {
    const { container } = render(<Chart label="x" kind="bar" bucket="day" points={[1, 2, 3].map((v, i) => ({ bucket: day(i), value: v }))} />);
    expect(container.querySelectorAll('rect.bar')).toHaveLength(3);
  });
  it('handles 1,100 points', () => {
    const pts = Array.from({ length: 1100 }, (_, i) => ({ bucket: day(i), value: (i * 37) % 500 }));
    const { container } = render(<Chart label="x" bucket="day" points={pts} />);
    expect(container.innerHTML).not.toContain('NaN');
    expect(container.querySelectorAll('text.axis').length).toBeLessThan(30);
  });
});

describe('BarList', () => {
  it('shows labels, values and shares', () => {
    render(<BarList rows={[{ label: 'paid', value: 75 }, { label: 'refunded', value: 25 }]} />);
    expect(screen.getByText('paid')).toBeInTheDocument();
    expect(screen.getByText(/· 75%/)).toBeInTheDocument();
  });
});

describe('KpiCard', () => {
  beforeEach(() => {
    clearDataCache();
    vi.mocked(getKpi).mockReset();
  });

  it('shows the value and a green change', async () => {
    vi.mocked(getKpi).mockResolvedValue({ current: 1200, previous: 1000 });
    const { container } = render(<KpiCard metric={{ kind: 'kpi', id: 'a', label: 'Orders', fn: 'dash_kpi_orders' }} range={range} />);
    await waitFor(() => expect(screen.getByText('+20%')).toBeInTheDocument());
    expect(container.querySelector('.delta.good')).toBeInTheDocument();
  });

  it('shows rising refunds in red', async () => {
    vi.mocked(getKpi).mockResolvedValue({ current: 1200, previous: 1000 });
    const { container } = render(<KpiCard metric={{ kind: 'kpi', id: 'b', label: 'Refunds', fn: 'dash_kpi_refunds', goodWhen: 'down' }} range={range} />);
    await waitFor(() => expect(screen.getByText('+20%')).toBeInTheDocument());
    expect(container.querySelector('.delta.bad')).toBeInTheDocument();
  });

  it('shows a dash when there is nothing to measure', async () => {
    vi.mocked(getKpi).mockResolvedValue({ current: null, previous: null });
    render(<KpiCard metric={{ kind: 'kpi', id: 'c', label: 'Average order', fn: 'dash_kpi_avg' }} range={range} />);
    await waitFor(() => expect(screen.getByText('No data in this range')).toBeInTheDocument());
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('shows a short error with retry', async () => {
    vi.mocked(getKpi).mockRejectedValue(new Error('Your account is not on the admin list.'));
    render(<KpiCard metric={{ kind: 'kpi', id: 'd', label: 'Orders', fn: 'dash_kpi_orders_2' }} range={range} />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not load'));
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});

describe('config', () => {
  it('every function name starts with dash_ and ids are unique per page', () => {
    for (const page of dashboard.pages) {
      const ids = page.metrics.map((m) => m.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const m of page.metrics) expect(m.fn).toMatch(/^dash_[a-z0-9_]+$/);
    }
    const pageIds = dashboard.pages.map((p) => p.id);
    expect(new Set(pageIds).size).toBe(pageIds.length);
    expect(pageIds).not.toContain('health');
  });
});
