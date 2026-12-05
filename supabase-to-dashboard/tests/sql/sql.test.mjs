// Tests for the dashboard SQL: install, metric patterns, uninstall.
// Runs Postgres in WebAssembly (PGlite), so no Docker is needed.
import { describe, it, expect, beforeEach } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const sqlDir = join(here, '../../skills/supabase-to-dashboard/references/sql');
const read = (p) => readFileSync(p, 'utf8');
const STUB = read(join(here, 'supabase-stub.sql'));
const CORE = read(join(sqlDir, 'install-core.sql'));
const PATTERNS = read(join(sqlDir, 'metric-patterns.sql'));
const UNINSTALL = read(join(sqlDir, 'uninstall.sql'));

const ADMIN = '00000000-0000-0000-0000-00000000000a';
const UNCONFIRMED = '00000000-0000-0000-0000-00000000000b';
const PLAIN = '00000000-0000-0000-0000-00000000000c';
const ANON_USER = '00000000-0000-0000-0000-00000000000d';
const SPOOF = '00000000-0000-0000-0000-00000000000e';

async function fresh() {
  const db = new PGlite();
  await db.exec(STUB);
  await db.exec(CORE);
  await db.exec(PATTERNS);
  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at, created_at, is_anonymous, raw_user_meta_data) values
      ('${ADMIN}', 'Boss@Example.com', now(), now() - interval '40 days', false, '{}'),
      ('${UNCONFIRMED}', 'boss2@example.com', null, now() - interval '3 days', false, '{}'),
      ('${PLAIN}', 'someone@example.com', now(), now() - interval '2 days', false, '{}'),
      ('${ANON_USER}', 'boss3@example.com', now(), now() - interval '1 day', true, '{}'),
      ('${SPOOF}', 'spoof@example.com', now(), now(), false, '{"email":"boss@example.com","role":"admin"}');
    insert into dash_private.admins (email) values ('boss@example.com'), ('boss2@example.com'), ('boss3@example.com');
  `);
  return db;
}

// Run SQL as a Supabase role, with an optional signed-in user.
async function as(db, role, userId, sql, params = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${userId ?? ''}', false);`);
  await db.exec(`set role ${role}`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role');
  }
}

const range = [new Date(Date.now() - 30 * 864e5).toISOString(), new Date(Date.now() + 6e4).toISOString()];

describe('admin check', () => {
  let db;
  beforeEach(async () => { db = await fresh(); });

  it('lets a confirmed admin in (email case does not matter)', async () => {
    const r = await as(db, 'authenticated', ADMIN, 'select public.dash_is_admin() as ok');
    expect(r.rows[0].ok).toBe(true);
  });

  for (const [name, id] of [
    ['unconfirmed email', UNCONFIRMED],
    ['anonymous user', ANON_USER],
    ['user not on the list', PLAIN],
    ['user_metadata spoofing an admin email', SPOOF],
    ['no user at all', null],
  ]) {
    it(`refuses ${name}`, async () => {
      const r = await as(db, 'authenticated', id, 'select public.dash_is_admin() as ok');
      expect(r.rows[0].ok).toBe(false);
      await expect(as(db, 'authenticated', id, 'select * from public.dash_kpi_signups($1, $2)', range))
        .rejects.toThrow(/Not allowed/);
    });
  }

  it('anon role cannot call any dash function', async () => {
    const fns = await db.query(`
      select p.oid::regprocedure::text as sig from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname like 'dash\\_%'`);
    expect(fns.rows.length).toBeGreaterThan(3);
    for (const { sig } of fns.rows) {
      const r = await db.query(`select has_function_privilege('anon', $1, 'execute') as can`, [sig]);
      expect(r.rows[0].can, sig).toBe(false);
    }
  });

  it('signed-in users cannot read the allow-list or call the guard directly', async () => {
    await expect(as(db, 'authenticated', ADMIN, 'select * from dash_private.admins')).rejects.toThrow(/permission denied/);
    await expect(as(db, 'authenticated', ADMIN, 'select public.dash_require_admin()')).rejects.toThrow(/permission denied/);
  });

  it('every dash function is security definer with an empty search_path', async () => {
    const r = await db.query(`
      select p.proname, p.prosecdef, p.proconfig from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname like 'dash\\_%'`);
    for (const f of r.rows) {
      expect(f.prosecdef, f.proname).toBe(true);
      expect(f.proconfig, f.proname).toContain('search_path=""');
    }
  });
});

