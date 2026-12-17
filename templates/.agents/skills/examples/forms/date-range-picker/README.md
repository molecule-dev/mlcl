---
name: date-range-picker
intent: |
  - "Date range filter for my report"
  - "Last 7 days / last 30 days / custom dates"
  - "Filter the dashboard by date"
  - "Pick a start and end date"
  - "Show sales between two dates"
keywords:
  [
    date range,
    date picker,
    date filter,
    from to,
    start date,
    end date,
    presets,
    last 7 days,
    last 30 days,
    custom range,
    report,
    dashboard,
    analytics,
  ]
---

# Date range filter (presets + custom range) for reports

**When to copy this example:** the user wants to filter a report, chart,
dashboard or list by date: "Last 7 days", "Last 30 days", "Month to date",
or a custom From/To range.

**No API keys.** `@molecule/app-date-range-picker-default` is a headless
in-memory store. It keeps `{ startDate, endDate }` and clamps it into
`[minDate, maxDate]`. It renders no calendar. `DateRangeFilter.tsx` renders
the preset buttons and two native `<input type="date">` fields. The browser's
own date picker greys out days outside `min`/`max`.

## What you'll install

```bash
npx mlcl add @molecule/app-date-range-picker @molecule/app-date-range-picker-default --inject
```

Run this from the project root. The API side only uses `@molecule/api-database`
and `@molecule/api-i18n`, which every scaffold already has. The handler reads
your existing `orders` table (`user_id`, `created_at`, `total`) and ships no
migration. Rename the table and columns to fit your data.

## Files in this example

| Path                                 | What it does                                                                                                                                                                                                                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/lib/date-range.ts`              | Local-time calendar helpers: `presetRange()` (Last 7/30/90 days include today; Month to date), `matchPreset()`, `ordered()`, `dayCount()`, `toInputValue()` / `fromInputValue()` (local `YYYY-MM-DD`, never UTC) and `toQueryRange()` (the ISO instants the API filters on).  |
| `app/components/DateRangeFilter.tsx` | Reusable filter. Creates the picker with `requireProvider().createPicker({ maxDate: today })`, renders the presets, the Custom From/To inputs, a formatted summary (`formatDate`) and Clear. Swaps inverted picks and reads back the clamped value before calling `onChange`. |
| `app/pages/SalesReportPage.tsx`      | Concrete usage: Orders / Revenue / Average order cards that re-query `GET /api/reports/summary` on every range change (aborting the older request). Clear asks for all time.                                                                                                  |
| `app/locales/en/reports.ts`          | English copy for the `dateRange.*` and `reports.*` keys.                                                                                                                                                                                                                      |
| `api/handlers/reports.ts`            | `GET /summary?from=<ISO>&to=<ISO>`: re-validates the range (both or neither, valid dates, `from < to`), scopes to the signed-in user, counts with `count()` and totals revenue in stable pages of `findMany()`.                                                               |

Mount the handler in `api/src/App/router.ts`:
`router.use('/reports', reportsHandler)`. The client calls `/api/reports/summary`.

## Bond wiring (app entry, e.g. `app/src/main.tsx`, ONCE)

`--inject` writes this for you. Check that it is there:

```typescript
import { setProvider } from '@molecule/app-date-range-picker'
import { provider } from '@molecule/app-date-range-picker-default'

setProvider(provider) // requireProvider() throws until this has run
```

## How the range travels

The filter keeps whole local days. Before a request, `toQueryRange()` turns
them into instants: `from` = local midnight of the first day, and `to` =
local midnight of the day AFTER the last day (end-exclusive). The server
filters `from <= created_at < to`, so the whole last day counts and the
server never guesses the user's time zone.

## Anti-patterns

- Do not invent `@molecule/app-datepicker`, `@molecule/app-date-range` or
  `@molecule/app-calendar-range`, and do not install `react-datepicker` or
  `react-day-picker`. The real packages are
  `@molecule/app-date-range-picker` (core) +
  `@molecule/app-date-range-picker-default` (provider). (`@molecule/app-calendar`
  is an event calendar, not a range filter.)
- Do not parse date-input values with `new Date('2025-01-31')`, and do not
  send `toISOString().slice(0, 10)`. Both are UTC days, one day off for users
  west (or east) of Greenwich. Use `fromInputValue()` / `toInputValue()` and
  send `toQueryRange()` instants.
- Do not filter with `created_at <= to` where `to` is the last day's
  midnight. That drops almost the whole last day. Use an end-exclusive
  `< start of the next day`.
- Do not trust `minDate` / `maxDate` as a limit. They only clamp the UI. The
  API must re-validate the range it receives (order, format) and scope rows
  to the signed-in user.
- Do not expect `clear()` to fire `onChange`. Only `setValue()` notifies.
  Refresh the dependent view yourself, as `DateRangeFilter` does with
  `onChange(null)`. Also swap inverted picks before `setValue()`: the default
  provider stores them as they are.
- Do not format displayed dates with `toLocaleDateString('en-US')`. Use
  `formatDate` from `useTranslation()` so the active locale applies. There
  is no `locale` option on the picker.

## Verify

Open the report → "Last 30 days" is pressed and the cards show that range.
Click "Last 7 days" → the summary reads today-6 to today ("7 days") and the
numbers change. Click Custom, set To earlier than From → the two days swap and
the range stays valid. Days after today cannot be picked. Clear → the summary
reads "All time" and the cards show all-time totals.
`GET /api/reports/summary?from=2025-02-01T00:00:00Z&to=2025-01-01T00:00:00Z`
→ 400.
