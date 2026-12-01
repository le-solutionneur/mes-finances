# Refonte React — Implementation Plan

> Inline execution (superpowers:executing-plans). Specs: `docs/2026-12-01-mes-finances-design.md` (features, rules) + `docs/2026-12-01-conseiller-design.md` (advisor, tutoiement). Branch `refonte/react` from `main`.

**Goal:** Rebuild Mes Finances with the user's architecture, same features and data (v1 backups must restore), plus the validated advisor and « tu » everywhere.

**Stack (user's choice):** React + TypeScript, Vite, TanStack Router (file-based, `@tanstack/router-plugin`), TanStack Query (all caching), `vite-plugin-pwa`, Tailwind CSS v4 (`@tailwindcss/vite`), Vitest (+ jsdom, Testing Library, fake-indexeddb). Node is portable in `%LOCALAPPDATA%\Programs\nodejs` (prepend to PATH in shells).

## Architecture rules (user)
- `src/modules/<module>/{lib,hooks,components}` and `src/shared/{lib,components/{ui,layout,form}}`; routes in `src/routes` (file-based).
- No business logic in UI components: rules live in `lib` (pure) and `hooks` (Query wiring). Route files only compose.
- TanStack Query is the only cache. Tailwind for all styling.

## Data layer (decided)
- `shared/lib/db.ts`: IndexedDB adapter, **same database name, stores and schema as v1** (`mes-finances`, v1) so existing data and backups keep working. `apply(change)` writes puts/deletes/meta **in one transaction** (fixes v1 minor: non-atomic multi-record writes).
- `shared/lib/finance.ts`: `FinanceData` type (stores + meta), `Change` type `{ puts, deletes, meta?, replace? , result }`, `ValidationError`.
- Each module's `lib/commands.ts` holds **pure commands** `(data, input, env) => Change` (env = `{ today, now, uuid }`), ported from v1 `Store` methods with the same French messages (now in « tu »). Tested without IndexedDB.
- `shared/hooks/useFinance.ts`: `useFinanceData()` = `useQuery(['finance'], loadAll)`; `useCommand(cmd)` = `useMutation` that runs the command on the cached data, applies the change, then `setQueryData` — UI updates instantly, IndexedDB is the source of truth.

## Modules
accounts · transactions (entry sheet, list, filters) · categories · budgets · recurring · goals · debts · stats (charts) · advice (new) · backup (JSON, xlsx, zip, export) · settings (theme, wipe, reminder) · onboarding.
Shared lib: money, dates, ids, db, finance types, validate helpers. Shared UI: Button, Sheet, Toast, Segmented, Chips, Keypad, Money, ProgressBar, Badge, EmptyState; layout: AppShell, TabBar, PageHeader, MonthNav; form: Field, AmountInput, Select (keeps a placeholder for missing values), DateInput, ColorPicker.

## Tasks
1. Scaffold Vite + React + TS + Router plugin + Query + Tailwind + PWA + Vitest; `npm run build`, `npm test` green with a smoke test. Commit.
2. Port pure logic + tests to TS (money, dates, ids, balances, validate, budgets, recurring, goals, debts, stats, backup, zip, xlsx, export) — the 123 v1 logic tests become Vitest tests (messages switched to « tu »). Commit.
3. Data layer: db adapter (fake-indexeddb tests: round-trip, atomic apply, replaceAll), commands per module (ported store tests incl. review fixes: repayment delete, loan update, pause on archived account), `useFinanceData`/`useCommand`. Commit.
4. Advisor lib (`modules/advice/lib`): 9 rules + `beforeInvesting`, tests per conseiller-design. Commit.
5. Shared UI + layout + routes/screens per module (home, operations, entry sheet, stats, plus/*, conseils, onboarding, storage error screen). Guard against double submit; touch-action manipulation. Commit per group.
6. PWA (manifest, icons from v1, autoUpdate prompt), README update, remove `app/` + old tools, browser check (mobile, light/dark, offline after build/preview), final review, merge after user's go.
