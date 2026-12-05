-- Supabase to Dashboard: worked example for a shop.
-- NOT installed as-is. It shows the trickier patterns on assumed tables:
--   public.orders (id, user_id, status text, total_cents bigint, currency text, created_at timestamptz)
--   public.order_items (order_id, product_id, quantity int)
--   public.products (id, name text)
-- Copy what fits, rename tables and columns to the real ones found in step 2.

begin;

-- Money KPI: cents to whole units, paid orders only, one currency.
create or replace function public.dash_kpi_revenue(p_from timestamptz, p_to timestamptz)
returns table (current_value numeric, previous_value numeric)
language plpgsql stable security definer set search_path = ''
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
      coalesce(sum(o.total_cents) filter (where o.created_at >= p_from), 0) / 100.0,
      coalesce(sum(o.total_cents) filter (where o.created_at < p_from), 0) / 100.0
    from public.orders o
    where o.status in ('paid', 'shipped', 'delivered')
      and o.currency = 'USD'
      and o.created_at >= p_from - v_len and o.created_at < p_to;
end;
$$;
revoke all on function public.dash_kpi_revenue(timestamptz, timestamptz) from public, anon;
grant execute on function public.dash_kpi_revenue(timestamptz, timestamptz) to authenticated;

-- Money series: same filter, per bucket, zero-filled.
create or replace function public.dash_series_revenue(p_from timestamptz, p_to timestamptz, p_bucket text)
returns table (bucket timestamptz, value numeric)
language plpgsql stable security definer set search_path = ''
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
      select generate_series(date_trunc(p_bucket, p_from), date_trunc(p_bucket, p_to - interval '1 microsecond'), ('1 ' || p_bucket)::interval) as b
    ),
    sums as (
      select date_trunc(p_bucket, o.created_at) as b, sum(o.total_cents) / 100.0 as v
      from public.orders o
      where o.status in ('paid', 'shipped', 'delivered') and o.currency = 'USD'
        and o.created_at >= p_from and o.created_at < p_to
      group by 1
    )
    select buckets.b, coalesce(sums.v, 0)::numeric from buckets left join sums using (b) order by buckets.b;
end;
$$;
revoke all on function public.dash_series_revenue(timestamptz, timestamptz, text) from public, anon;
grant execute on function public.dash_series_revenue(timestamptz, timestamptz, text) to authenticated;

-- Average: null when there are no paid orders, so the card shows "—" instead of 0.
create or replace function public.dash_kpi_avg_order(p_from timestamptz, p_to timestamptz)
returns table (current_value numeric, previous_value numeric)
language plpgsql stable security definer set search_path = ''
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
      round(avg(o.total_cents) filter (where o.created_at >= p_from) / 100.0, 2),
      round(avg(o.total_cents) filter (where o.created_at < p_from) / 100.0, 2)
    from public.orders o
    where o.status in ('paid', 'shipped', 'delivered') and o.currency = 'USD'
      and o.created_at >= p_from - v_len and o.created_at < p_to;
end;
$$;
revoke all on function public.dash_kpi_avg_order(timestamptz, timestamptz) from public, anon;
grant execute on function public.dash_kpi_avg_order(timestamptz, timestamptz) to authenticated;

-- Running total: total at p_to, compared with the total at p_from.
create or replace function public.dash_kpi_total_users(p_from timestamptz, p_to timestamptz)
returns table (current_value numeric, previous_value numeric)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.dash_require_admin();
  return query
    select count(*) filter (where u.created_at < p_to)::numeric,
           count(*) filter (where u.created_at < p_from)::numeric
    from auth.users u;
end;
$$;
revoke all on function public.dash_kpi_total_users(timestamptz, timestamptz) from public, anon;
grant execute on function public.dash_kpi_total_users(timestamptz, timestamptz) to authenticated;

-- Breakdown in the range: order status (a short fixed set).
create or replace function public.dash_breakdown_order_status(p_from timestamptz, p_to timestamptz)
returns table (label text, value numeric)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.dash_require_admin();
  return query
    select o.status::text, count(*)::numeric
    from public.orders o
    where o.created_at >= p_from and o.created_at < p_to
    group by 1 order by 2 desc limit 20;
end;
$$;
revoke all on function public.dash_breakdown_order_status(timestamptz, timestamptz) from public, anon;
grant execute on function public.dash_breakdown_order_status(timestamptz, timestamptz) to authenticated;

-- Top products by units. Product names are catalogue data, fine to show.
create or replace function public.dash_breakdown_top_products(p_from timestamptz, p_to timestamptz)
returns table (label text, value numeric)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.dash_require_admin();
  return query
    select p.name, sum(i.quantity)::numeric
    from public.order_items i
    join public.orders o on o.id = i.order_id
    join public.products p on p.id = i.product_id
    where o.status in ('paid', 'shipped', 'delivered')
      and o.created_at >= p_from and o.created_at < p_to
    group by p.name order by 2 desc limit 10;
end;
$$;
revoke all on function public.dash_breakdown_top_products(timestamptz, timestamptz) from public, anon;
grant execute on function public.dash_breakdown_top_products(timestamptz, timestamptz) to authenticated;

commit;
