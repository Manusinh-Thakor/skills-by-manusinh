# Step 1: Check the connection

The skill talks to the person's project only through the official Supabase MCP server.
Before anything else, confirm three things. Stop and help if any one fails.

## 1. The Supabase MCP is connected

Look for Supabase MCP tools such as `execute_sql`, `list_tables` and `get_advisors`.
If they are missing, give the person these steps and stop:

1. Find the project ref: Supabase dashboard, Project Settings, General, "Project ID".
2. Add the server in read-only mode, scoped to that one project:

   ```bash
   claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=<project-ref>&read_only=true"
   ```

   Other clients (Cursor, VS Code, Claude Desktop): use the same URL in their MCP settings.
   Supabase's own guide: https://supabase.com/docs/guides/ai-tools/mcp
3. Restart the client. It opens a browser to sign in to Supabase. Pick the organisation that holds
   the project.
4. Come back and run the skill again.

## 2. The right project is chosen

- If the server is scoped with `project_ref`, the account tools (`list_projects`) are hidden.
  Run `get_project_url` and show the URL so the person can confirm it is the right project.
- If it is not scoped, list projects, ask which one, and recommend re-adding the server with
  `project_ref` so the skill cannot touch other projects.

## 3. Read-only mode is on

Run:

```sql
select current_setting('transaction_read_only') as read_only, current_user as db_role;
```

- `read_only = on`: good. Say so in one line.
- `read_only = off`: explain that read-only is safer while the skill looks around, show the URL
  with `&read_only=true`, and ask whether to continue anyway. Do not continue without a clear yes.

## When something fails

| What you see | What to tell the person |
|---|---|
| No Supabase tools at all | Steps in section 1 |
| `Unauthorized` or sign-in loop | Re-run the client's MCP sign-in, pick the right organisation |
| Project is paused (`INACTIVE`) | Restore it in the Supabase dashboard, then retry |
| Queries time out | The project may be starting up. Wait a minute, retry once, then stop |
| Permission denied on `auth` or `storage` | The MCP role cannot read them. Continue without those parts and say what is missing |

## How changes get applied later (step 5)

Read-only mode cannot create functions. When the person says yes to the SQL, offer two ways:

1. Recommended: the skill saves the SQL as a file, and the person pastes it into the Supabase
   SQL Editor and runs it. The MCP stays read-only the whole time.
2. The person re-adds the MCP without `read_only=true` for this one step, the skill applies the
   migration with `apply_migration`, then they switch back.

Either way, the skill checks afterwards, read-only, that every function exists and refuses a
non-admin.
