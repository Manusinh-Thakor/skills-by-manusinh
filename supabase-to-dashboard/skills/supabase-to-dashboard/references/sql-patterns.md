# SQL patterns: how the dashboard reads data

The dashboard never reads tables directly. It calls Postgres functions through the Supabase client
(`supabase.rpc('dash_kpi_orders', {...})`). Each function checks that the caller is an admin, then
returns totals or chart points only.

Files in `sql/`:

| File | What it does |
|---|---|
| `install-core.sql` | Private schema `dash_private`, the `admins` allow-list, `dash_is_admin()`, `dash_require_admin()` |
| `metric-patterns.sql` | Five patterns to copy: KPI, series, breakdown, masked user list, big-table count |
| `uninstall.sql` | Drops every `public.dash_*` function and the `dash_private` schema |
| `example-shop.sql` | Worked shop example (not installed as-is): money in cents, paid-only filter, averages that return null, running totals, breakdowns in a range, joins |

All three are tested in PGlite by `tests/sql/sql.test.mjs` in the skill's repo.

## Why it is built this way

| Choice | Reason |
|---|---|
| Functions instead of table reads | The browser never gets row access. RLS on the person's tables stays as it is. |
| `security definer` | The function runs as its owner, so it can count rows the signed-in admin could not read directly. That is why the admin check comes first. |
| `set search_path = ''` and full names (`public.orders`) | Stops anyone from planting a fake table or function earlier in the search path. |
| Admin check reads `auth.users` by `auth.uid()` | Token claims like `user_metadata` can be edited by the user. The confirmed email in `auth.users` cannot. |
| Unconfirmed and anonymous users refused | Someone could sign up with an admin's email before it is confirmed. |
| Allow-list in `dash_private` | That schema is not exposed by the Data API, so nobody can read or edit the list from the browser. |
| `revoke ... from public, anon` | Supabase grants execute on new `public` functions to `anon` by default. Revoking closes that. |
| `stable` | The functions only read. They also work when the MCP is in read-only mode. |
| Inputs checked (`p_bucket in (...)`, range limits, page size cap) | Bad input gets a clear error, never dynamic SQL. |
| One prefix, `dash_` | Easy to find, easy to remove, no clash with the person's names. |

## Writing a new metric function

1. Copy the closest pattern from `metric-patterns.sql`.
2. Rename it `dash_<kind>_<what>`, for example `dash_kpi_revenue`, `dash_series_orders`.
3. Replace `auth.users` and `created_at` with the real table and date column, fully qualified.
4. Keep `perform public.dash_require_admin();` as the first line.
5. Keep the `revoke` and `grant` lines, with the exact argument types.
6. Return only numbers, dates and short labels. Never ids, emails, names or free text,
   except in the opt-in masked user list.
7. For money, add the currency to the output and filter to successful payments only.

## Applying it

1. Put core, the chosen metric functions and the first admin insert into one migration file:
   `supabase/migrations/<timestamp>_dashboard.sql` inside the dashboard folder.
2. Show the whole file to the person. Say in plain words what it adds.
3. Wait for a clear yes.
4. Apply it (see "How changes get applied" in `connection.md`).
5. Check, read-only:

```sql
select p.proname, p.prosecdef, p.proconfig,
       has_function_privilege('anon', p.oid, 'execute') as anon_can_run
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname like 'dash\_%'
order by 1;
```

Every row must show `prosecdef = true`, `search_path=""` in `proconfig`, and `anon_can_run = false`.
Then call one function through the MCP (which is not signed in as an admin) and confirm it answers
`Not allowed`.

## Adding and removing admins

```sql
insert into dash_private.admins (email) values ('person@company.com') on conflict do nothing;
delete from dash_private.admins where email = 'person@company.com';
```

Run these in the SQL Editor. Emails must be lower-case. The person must have signed in once and
confirmed their email.

## Optional: require two-factor sign-in

If the person's project uses Supabase MFA, add this inside `dash_is_admin()`:

```sql
and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
```

## Performance notes

- Supabase limits API calls (role `authenticated`) to a few seconds by default. A metric that
  needs longer is too slow for a dashboard: add an index or show a smaller range.
- Use `dash_table_size_estimate` style logic for big totals: the planner's estimate above
  100,000 rows, an exact count below.
- A series over 3 years of days is about 1,100 points. That is the cap in pattern B.
