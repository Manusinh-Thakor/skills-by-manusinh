# Admin dashboard

A read-only admin dashboard for your Supabase project, made with the Supabase to Dashboard skill.
<!-- The skill replaces this line with the project name and the date it was built. -->

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173 and sign in with an admin account.

To see the layout with made-up numbers and no Supabase connection: `npm run demo`.
Add `?scenario=empty`, `?scenario=huge` or `?scenario=error` to the address to see those states.

## Pages

<!-- The skill lists each page and its metrics here, with the table each number comes from. -->

## How it keeps your data safe

- The app holds only your project URL and public key (`.env.local`, not committed).
  It refuses to start with a secret key.
- It never reads tables directly. It calls Postgres functions named `dash_*`. Each one checks that
  you are signed in, your email is confirmed and on the admin list, then returns totals only.
- The admin list is in the `dash_private` schema, which the browser cannot reach.
- Visitors who are not signed in cannot call any `dash_*` function.

## Add or remove an admin

The person must sign up in your app (or in Supabase, Authentication, Users) and confirm their email.
Then run in the Supabase SQL Editor:

```sql
insert into dash_private.admins (email) values ('person@example.com') on conflict do nothing;
```

To remove:

```sql
delete from dash_private.admins where email = 'person@example.com';
```

Use lower-case emails.

## Sign-in by email link

Password sign-in works as is. For email links, add `http://localhost:5173` (and your hosted address)
in Supabase: Authentication, URL Configuration, Redirect URLs.

## Host it

`npm run build` makes a static site in `dist/`. Any static host works. Set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` in the host's build settings. Both values are public.

## Change it

- Pages and metrics: `src/config/dashboard.ts`. Each metric names the `dash_*` function behind it.
- Colours: `src/styles/tokens.css` (change `--accent` in the two marked places).
- New metric: add a `dash_*` function (copy one from `supabase/migrations/`, keep the admin check
  as its first line), then add it to the config.

## Check it

```bash
npm run check
```

Runs type checks, tests and a production build.

## Remove it

1. Run `supabase/uninstall.sql` in the Supabase SQL Editor. It removes every `dash_*` function and
   the `dash_private` schema, and nothing else.
2. Delete this folder.
