# Spotting the app type and grouping tables

Use table names, column names, foreign keys and enum labels from the analysis. Never row values.
Score each type, pick the highest, and say why in one line. If two are close, say both and ask.
If nothing fits, use "other" and build from the table groups alone.

## App types

| Type | Strong signs (tables or columns) |
|---|---|
| SaaS | `subscriptions`, `plans`, `teams`, `organizations`, `workspaces`, `members`, `invites`, `usage`, `credits`, `api_keys`, columns like `plan`, `trial_ends_at`, `seats` |
| Shop | `orders`, `order_items`, `products`, `variants`, `carts`, `inventory`, `shipping`, `coupons`, columns like `sku`, `price`, `quantity`, `total` |
| CRM | `contacts`, `companies`, `leads`, `deals`, `pipelines`, `stages`, `activities`, `tasks`, columns like `stage`, `owner_id`, `deal_value` |
| Content | `posts`, `articles`, `comments`, `likes`, `follows`, `media`, `tags`, `categories`, columns like `published_at`, `slug`, `views` |
| Bookings | `bookings`, `appointments`, `reservations`, `slots`, `availability`, `services`, `staff`, `rooms`, columns like `starts_at`, `ends_at`, `cancelled_at` |
| Other | None of the above clearly fits |

Names can be singular, plural, prefixed (`app_orders`) or in another language. Match loosely.

## Table groups

Every table goes into one group. Use these to build pages even when the app type is "other".

| Group | How to spot it | Typical dashboard use |
|---|---|---|
| Users | `auth.users`, `profiles`, `users`, `accounts`, `members`, anything with a 1-to-1 key to `auth.users` | Sign-ups, active users, plan mix |
| Money | Columns like `amount`, `price`, `total`, `revenue`, `currency`, tables like `payments`, `invoices`, `charges`, `subscriptions`, `refunds` | Revenue, orders, average order value, refunds |
| Activity | Tables with many rows per user and a `created_at`: `events`, `sessions`, `messages`, `orders`, `bookings`, `uploads` | Activity per day, most active features |
| Content | Things people make and keep: `posts`, `documents`, `projects`, `files` | Totals, growth |
| Logs | `logs`, `audit`, `webhooks`, `errors`, `jobs`, append-only and large | Errors per day, failed jobs |
| Other | Lookup and settings tables (`countries`, `settings`, `feature_flags`) | Usually not shown |

## Money columns: be careful

- Integer columns named `*_cents`, `amount` (with Stripe-style data), or `unit_amount` usually
  hold the smallest unit (cents). Decimal or numeric columns usually hold whole units.
  Ask the person when unsure. Never guess on the Money page.
- Look for a `currency` column. With more than one currency, show totals per currency, never one
  mixed sum.
- Look for status columns (`paid`, `succeeded`, `refunded`, `failed`). Revenue counts only
  successful payments. Ask which values mean "paid" if it is not obvious from enum labels.

## Date columns

For each table, pick the column that means "when this happened": `created_at` first, then
`inserted_at`, `occurred_at`, `paid_at`, `starts_at`. Check it is `timestamptz` or `timestamp`.
A table with no date column can show a total only, not a chart.
