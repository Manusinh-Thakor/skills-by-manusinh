# Metric catalogue

Pick metrics that match the tables the project really has. Never propose a metric whose table or
column you did not find in the analysis. Each metric becomes one database function built from a
pattern in `sql/metric-patterns.sql`:

- **KPI**: one number for the range plus the previous range (pattern A).
- **Series**: points per day, week or month (pattern B).
- **Breakdown**: count per category, short fixed sets only (pattern C).
- **List**: masked user list, opt-in only (pattern D).

In the plans you show the person, write each metric like this:

> **New orders** (KPI + daily chart). Table `public.orders`, column `created_at`.
> `count(*) where created_at in range`

## Every project

| Metric | Kind | Source |
|---|---|---|
| Total users | KPI | `auth.users` |
| New sign-ups | KPI + series | `auth.users.created_at` |
| Active users (signed in during range) | KPI | `auth.users.last_sign_in_at` |
| Sign-in method mix | Breakdown | `auth.users.raw_app_meta_data ->> 'provider'` |
| Storage used per bucket | Breakdown | `storage.objects.metadata ->> 'size'` |
| Biggest tables | Table | `pg_class` estimates |
| Security warnings | List | `get_advisors` (shown at build time, refreshed by re-running the skill) |

Note: `last_sign_in_at` only shows the latest sign-in, so "active users" means people whose most
recent sign-in falls in the range. Say this in the card's help text.

## SaaS

| Metric | Kind | Typical source |
|---|---|---|
| Paying customers | KPI | `subscriptions` where status is active |
| Plan mix | Breakdown | `subscriptions.plan` or `profiles.plan` |
| New paid subscriptions | KPI + series | `subscriptions.created_at` |
| Cancellations | KPI + series | `subscriptions.canceled_at` |
| MRR | KPI | sum of monthly price of active subscriptions (only if prices are stored) |
| Trials ending soon | KPI | `trial_ends_at` in the next 7 days |
| Usage per day | Series | usage or events table |
| Teams or workspaces | KPI + series | `teams.created_at` |

## Shop

| Metric | Kind | Typical source |
|---|---|---|
| Revenue | KPI + series | `orders.total` where paid, per currency |
| Orders | KPI + series | `orders.created_at` |
| Average order value | KPI | revenue / paid orders |
| Order status mix | Breakdown | `orders.status` |
| Refunds | KPI | refunds table or refunded status |
| Top products by units | Table | `order_items` joined to `products` (product names are catalogue data, fine to show) |
| Repeat customers | KPI | customers with 2 or more paid orders |

## CRM

| Metric | Kind | Typical source |
|---|---|---|
| New leads | KPI + series | `leads.created_at` |
| Open deals and pipeline value | KPI | `deals` not won or lost |
| Deals by stage | Breakdown | `deals.stage` |
| Won this period | KPI + series | `deals.closed_at` where won |
| Win rate | KPI | won / (won + lost) in range |
| Activities logged | Series | `activities.created_at` |

## Content

| Metric | Kind | Typical source |
|---|---|---|
| New posts | KPI + series | `posts.created_at` or `published_at` |
| Comments and likes | KPI + series | `comments`, `likes` |
| Active creators | KPI | distinct authors in range |
| Drafts vs published | Breakdown | status or `published_at is null` |

## Bookings

| Metric | Kind | Typical source |
|---|---|---|
| Bookings made | KPI + series | `bookings.created_at` |
| Upcoming bookings (next 7 days) | KPI | `starts_at` |
| Cancellation rate | KPI | `cancelled_at` or status |
| Bookings by service | Breakdown | join to `services` |
| Busiest weekdays | Breakdown | `extract(dow from starts_at)` |

## Logs

| Metric | Kind | Typical source |
|---|---|---|
| Errors per day | Series | `logs` where level is error |
| Failed jobs | KPI | jobs where status is failed |

## Rules for every metric

- Distinct users: count distinct `user_id`, never list them.
- Ranges are half-open: `>= from and < to`.
- On tables over about 1 million rows, the date column needs an index. If it has none, say so in
  the plan and either drop the chart or suggest the index (as SQL the person approves).
- Money always shows its currency and whether it is gross or net.
- If a metric needs a status value you could not see (no enum), ask the person which values to use.
