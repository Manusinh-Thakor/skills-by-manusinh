# Build guide (step 5 and step 6)

## 1. Copy the template

Copy `templates/dashboard/` (this skill's folder) to the target folder, default `admin-dashboard/`
in the person's current directory. Leave out `node_modules/`, `dist/` and `*.tsbuildinfo`.

```bash
mkdir -p admin-dashboard
rsync -a --exclude node_modules --exclude dist --exclude '*.tsbuildinfo' <skill-dir>/templates/dashboard/ admin-dashboard/
```

If the folder exists and is not empty, ask before writing into it.

## 2. What the template expects from each function

The app calls every function with fixed argument names. Match them exactly.

| Config `kind` | Function arguments | Must return |
|---|---|---|
| `kpi` | `p_from timestamptz, p_to timestamptz` | one row: `current_value numeric`, `previous_value numeric` (either may be null) |
| `series` | `p_from timestamptz, p_to timestamptz, p_bucket text` | rows: `bucket timestamptz`, `value numeric`, ordered, zero-filled |
| `breakdown` | none, or `p_from, p_to` when `usesRange: true` | rows: `label text`, `value numeric`, at most 20 |
| `users` | `p_limit int, p_offset int, p_search text` | rows: `id uuid`, `email_masked text`, `created_at`, `last_sign_in_at`, `total_count bigint` |
| (gate) | `dash_is_admin()` | `boolean` |

Units:

- Money: whole currency units (dollars, not cents). Divide by 100 in SQL if the column holds cents.
  One currency per metric. With several currencies, make one metric per currency.
- Percent: 0 to 100, not 0 to 1.
- Bytes: plain bytes; the app formats them.
- Averages and rates: return `null` for `current_value` when there is nothing to divide by.
  The card then shows "—" instead of a misleading 0.

KPI `previous_value` is the same measure over the range of the same length just before `p_from`.
For "total so far" metrics (total users, storage used), `current_value` is the total at `p_to` and
`previous_value` the total at `p_from`.

## 3. Write the migration

One file, `supabase/migrations/<yyyymmddhhmmss>_dashboard.sql`, in this order:

1. The full contents of `references/sql/install-core.sql`.
2. One function per metric, from the patterns. Every rule in `sql-patterns.md` applies.
3. Grants and revokes for each function (already in the patterns).
4. The first admins:
   ```sql
   insert into dash_private.admins (email) values ('owner@example.com') on conflict do nothing;
   ```
   Lower-case. Use the emails the person gave in step 3.

Copy `references/sql/uninstall.sql` to `supabase/uninstall.sql`.

Re-running the migration must be safe (`create or replace`, `if not exists`, `on conflict do nothing`).

Before showing it, read it once more against this list:

- [ ] Every function: `security definer`, `set search_path = ''`, `perform public.dash_require_admin();` first.
- [ ] Every table name fully qualified (`public.orders`, `auth.users`).
- [ ] No function returns emails (except masked), names, ids of other tables, or free text.
- [ ] Every function has `revoke all ... from public, anon` and `grant execute ... to authenticated`
      with the exact argument types.
- [ ] Money divided correctly and filtered to successful payments.
- [ ] No `drop`, `alter table`, `update`, `delete` or policy change on the person's own objects.

## 4. Write `src/config/dashboard.ts`

Replace the whole file. Rules:

- `name`: the person's app name, or "Admin".
- First page is the one they care about most (usually Overview).
- Each page: 2 to 4 KPIs, then charts, then breakdowns, then the user list if chosen.
  Four KPIs fill one row on desktop.
- Each metric: `fn` matches a function in the migration, `help` says in one line where the number
  comes from, `format` and `currency` set for money, `goodWhen: 'down'` for refunds, errors,
  cancellations, churn, unconfirmed.
- `health`: from `get_advisors` (security first, then performance). `level: 'error'` for
  ERROR-level advisors, `warn` for WARN, `info` for INFO. Add RLS-off tables found in step 2.
  Use plain words in `title`, the fix in `detail`. `checkedAt` is now, in ISO format.
- Page ids are short and lower-case. `health` is reserved.

Run `npm run check` after writing it. The config test fails on duplicate ids or bad function names.

## 5. Accent colour

In `src/styles/tokens.css`, change `--accent` and `--accent-soft` in both marked places (light and
dark). Follow "Changing the accent" in `design-tokens.md` and check contrast.

## 6. `.env.local`

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable or anon key>
```

Take both from `get_project_url` and `get_publishable_keys`. Prefer a key starting with
`sb_publishable_`; the legacy `anon` key also works. The app refuses to start with a secret key.
Check `.env.local` is listed in `.gitignore`.

## 7. Sign-in settings the person may need

- Password sign-in works with no changes.
- Email links: in Supabase, Authentication, URL Configuration, add `http://localhost:5173` (and the
  hosted address later) to Redirect URLs. Tell the person this only if they want email links.

## 8. Verify checklist (step 6)

Run and fix until all pass:

- [ ] `npm install` and `npm run check` pass.
- [ ] `npm run dev` starts on http://localhost:5173 and shows the sign-in screen.
- [ ] Signed in as an admin, every page loads without errors in the browser console.
- [ ] Every KPI, chart and breakdown shows a number or a clear empty state, never `NaN` or a spinner
      that never ends.
- [ ] Light and dark both readable. Phone width (390px) and desktop width (1440px) both laid out.
- [ ] `npm run demo` with `?scenario=empty`, `?scenario=huge`, `?scenario=error` all look right.
- [ ] A signed-in non-admin sees "No access". The MCP calling a `dash_` function gets Not allowed.
- [ ] No secret key anywhere: `grep -rn "service_role\|sb_secret_" admin-dashboard --exclude-dir=node_modules`
      finds only the warning text in `src/lib/supabase.ts` and `.env.example`.
- [ ] `README.md` in the dashboard folder filled in.

If you cannot sign in yourself (no admin password available), say so, and ask the person to sign in
and tell you what they see. Do not ask them for their password.

## 9. Hosting (tell, do not do)

`npm run build` makes a static site in `dist/`. Any static host works (Cloudflare Pages, Netlify,
Vercel, GitHub Pages, an S3 bucket). The two `VITE_` values are public, so they can be set in the
host's build settings. Add the hosted address to Supabase redirect URLs if email links are used.
The skill does not deploy.
