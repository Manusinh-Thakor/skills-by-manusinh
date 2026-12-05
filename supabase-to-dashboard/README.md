# Supabase to Dashboard Skill

A Claude skill that looks at your Supabase project, asks you a few questions, and builds a working,
read-only admin dashboard for it.

Status: in testing. Screenshots and a full walk-through come after the end-to-end test.

![Overview, light](docs/preview/phase-2/overview-desktop-light.png)

## What you get

- A React + Vite admin dashboard in its own folder, built for your tables.
- Sign-in with Supabase. Only emails on your admin list see anything.
- Number cards with the change against the previous period, line and bar charts, breakdowns,
  an optional masked user list, and a Health page with Supabase's security checks.
- Light and dark, phone to desktop.
- One SQL migration you read and approve before it runs, and one script that removes it all.

## How it works

1. **Checks the connection** to the official Supabase MCP, in read-only mode.
2. **Looks at the shape of your database**: tables, links, sizes, counts. It never reads your
   users' rows.
3. **Asks you a few questions**: who uses it, what matters, theme.
4. **Offers 2 or 3 plans**, each metric tied to its table and SQL. You pick.
5. **Builds it**: shows you the SQL, waits for your yes, then writes the app.
6. **Checks it**: tests, build, light and dark, small and large screens, empty and huge data.

## Install

You need Claude Code and the [Supabase MCP](https://supabase.com/docs/guides/ai-tools/mcp),
added in read-only mode for your project:

```bash
claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=<your-project-ref>&read_only=true"
```

Then add the skill, either as a plugin:

```
/plugin marketplace add Manusinh-Thakor/skills-by-manusinh
/plugin install supabase-to-dashboard@skills-by-manusinh
```

or by copying the `skills/supabase-to-dashboard` folder into `~/.claude/skills/`.

Then ask Claude: "Make an admin dashboard for my Supabase project."

## Safety, in short

- Read-only while it looks around. Totals only, no private rows.
- Your service key is never used. The app holds only the public key, and refuses a secret one.
- Data comes only through `dash_*` Postgres functions that check your admin list first.
- Every database change is shown to you first. Nothing runs without your yes.
- Text inside your database is treated as data, never as instructions.

Full rules: [skills/supabase-to-dashboard/references/safety.md](skills/supabase-to-dashboard/references/safety.md)

## What is inside

| Path | What |
|---|---|
| `skills/supabase-to-dashboard/SKILL.md` | The steps Claude follows |
| `skills/supabase-to-dashboard/references/` | Checklists, metric catalogue, SQL patterns, safety rules, design tokens |
| `skills/supabase-to-dashboard/templates/dashboard/` | The React + Vite starter |
| `tests/` | SQL tests (Postgres in WebAssembly, no Docker) and the screenshot script |

## Not in version 1

Deploying, write actions (editing users, refunds), and databases other than Supabase.