describe('metric patterns', () => {
  let db;
  beforeEach(async () => { db = await fresh(); });

  it('KPI returns current and previous totals', async () => {
    const r = await as(db, 'authenticated', ADMIN, 'select * from public.dash_kpi_signups($1, $2)', range);
    expect(Number(r.rows[0].current_value)).toBe(4);
    expect(Number(r.rows[0].previous_value)).toBe(1);
  });

  it('KPI rejects a backwards range', async () => {
    await expect(as(db, 'authenticated', ADMIN, 'select * from public.dash_kpi_signups($1, $2)', [range[1], range[0]]))
      .rejects.toThrow(/Bad date range/);
  });

  it('series fills empty days with zero', async () => {
    const r = await as(db, 'authenticated', ADMIN, `select * from public.dash_series_signups($1, $2, 'day')`, range);
    expect(r.rows.length).toBeGreaterThanOrEqual(30);
    const total = r.rows.reduce((s, x) => s + Number(x.value), 0);
    expect(total).toBe(4);
    expect(r.rows.some((x) => Number(x.value) === 0)).toBe(true);
  });

  it('series refuses an unknown bucket (no SQL injection through it)', async () => {
    await expect(as(db, 'authenticated', ADMIN, `select * from public.dash_series_signups($1, $2, $3)`, [...range, "day'); drop table auth.users; --"]))
      .rejects.toThrow(/Bad bucket/);
  });

  it('user list masks emails and caps the page size', async () => {
    const r = await as(db, 'authenticated', ADMIN, 'select * from public.dash_list_users(1000, 0, null)');
    expect(r.rows.length).toBe(5);
    for (const row of r.rows) {
      expect(row.email_masked).toMatch(/^.\*\*\*@/);
      expect(row).not.toHaveProperty('email');
    }
    expect(Number(r.rows[0].total_count)).toBe(5);
  });

  it('user list search treats % and _ as plain characters', async () => {
    const r = await as(db, 'authenticated', ADMIN, `select * from public.dash_list_users(25, 0, '%')`);
    expect(r.rows.length).toBe(0);
  });

  it('big-table helper counts small tables exactly', async () => {
    await db.exec('create table public.orders (id int); insert into public.orders select generate_series(1, 500);');
    const r = await as(db, 'authenticated', ADMIN, `select * from public.dash_table_size_estimate('public.orders')`);
    expect(Number(r.rows[0].rows_estimate)).toBe(500);
    expect(r.rows[0].is_exact).toBe(true);
  });

  it('works on an empty project (no users)', async () => {
    await db.exec(`delete from auth.users where id <> '${ADMIN}'; update auth.users set created_at = now() - interval '400 days';`);
    const k = await as(db, 'authenticated', ADMIN, 'select * from public.dash_kpi_signups($1, $2)', range);
    expect(Number(k.rows[0].current_value)).toBe(0);
    const s = await as(db, 'authenticated', ADMIN, `select * from public.dash_series_signups($1, $2, 'week')`, range);
    expect(s.rows.every((x) => Number(x.value) === 0)).toBe(true);
  });
});

