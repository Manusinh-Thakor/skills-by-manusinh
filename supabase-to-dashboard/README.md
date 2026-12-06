# Supabase to Dashboard

**Your Supabase tables, as an admin dashboard.** A free Claude skill for tracking your SaaS app:
sign-ups, active users, revenue, refunds, storage. It looks at the shape of your database, asks you a
few questions, and builds a working React app you own.

![From Supabase tables to an admin dashboard](docs/share/share-x.png)

## How it works

![Check, look, ask, plan, build, verify](docs/share/steps.svg)

1. **Check.** Confirms the official Supabase MCP is connected, in read-only mode.
2. **Look.** Reads table names, columns, links, sizes and counts. Never the rows themselves.
3. **Ask.** Five short questions: who uses it, what matters most, user list or totals only, where
   the app goes, which colours. Plus anything the data could not settle, like "is this amount in cents?"
4. **Plan.** Two or three plans. Each number names its table, column and the SQL behind it. You pick.
5. **Build.** Shows you the full SQL change and waits for your yes. Then writes the app.
6. **Verify.** Type checks, tests, a production build, light and dark, phone and desktop.

It starts only when you ask. Installing it does nothing on its own.

## What you get

- A React + Vite dashboard in its own folder, with pages built for your tables.
- Sign-in with Supabase. Only emails on your admin list see any data.
- Number cards compared with the previous period, line and bar charts, breakdowns, an optional
  masked user list, and a Health page with Supabase's security checks.
- Light and dark themes, phone to desktop.
- One SQL file you read before it runs, and one file that removes it all.

| Light | Dark | Phone |
|---|---|---|
| ![Light](docs/share/dashboard-light.png) | ![Dark](docs/share/dashboard-dark.png) | ![Phone](docs/share/dashboard-phone-dark.png) |

## Install

You need [Claude Code](https://claude.com/claude-code) and the
[Supabase MCP](https://supabase.com/docs/guides/ai-tools/mcp) in read-only mode for your project:

```bash
claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=<your-project-ref>&read_only=true"
```

Then add the skill in Claude Code:

```
/plugin marketplace add Manusinh-Thakor/skills-by-manusinh
/plugin install supabase-to-dashboard@skills-by-manusinh
```

Or copy `skills/supabase-to-dashboard` into `~/.claude/skills/`.

Then say: **"Make an admin dashboard for my Supabase project."**

## Safety

- Read-only while it looks around. Totals only, never your users' rows.
- Your service key is never used. The app holds only the public key and refuses a secret one.
- Data comes only through `dash_*` Postgres functions that check your admin list first.
  Visitors who are not signed in cannot call them.
- Every database change is shown to you first. Nothing runs without your yes.
- Text stored in your database is treated as data. If a table comment tries to give the AI
  instructions, the skill ignores it and tells you.

Full rules: [references/safety.md](skills/supabase-to-dashboard/references/safety.md)

## Tested on

A demo shop project with 2,000 users, 3,700 orders in two currencies, refunds stored in cents,
1 million page events, a table with Row Level Security off, and a planted prompt-injection comment.
The skill kept the currencies apart, converted cents, flagged the open table and refused the
injected instruction.

## What is inside

| Path | What |
|---|---|
| `skills/supabase-to-dashboard/SKILL.md` | The steps Claude follows |
| `skills/supabase-to-dashboard/references/` | Checklists, metric ideas, SQL patterns, safety rules, design tokens |
| `skills/supabase-to-dashboard/templates/dashboard/` | The React + Vite starter |
| `tests/` | SQL tests (Postgres in WebAssembly, no Docker) and screenshot scripts |

## Not in version 1

Deploying, write actions (editing users, issuing refunds), and databases other than Supabase.

## License

MIT. Free to use, copy and change. See [LICENSE](../LICENSE).
