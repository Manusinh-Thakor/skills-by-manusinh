# Design tokens and layout

The template in `templates/dashboard/` already holds all of this in `src/styles/tokens.css`.
This page explains the choices and how to change them.

## Look and feel

Calm and flat. One accent colour. Numbers first. No gradients, no heavy shadows, no emoji.
Light theme uses cool greys; dark theme uses warm, slightly lifted greys so it is easy on the eyes.
The theme follows the device setting, with a toggle in the header that remembers the choice.

## Colour tokens

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--bg` | `#f5f6f8` | `#141413` | Page background |
| `--surface` | `#ffffff` | `#1c1b19` | Cards, header, sidebar |
| `--surface-2` | `#f1f2f5` | `#24231f` | Hover, table stripes, inputs |
| `--border` | `#e4e6eb` | `#2d2c28` | Card and table borders |
| `--text` | `#111827` | `#f3f2ef` | Main text and numbers |
| `--text-2` | `#4b5563` | `#cfccc5` | Secondary text |
| `--muted` | `#626977` | `#9c988f` | Labels, help text, axes |
| `--accent` | `#4353e6` | `#8b96ff` | Buttons, active nav, chart line |
| `--accent-soft` | `#eef0fe` | `rgb(139 150 255 / 0.14)` | Active nav background, chart fill |
| `--on-accent` | `#ffffff` | `#0f1020` | Text on accent buttons |
| `--good` / `--good-bg` | `#15803d` / `#e9f7ef` | `#6fd39a` / `rgb(111 211 154 / 0.12)` | Up trends, healthy |
| `--warn` / `--warn-bg` | `#a15c07` / `#fdf4e3` | `#f0b45a` / `rgb(240 180 90 / 0.12)` | Warnings |
| `--crit` / `--crit-bg` | `#b42318` / `#fdeceb` | `#f2857b` / `rgb(242 133 123 / 0.12)` | Errors, RLS off |

All text and accent pairs pass WCAG AA contrast (4.5:1 for body text).

## Changing the accent

The person picks one accent in step 3. Set `--accent` for light and dark, then derive the rest:

- `--accent-soft`: the accent at about 10 to 14 percent opacity.
- Dark theme: lighten the accent until it reaches 4.5:1 against `--surface` (`#1c1b19`).
- Check `--on-accent` against `--accent` for 4.5:1. Use white or near-black, whichever passes.

If the person wants colours from their app, read their CSS or Tailwind config (with their yes) and
take only the main brand colour. Never copy logos or fonts that are not licensed for reuse.

## Type

- System font stack: `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
  No web font download, so the dashboard loads fast and works offline.
- Base 14px, line height 1.5.
- KPI numbers: 28px, weight 600, `font-variant-numeric: tabular-nums` so digits line up.
- Labels: 12px, `--muted`, weight 500.

## Spacing and shape

- 4px scale: 4, 8, 12, 16, 24, 32.
- Radius: 12px cards, 8px buttons and inputs.
- Cards: 1px `--border`, no shadow in light; same in dark.

## Layout

| Screen | Layout |
|---|---|
| 1024px and wider | Sidebar (220px) on the left, content up to 1200px wide, KPI cards 4 across |
| 640px to 1023px | Sidebar collapses to icons, KPI cards 2 across |
| Under 640px | Top bar with a menu button, pages in a sheet, KPI cards 2 across, charts full width, tables scroll sideways |

Touch targets at least 40px. Visible focus ring on every control.

## Components in the template

| Component | Notes |
|---|---|
| `Shell` | Sidebar, top bar, theme toggle, sign-out, date range picker |
| `KpiCard` | Label, number, change against the previous range (green up, red down, grey flat), optional help text |
| `LineChart` | Own SVG, no library. Hover shows the value. Handles all-zero and single-point data |
| `BarList` | Horizontal bars for breakdowns, labels never cut off silently |
| `DataTable` | Sticky header, sideways scroll on small screens, pagination |
| `State` | Loading (skeleton), empty ("No sign-ups in this range"), error (plain message plus retry) |

## Number formatting

- Thousands: `12,480`. Over 100,000 in KPI cards: `1.2M`, with the full number in a tooltip.
- Money: `Intl.NumberFormat` with the stored currency, no decimals on KPI cards.
- Change: `+12%`, `-3%`, or `No change`. If the previous value is 0, show `New` instead of a percent.
- Dates: the browser's locale, short month names.
- Estimated counts show a `~` and the help text says why.

## Motion

Only small fades (150ms) for loading to content. Respect `prefers-reduced-motion`.
No animated counters.
