import { describe, expect, it, vi } from 'vitest';
import { bytes, delta, formatFull, formatShort } from '../lib/format';
import { makeRange } from '../lib/range';
import { niceTicks } from '../ui/Chart';

describe('format', () => {
  it('shortens big numbers only above 100,000', () => {
    expect(formatShort(99_999)).toBe(new Intl.NumberFormat().format(99_999));
    expect(formatShort(1_250_000)).toMatch(/1\.3M|1,3 M|1.3 M/);
  });
  it('shows a dash for missing values', () => {
    expect(formatShort(null)).toBe('—');
    expect(formatFull(Number.NaN)).toBe('—');
  });
  it('formats money with the currency', () => {
    expect(formatFull(1234, 'money', 'USD')).toContain('1,234');
  });
  it('survives an unknown currency code', () => {
    expect(formatFull(10, 'money', 'NOPE')).toContain('NOPE');
  });
  it('formats bytes', () => {
    expect(bytes(0)).toBe('0 B');
    expect(bytes(1536)).toBe('1.5 KB');
    expect(bytes(5 * 1024 ** 3)).toBe('5 GB');
  });
});

describe('delta', () => {
  it('handles growth, drop and no change', () => {
    expect(delta(120, 100)).toEqual({ kind: 'up', text: '+20%' });
    expect(delta(80, 100)).toEqual({ kind: 'down', text: '-20%' });
    expect(delta(100, 100).kind).toBe('flat');
  });
  it('says New instead of dividing by zero', () => {
    expect(delta(5, 0)).toEqual({ kind: 'new', text: 'New' });
    expect(delta(0, 0).kind).toBe('flat');
  });
  it('shortens very large changes', () => {
    expect(delta(50_000, 10).text).toMatch(/k%$/);
  });
  it('returns none when previous is unknown', () => {
    expect(delta(5, null).kind).toBe('none');
  });
});

describe('ranges', () => {
  const now = new Date(2026, 11, 5, 15, 30);
  it('ends at the start of tomorrow and covers the right days', () => {
    const r = makeRange('7d', now);
    expect(r.to).toEqual(new Date(2026, 11, 6));
    expect(r.from).toEqual(new Date(2026, 10, 29));
    expect(r.bucket).toBe('day');
  });
  it('uses weeks for 90 days and months for 12 months', () => {
    expect(makeRange('90d', now).bucket).toBe('week');
    const y = makeRange('12m', now);
    expect(y.bucket).toBe('month');
    expect(y.from.getDate()).toBe(1);
  });
});

describe('chart ticks', () => {
  it('uses round steps', () => {
    expect(niceTicks(87)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks(3200)).toEqual([0, 1000, 2000, 3000, 4000]);
  });
  it('handles zero and tiny values', () => {
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(0.3).length).toBeGreaterThan(1);
  });
});

describe('setup checks', () => {
  async function load(env: Record<string, string>) {
    vi.resetModules();
    vi.unstubAllEnvs();
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    return import('../lib/supabase');
  }
  const jwt = (role: string) => `x.${btoa(JSON.stringify({ role })).replace(/=+$/, '')}.y`;

  it('asks for keys when they are missing', async () => {
    const m = await load({ VITE_DEMO: '', VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' });
    expect(m.configProblem()).toMatch(/Missing/);
  });
  it('refuses a service role key', async () => {
    const m = await load({ VITE_DEMO: '', VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: jwt('service_role') });
    expect(m.configProblem()).toMatch(/secret/);
  });
  it('refuses an sb_secret_ key', async () => {
    const m = await load({ VITE_DEMO: '', VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' });
    expect(m.configProblem()).toMatch(/secret/);
  });
  it('accepts a publishable key', async () => {
    const m = await load({ VITE_DEMO: '', VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc' });
    expect(m.configProblem()).toBeNull();
  });
  it('accepts a legacy anon key', async () => {
    const m = await load({ VITE_DEMO: '', VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: jwt('anon') });
    expect(m.configProblem()).toBeNull();
  });
});