describe('install and uninstall', () => {
  it('install runs twice without errors', async () => {
    const db = await fresh();
    await db.exec(CORE);
    await db.exec(PATTERNS);
  });

  it('uninstall removes everything it added and nothing else', async () => {
    const db = await fresh();
    await db.exec('create function public.dashboard_keep() returns int language sql as $$ select 1 $$;');
    await db.exec('create table public.dash_customer_table (id int);');
    await db.exec(UNINSTALL);
    const fns = await db.query(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' order by 1`);
    expect(fns.rows.map((r) => r.proname)).toEqual(['dashboard_keep']);
    const schema = await db.query(`select 1 from pg_namespace where nspname = 'dash_private'`);
    expect(schema.rows.length).toBe(0);
    const table = await db.query(`select to_regclass('public.dash_customer_table') as t`);
    expect(table.rows[0].t).not.toBeNull();
    await db.exec(UNINSTALL);
  });
});

describe('shop example', () => {
  const SHOP = read(join(sqlDir, 'example-shop.sql'));
  let db;
  beforeEach(async () => {
    db = await fresh();
    await db.exec(`
      create table public.products (id int primary key, name text);
      create table public.orders (id int primary key, user_id uuid, status text, total_cents bigint, currency text, created_at timestamptz);
      create table public.order_items (order_id int, product_id int, quantity int);
      insert into public.products values (1, 'Tote'), (2, 'Mug');
      insert into public.orders values
        (1, null, 'paid',     1999, 'USD', now() - interval '2 days'),
        (2, null, 'shipped',  4001, 'USD', now() - interval '3 days'),
        (3, null, 'refunded', 9999, 'USD', now() - interval '3 days'),
        (4, null, 'paid',     5000, 'EUR', now() - interval '3 days'),
        (5, null, 'paid',     1000, 'USD', now() - interval '40 days');
      insert into public.order_items values (1, 1, 2), (2, 2, 1), (2, 1, 1), (3, 2, 9);
    `);
    await db.exec(SHOP);
  });

  it('revenue: cents to dollars, paid only, one currency, previous range', async () => {
    const r = await as(db, 'authenticated', ADMIN, 'select * from public.dash_kpi_revenue($1, $2)', range);
    expect(Number(r.rows[0].current_value)).toBe(60);
    expect(Number(r.rows[0].previous_value)).toBe(10);
  });

  it('revenue series adds up to the KPI', async () => {
    const r = await as(db, 'authenticated', ADMIN, `select * from public.dash_series_revenue($1, $2, 'day')`, range);
    expect(r.rows.reduce((s, x) => s + Number(x.value), 0)).toBe(60);
  });

  it('average is null when there are no paid orders', async () => {
    const empty = [new Date(Date.now() - 400 * 864e5).toISOString(), new Date(Date.now() - 300 * 864e5).toISOString()];
    const r = await as(db, 'authenticated', ADMIN, 'select * from public.dash_kpi_avg_order($1, $2)', empty);
    expect(r.rows[0].current_value).toBeNull();
    const ok = await as(db, 'authenticated', ADMIN, 'select * from public.dash_kpi_avg_order($1, $2)', range);
    expect(Number(ok.rows[0].current_value)).toBe(30);
  });

  it('running total compares the total at the end with the total at the start', async () => {
    const r = await as(db, 'authenticated', ADMIN, 'select * from public.dash_kpi_total_users($1, $2)', range);
    expect(Number(r.rows[0].current_value)).toBe(5);
    expect(Number(r.rows[0].previous_value)).toBe(1);
  });

  it('breakdowns: status in range, top products from paid orders only', async () => {
    const s = await as(db, 'authenticated', ADMIN, 'select * from public.dash_breakdown_order_status($1, $2)', range);
    expect(s.rows.find((x) => x.label === 'paid').value).toBe('2');
    const p = await as(db, 'authenticated', ADMIN, 'select * from public.dash_breakdown_top_products($1, $2)', range);
    expect(p.rows.map((x) => [x.label, Number(x.value)])).toEqual([['Tote', 3], ['Mug', 1]]);
  });

  it('every example function refuses non-admins and anon', async () => {
    await expect(as(db, 'authenticated', PLAIN, 'select * from public.dash_kpi_revenue($1, $2)', range)).rejects.toThrow(/Not allowed/);
    const r = await db.query(`select bool_or(has_function_privilege('anon', p.oid, 'execute')) as any_anon
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'dash\\_%'`);
    expect(r.rows[0].any_anon).toBe(false);
  });
});
