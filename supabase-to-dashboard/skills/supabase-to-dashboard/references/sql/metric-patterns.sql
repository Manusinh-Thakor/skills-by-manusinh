-- Supabase to Dashboard: metric function patterns.
-- Copy a pattern, rename it, point it at the right table and column. Keep every rule:
--   security definer, set search_path = '', fully qualified names, dash_require_admin() first,
--   totals or chart points only (never raw rows), revoke from public and anon,
--   grant to authenticated.
-- Run after install-core.sql. Patterns below use auth.users so they work on any project.

begin;

-- Pattern A: KPI. One number for the chosen range plus the same-length range before it,
-- so the card can show the change.
create or replace function public.dash_kpi_signups(p_from timestamptz, p_to timestamptz)
returns table (current_value bigint, previous_value bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_len interval := p_to - p_from;
begin
  perform public.dash_require_admin();
  if p_from is null or p_to is null or p_to <= p_from then
    raise exception 'Bad date range' using errcode = '22023';
  end if;
  return query
    select
      count(*) filter (where u.created_at >= p_from and u.created_at < p_to),
      count(*) filter (where u.created_at >= p_from - v_len and u.created_at < p_from)
    from auth.users u
    where u.created_at >= p_from - v_len and u.created_at < p_to;
end;
$$;

revoke all on function public.dash_kpi_signups(timestamptz, timestamptz) from public, anon;
grant execute on function public.dash_kpi_signups(timestamptz, timestamptz) to authenticated;

-- Pattern B: series. One point per day, week or month, with zero-filled gaps,
-- for line and bar charts. Bucket is checked against a fixed list.
create or replace function public.dash_series_signups(p_from timestamptz, p_to timestamptz, p_bucket text)
returns table (bucket timestamptz, value bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.dash_require_admin();
  if p_bucket not in ('day', 'week', 'month') then
    raise exception 'Bad bucket' using errcode = '22023';
  end if;
  if p_from is null or p_to is null or p_to <= p_from or p_to - p_from > interval '3 years' then
    raise exception 'Bad date range' using errcode = '22023';
  end if;
  return query
    with buckets as (
      select generate_series(
        date_trunc(p_bucket, p_from),
        date_trunc(p_bucket, p_to - interval '1 microsecond'),
        ('1 ' || p_bucket)::interval
      ) as b
    ),
    counts as (
      select date_trunc(p_bucket, u.created_at) as b, count(*) as n
      from auth.users u
      where u.created_at >= p_from and u.created_at < p_to
      group by 1
    )
    select buckets.b, coalesce(counts.n, 0)::bigint
    from buckets
    left join counts using (b)
    order by buckets.b;
end;
$$;

revoke all on function public.dash_series_signups(timestamptz, timestamptz, text) from public, anon;
grant execute on function public.dash_series_signups(timestamptz, timestamptz, text) to authenticated;

-- Pattern C: breakdown. Count per category for a short, fixed-meaning column
-- (status, plan, provider). Never use this on free-text columns. Capped at 20 groups.
create or replace function public.dash_breakdown_auth_providers()
returns table (label text, value bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.dash_require_admin();
  return query
    select coalesce(u.raw_app_meta_data ->> 'provider', 'unknown'), count(*)
    from auth.users u
    group by 1
    order by 2 desc
    limit 20;
end;
$$;

revoke all on function public.dash_breakdown_auth_providers() from public, anon;
grant execute on function public.dash_breakdown_auth_providers() to authenticated;

-- Pattern D: masked user list. Only when the person opted in to a user list.
-- Emails are masked (a***@example.com). Page size is capped at 100.
-- Search matches the start of the email, so the caller must already know it.
create or replace function public.dash_list_users(p_limit int default 25, p_offset int default 0, p_search text default null)
returns table (id uuid, email_masked text, created_at timestamptz, last_sign_in_at timestamptz, total_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit int := least(greatest(coalesce(p_limit, 25), 1), 100);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
  v_search text := nullif(lower(trim(p_search)), '');
begin
  perform public.dash_require_admin();
  return query
    select
      u.id,
      case
        when u.email is null then null
        else left(split_part(u.email, '@', 1), 1) || '***@' || split_part(u.email, '@', 2)
      end,
      u.created_at,
      u.last_sign_in_at,
      count(*) over ()
    from auth.users u
    where v_search is null
       or lower(u.email) like replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_') || '%'
    order by u.created_at desc
    limit v_limit offset v_offset;
end;
$$;

revoke all on function public.dash_list_users(int, int, text) from public, anon;
grant execute on function public.dash_list_users(int, int, text) to authenticated;

-- Pattern E: big table count. Uses the planner's estimate when the table is large,
-- so the Overview never runs count(*) over millions of rows.
create or replace function public.dash_table_size_estimate(p_table regclass)
returns table (rows_estimate bigint, is_exact boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_est bigint;
  v_exact bigint;
begin
  perform public.dash_require_admin();
  select c.reltuples::bigint into v_est from pg_catalog.pg_class c where c.oid = p_table;
  if v_est is null or v_est < 0 or v_est < 100000 then
    execute format('select count(*) from %s', p_table) into v_exact;
    return query select v_exact, true;
  else
    return query select v_est, false;
  end if;
end;
$$;

revoke all on function public.dash_table_size_estimate(regclass) from public, anon;
grant execute on function public.dash_table_size_estimate(regclass) to authenticated;

commit;
