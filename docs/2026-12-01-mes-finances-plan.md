# Mes Finances — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build « Mes Finances », an installable, offline, single-user personal finance web app (iPhone first) covering fast entry, accounts and transfers, budgets, recurring operations, savings goals, loans, statistics, backup and Excel export.

**Architecture:** Static PWA in plain HTML/CSS/JS ES modules, no build step and no dependency. Pure calculation modules (`app/js/logic/`) are unit-tested; a `Store` keeps all data in memory and writes through to IndexedDB through an injectable adapter; views are plain functions that rebuild DOM from the store on every change. A service worker caches the app shell for offline use.

**Tech Stack:** HTML5, CSS3, JavaScript ES2020 modules, IndexedDB, Service Worker, Web App Manifest, inline SVG charts. Tooling: Python 3.12 (static server, test runner driving headless Microsoft Edge, Pillow for icons, pywin32 for the Excel check). Git for history.

**Spec:** `docs/2026-12-01-mes-finances-design.md` (approved 2026-12-01). Read it before any task.

## Global Constraints

- No external library, no CDN, no network call except loading the app's own files. Node.js is not available: nothing may require a build step.
- Project root: `C:\Users\utilisateur\Downloads\Mes_Fichiers\MesFinances`. Published files live in `app/`; tests in `tests/`; tools in `tools/`.
- All UI text in French. Currency is FCFA only. Amounts are **positive integers**; maximum `999 999 999 999` (`MAX_AMOUNT`).
- Amount display: thousands separator U+202F, then U+00A0 before `FCFA` → `formatMoney(12500) === "12\u202f500\u00a0FCFA"`.
- Operation dates are local `YYYY-MM-DD` strings, months are `YYYY-MM`, the week starts on Monday (weekday 1 = lundi … 7 = dimanche).
- Every record has `id` (UUID string), `createdAt`, `updatedAt` (ISO timestamps).
- An operation date can be neither in the future nor before its account's `startDate`.
- Transfers, adjustments, debt movements and goal moves never count as expenses or income.
- Touch targets ≥ 44 px; form text ≥ 16 px; respect `env(safe-area-inset-*)`; dark mode follows the system unless the user forces a theme.
- Data never leaves the device except through a file the user explicitly saves.
- Commits: in French, ending with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Storage unavailable** (private browsing, quota, IndexedDB blocked): the app shows a clear French error screen, never a blank page. → test in Task 8 (`load rejects with StorageError`) and check in Task 11.
2. **Restoring a backup from a newer app version or a corrupt file**: refused with a message, current data untouched. → tests in Task 9.
3. **Editing a transfer's fee from 0 to a value and back to 0**: the linked fee expense is created and removed, balances stay right. → test in Task 8.
4. **A recurring rule pointing to an account archived since**: confirming it is refused with « Ce compte est archivé. », nothing is created. → test in Task 8.
5. **Keypad and validation abuse** (0, more than 12 digits, future date, date before account start): refused with the exact messages below, nothing saved. → tests in Tasks 2 and 3.

---

## File Map

```
MesFinances/
├── .gitignore
├── README.md
├── app/
│   ├── index.html                 shell, meta tags iOS, <main id="view">, <nav id="tabbar">
│   ├── manifest.webmanifest
│   ├── sw.js                      VERSION + ASSETS precache, cache-first
│   ├── icons/                     icon-180.png, icon-192.png, icon-512.png, icon-maskable-512.png
│   ├── css/app.css
│   └── js/
│       ├── version.js             APP_VERSION
│       ├── app.js                 bootstrap, router, re-render, SW registration, error screen
│       ├── logic/                 pure functions, no DOM, no storage
│       │   ├── money.js  dates.js  ids.js  validate.js  balances.js
│       │   ├── budgets.js  recurring.js  goals.js  debts.js  stats.js
│       ├── data/
│       │   ├── schema.js          SCHEMA_VERSION, STORES
│       │   ├── defaults.js        DEFAULT_CATEGORIES, ACCOUNT_TYPES
│       │   ├── memdb.js           in-memory adapter (tests)
│       │   ├── db.js              IndexedDB adapter
│       │   └── store.js           Store, ValidationError, StorageError
│       ├── io/
│       │   ├── backup.js  zip.js  xlsx.js  export.js
│       └── ui/
│           ├── dom.js  toast.js  sheet.js  keypad.js  charts.js
│           └── views/
│               ├── onboarding.js  entry.js  home.js  operations.js  stats.js  more.js
│               ├── accounts.js  categories.js  budgets.js  recurring.js  goals.js  debts.js
│               └── backup.js  settings.js  reminder.js
├── tests/
│   ├── index.html  runner.js  all.js  *.test.js  xlsx-sample.html
├── tools/
│   ├── serve.py  run_tests.py  make_icons.py  check_xlsx.py
└── docs/
```

---

### Task 1: Project skeleton and test bench

**Files:**
- Create: `.gitignore`, `tools/serve.py`, `tools/run_tests.py`, `tests/index.html`, `tests/runner.js`, `tests/all.js`, `tests/runner.test.js`

**Interfaces:**
- Produces (`tests/runner.js`): `test(name: string, fn: () => void|Promise<void>)`, `assertEqual(actual, expected, msg?)` (strict `===`), `assertDeepEqual(actual, expected, msg?)` (structural, Map-aware), `assertClose(actual, expected, eps = 1e-9)`, `assertThrows(fn, messageIncludes?)`, `assertRejects(asyncFn, messageIncludes?)`, `run({ grep }) → Promise<{ passed, failed, failures: {name, error}[] }>`. `run` writes `PASS <n> FAIL <m>` into `<pre id="summary">`, lists failures in `<ul id="failures">`, and when the URL has `report=1` POSTs the result JSON to `/__results`.
- Produces (`tools/serve.py`): `python tools/serve.py [port=8765]` serves the project root (resolved from `__file__`, independent of cwd) with `Cache-Control: no-store` and the `.webmanifest` MIME type.
- Produces (`tools/run_tests.py`): `python tools/run_tests.py [grep]` starts a server on a free port that also accepts `POST /__results`, launches `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe --headless=new --disable-gpu --no-first-run --user-data-dir=<temp dir> <url>?report=1&grep=<grep>`, waits up to 60 s for the POST, terminates Edge, prints the summary and every failure, exits 0 only if `failed == 0` and at least one test ran.
- `tests/all.js` imports every `*.test.js`; each later task appends its file there.

- [ ] **Step 1:** `git init` in the project root; check `git config user.name` / `user.email` exist (if not, stop and ask the user). Create `.gitignore` (`__pycache__/`, `*.pyc`, `tests/out/`).
- [ ] **Step 2: Write the runner's self-test** `tests/runner.test.js`:

```js
import { test, assertEqual, assertDeepEqual, assertThrows, assertRejects, assertClose } from './runner.js';
test('runner: assertEqual passes on equal values', () => assertEqual(2 + 2, 4));
test('runner: assertDeepEqual compares nested structures', () =>
  assertDeepEqual({ a: [1, { b: 'x' }], m: new Map([['k', 1]]) }, { a: [1, { b: 'x' }], m: new Map([['k', 1]]) }));
test('runner: assertThrows catches a failing assertEqual', () => assertThrows(() => assertEqual(1, 2)));
test('runner: assertThrows checks the message', () => assertThrows(() => { throw new Error('Ce compte est archivé.'); }, 'archivé'));
test('runner: assertRejects catches async errors', () => assertRejects(async () => { throw new Error('boom'); }, 'boom'));
test('runner: assertClose tolerates float noise', () => assertClose(0.1 + 0.2, 0.3));
```

- [ ] **Step 3:** Run `python tools/run_tests.py` → Expected: fails (runner not written yet / summary missing), exit code ≠ 0.
- [ ] **Step 4:** Implement `tests/runner.js`, `tests/index.html` (imports `./all.js`, reads `grep` from the query string, calls `run`), `tests/all.js`, `tools/serve.py`, `tools/run_tests.py`.
- [ ] **Step 5:** Run `python tools/run_tests.py` → Expected: `PASS 6 FAIL 0`, exit 0.
- [ ] **Step 6:** Temporarily add `test('canary', () => assertEqual(1, 2))`, run → Expected: `PASS 6 FAIL 1`, the failure printed, exit 1. Remove the canary.
- [ ] **Step 7: Commit** — `git add -A && git commit -m "chore: socle du projet et banc de test"`

---

### Task 2: Amounts, dates and identifiers

**Files:**
- Create: `app/js/logic/money.js`, `app/js/logic/dates.js`, `app/js/logic/ids.js`
- Test: `tests/money.test.js`, `tests/dates.test.js`, `tests/ids.test.js`

**Interfaces:**
- Produces (`money.js`): `MAX_AMOUNT = 999999999999`; `formatAmount(n: number) → string`; `formatMoney(n: number) → string`; `parseAmount(s: string) → number|null` (digits and spaces U+0020/U+00A0/U+202F only; anything else → `null`); `keypadPress(current: string, key: '0'…'9'|'000'|'back') → string` (no leading zero, max 12 digits — a key that would exceed leaves the value unchanged).
- Produces (`dates.js`): `today() → string`; `toISODate(d: Date) → string`; `parseISODate(s) → Date` (local midnight); `isValidISODate(s) → boolean`; `addDays(s, n) → string`; `daysBetween(a, b) → number`; `monthOf(s) → 'YYYY-MM'`; `daysInMonth(ym) → number`; `addMonths(ym, n) → string`; `monthDiff(a, b) → number`; `monthRange(ym) → {start, end}`; `weekdayOf(s) → 1..7`; `formatDateFr(s)`; `formatDateShort(s)`; `formatMonthFr(ym)`; `dateOfIso(isoTimestamp) → 'YYYY-MM-DD'` (local date).
- Produces (`ids.js`): `uuid() → string` (`crypto.randomUUID` with a `getRandomValues` fallback); `nowIso() → string`.

- [ ] **Step 1: Write the failing tests:**

```js
// money.test.js
assertEqual(formatAmount(0), '0');
assertEqual(formatAmount(12500), '12\u202f500');
assertEqual(formatAmount(1234567), '1\u202f234\u202f567');
assertEqual(formatAmount(-51000), '-51\u202f000');
assertEqual(formatMoney(12500), '12\u202f500\u00a0FCFA');
assertEqual(parseAmount('12 500'), 12500);
assertEqual(parseAmount('12\u202f500'), 12500);
assertEqual(parseAmount(''), null);
assertEqual(parseAmount('12,5'), null);
assertEqual(keypadPress('', '0'), '');
assertEqual(keypadPress('', '000'), '');
assertEqual(keypadPress('12', '000'), '12000');
assertEqual(keypadPress('125', 'back'), '12');
assertEqual(keypadPress('', 'back'), '');
assertEqual(keypadPress('999999999999', '1'), '999999999999');
assertEqual(keypadPress('9999999999', '000'), '9999999999');
// dates.test.js
assertEqual(toISODate(new Date(2026, 11, 1)), '2026-12-01');
assertEqual(addDays('2026-12-31', 1), '2027-01-01');
assertEqual(addDays('2024-03-01', -1), '2024-02-29');
assertEqual(daysBetween('2026-12-01', '2026-12-04'), 3);
assertEqual(monthOf('2026-12-01'), '2026-12');
assertEqual(daysInMonth('2026-02'), 28);  assertEqual(daysInMonth('2024-02'), 29);
assertEqual(addMonths('2026-12', 1), '2027-01');  assertEqual(addMonths('2026-01', -1), '2025-12');
assertEqual(monthDiff('2026-12', '2027-03'), 3);
assertDeepEqual(monthRange('2026-02'), { start: '2026-02-01', end: '2026-02-28' });
assertEqual(weekdayOf('2026-12-01'), 2);
assertEqual(weekdayOf('2026-11-30'), 1);
assertEqual(isValidISODate('2026-02-30'), false);
assertEqual(isValidISODate('2026-02-28'), true);
assertEqual(isValidISODate('abc'), false);
assertEqual(formatDateFr('2026-12-01'), 'mardi 1 décembre 2026');
assertEqual(formatDateShort('2026-11-01'), '01/11/2026');
assertEqual(formatMonthFr('2026-12'), 'décembre 2026');
// ids.test.js
assertTrue(/^[0-9a-f-]{36}$/.test(uuid())); assertTrue(uuid() !== uuid());
```

(Each group of lines lives in named `test(...)` blocks, e.g. `test('money: formatMoney adds FCFA', …)`. `assertTrue(x)` = `assertEqual(x, true)`; add it to the runner if convenient.)

- [ ] **Step 2:** Add the files to `tests/all.js`; run `python tools/run_tests.py money` (then `dates`, `ids`) → Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement the three modules. Formatting is done by hand (no `Intl`), so the output does not depend on the device.
- [ ] **Step 4:** Run `python tools/run_tests.py` → Expected: all PASS.
- [ ] **Step 5: Commit** — `feat: montants, dates et identifiants`

---

### Task 3: Balances and validation

**Files:**
- Create: `app/js/logic/balances.js`, `app/js/logic/validate.js`
- Test: `tests/balances.test.js`, `tests/validate.test.js`, `tests/fixtures.js`

**Interfaces:**
- Consumes: `dates.js`, `money.js` (`MAX_AMOUNT`).
- Transaction shape (spec §7): `{ id, type: 'expense'|'income'|'transfer'|'adjustment'|'debt', date, amount, accountId, toAccountId?, categoryId?, direction?: 'in'|'out', note?, linkedId?, debtId?, recurringId?, createdAt, updatedAt }`.
- Produces (`balances.js`): `txEffects(tx) → {accountId, delta}[]`; `accountBalances(accounts, transactions, asOf?: string) → Map<accountId, number>` (initial balance counted only if `startDate <= asOf`; transactions with `date <= asOf`); `totalBalance(accounts, transactions, { asOf, includeArchived = false } = {}) → number`; `periodTotals(transactions, start, end) → {income, expense, net}` (only `income` and `expense` types).
- Produces (`validate.js`): `validateTransaction(tx, { accountsById: Map, categoriesById: Map, today: string }) → string|null` (first error found, exact French copy below, or `null`).
- Produces (`tests/fixtures.js`): `fixtureAccounts()`, `fixtureCategories()`, `fixtureTransactions()`, reused by Tasks 4–10.

Fixture (`tests/fixtures.js`):
- Accounts: `A` « Espèces » cash, initial 10 000, start `2026-11-01`; `B` « Orange Money » mobile, initial 50 000, start `2026-11-01`; `C` « Ancienne banque » bank, initial 0, start `2026-11-01`, archived.
- Categories: `food` Alimentation (expense), `fuel` Transport & carburant (expense), `fees` Frais (expense, `system: 'fees'`), `salary` Salaire (income).
- Transactions: `t1` expense A 2 000 food `2026-11-02`; `t2` income B 100 000 salary `2026-11-05`; `t3` transfer B→A 30 000 `2026-11-10` `linkedId: 't4'`; `t4` expense B 500 fees `2026-11-10` `linkedId: 't3'`; `t5` adjustment A in 1 000 `2026-11-15`; `t6` debt A out 5 000 `2026-11-20` `debtId: 'd1'`; `t7` debt A in 2 000 `2026-12-01` `debtId: 'd1'`.

- [ ] **Step 1: Write the failing tests:**

```js
const accounts = fixtureAccounts(), txs = fixtureTransactions();
assertDeepEqual(txEffects(txs.find(t => t.id === 't3')), [{ accountId: 'B', delta: -30000 }, { accountId: 'A', delta: 30000 }]);
const bal = accountBalances(accounts, txs);
assertEqual(bal.get('A'), 36000);  assertEqual(bal.get('B'), 119500);
assertEqual(totalBalance(accounts, txs), 155500);
assertEqual(accountBalances(accounts, txs, '2026-11-30').get('A'), 34000);
assertEqual(accountBalances(accounts, [], '2026-10-31').get('A'), 0);
assertDeepEqual(periodTotals(txs, '2026-11-01', '2026-11-30'), { income: 100000, expense: 2500, net: 97500 });
assertDeepEqual(periodTotals(txs, '2026-12-01', '2026-12-31'), { income: 0, expense: 0, net: 0 });
// validate.test.js — ctx = { accountsById, categoriesById, today: '2026-12-01' }
const ok = { type: 'expense', date: '2026-12-01', amount: 2500, accountId: 'A', categoryId: 'food' };
assertEqual(validateTransaction(ok, ctx), null);
assertEqual(validateTransaction({ ...ok, amount: 0 }, ctx), 'Saisissez un montant supérieur à zéro.');
assertEqual(validateTransaction({ ...ok, amount: 12.5 }, ctx), 'Saisissez un montant supérieur à zéro.');
assertEqual(validateTransaction({ ...ok, amount: 1e12 }, ctx), 'Montant trop élevé.');
assertEqual(validateTransaction({ ...ok, date: '2026-12-02' }, ctx), 'La date ne peut pas être dans le futur.');
assertEqual(validateTransaction({ ...ok, date: '2026-10-31' }, ctx),
  'Cette date est antérieure au début du suivi du compte « Espèces » (01/11/2026).');
assertEqual(validateTransaction({ ...ok, accountId: undefined }, ctx), 'Choisissez un compte.');
assertEqual(validateTransaction({ ...ok, accountId: 'C' }, ctx), 'Ce compte est archivé.');
assertEqual(validateTransaction({ ...ok, categoryId: 'salary' }, ctx), 'Choisissez une catégorie de dépense.');
assertEqual(validateTransaction({ ...ok, type: 'income', categoryId: 'food' }, ctx), "Choisissez une catégorie d'entrée.");
assertEqual(validateTransaction({ type: 'transfer', date: '2026-12-01', amount: 100, accountId: 'A', toAccountId: 'A' }, ctx),
  'Choisissez deux comptes différents.');
assertEqual(validateTransaction({ ...ok, date: '2026-13-01' }, ctx), 'Date invalide.');
```

Check order in `validateTransaction`: amount → date validity → future → account present → archived → start date (both accounts for a transfer) → transfer accounts differ → category kind (expense/income only) → `direction` present for adjustment/debt (`'Sens du mouvement manquant.'`).

- [ ] **Step 2:** Run `python tools/run_tests.py balances` and `validate` → FAIL.
- [ ] **Step 3:** Implement both modules.
- [ ] **Step 4:** Run `python tools/run_tests.py` → all PASS.
- [ ] **Step 5: Commit** — `feat: calcul des soldes et validation des opérations`

---

### Task 4: Budgets

**Files:** Create `app/js/logic/budgets.js`; Test `tests/budgets.test.js`

**Interfaces:**
- Budget record: `{ id, categoryId, month: 'YYYY-MM', amount }` — effective from `month` onwards; `amount: 0` ends the budget.
- Produces: `budgetFor(budgets, categoryId, ym) → number`; `monthPace(ym, today) → number` (past month 1, future 0, current `day / daysInMonth`); `budgetStatus({ budgets, categories, transactions, ym, today }) → { categoryId, budget, spent, remaining, ratio, level: 'ok'|'warn'|'over', pace }[]` for non-archived expense categories with `budget > 0`, sorted by `ratio` descending; `level`: `ratio < 0.8` → `ok`, `0.8 ≤ ratio ≤ 1` → `warn`, `> 1` → `over`; `budgetAlerts(args) → same items with level !== 'ok'`.

- [ ] **Step 1: Write the failing tests:**

```js
const budgets = [{ categoryId: 'food', month: '2026-10', amount: 50000 }, { categoryId: 'food', month: '2026-12', amount: 60000 },
                 { categoryId: 'fuel', month: '2026-11', amount: 40000 }];
assertEqual(budgetFor(budgets, 'food', '2026-09'), 0);
assertEqual(budgetFor(budgets, 'food', '2026-11'), 50000);
assertEqual(budgetFor(budgets, 'food', '2027-03'), 60000);
assertClose(monthPace('2026-12', '2026-12-15'), 15 / 31);
assertEqual(monthPace('2026-11', '2026-12-15'), 1);  assertEqual(monthPace('2027-01', '2026-12-15'), 0);
// December expenses: food 30 000 + 18 000, fuel 45 000, salary income 200 000 (ignored)
const st = budgetStatus({ budgets, categories, transactions: dec, ym: '2026-12', today: '2026-12-15' });
assertDeepEqual(st.map(s => [s.categoryId, s.spent, s.remaining, s.level]), [['fuel', 45000, -5000, 'over'], ['food', 48000, 12000, 'warn']]);
assertDeepEqual(budgetAlerts({ ... }).length, 2);
// boundaries: spent 47 400 / 60 000 (0.79) → 'ok'; spent 60 000 / 60 000 → 'warn'
```

- [ ] **Step 2:** Run `python tools/run_tests.py budgets` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Commit** — `feat: budgets mensuels par catégorie`

---

### Task 5: Recurring operations

**Files:** Create `app/js/logic/recurring.js`; Test `tests/recurring.test.js`

**Interfaces:**
- Rule record (spec §7): `{ id, type, amount, accountId, toAccountId?, categoryId?, note?, freq: 'monthly'|'weekly'|'yearly', day?, weekday?, month?, startDate, endDate?, lastHandledDate?, active }`.
- Produces: `occurrencesBetween(rule, afterExclusive, untilInclusive) → string[]` (monthly: day clamped to the month length; weekly: `weekday` 1–7; yearly: `month` 1–12 + `day`, 29 Feb → 28 Feb in non-leap years; always within `[startDate, endDate]`); `dueOccurrences(rule, today) → string[]` (`[]` if `!active`; after = `lastHandledDate ?? addDays(startDate, -1)`); `pendingList(rules, today) → { ruleId, date, count }[]` (oldest due date per rule, sorted by date); `describeRule(rule) → string`.

- [ ] **Step 1: Write the failing tests:**

```js
const m31 = { freq: 'monthly', day: 31, startDate: '2026-01-15', active: true };
assertDeepEqual(occurrencesBetween(m31, '2026-01-31', '2026-04-30'), ['2026-02-28', '2026-03-31', '2026-04-30']);
const mon = { freq: 'weekly', weekday: 1, startDate: '2026-11-01', active: true };
assertDeepEqual(occurrencesBetween(mon, '2026-11-30', '2026-12-14'), ['2026-12-07', '2026-12-14']);
const feb29 = { freq: 'yearly', month: 2, day: 29, startDate: '2024-01-01', active: true };
assertDeepEqual(occurrencesBetween(feb29, '2024-12-31', '2028-12-31'), ['2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
const rent = { id: 'r1', freq: 'monthly', day: 5, startDate: '2026-09-01', endDate: '2026-11-30', active: true };
assertDeepEqual(dueOccurrences(rent, '2026-12-10'), ['2026-09-05', '2026-10-05', '2026-11-05']);
assertDeepEqual(dueOccurrences({ ...rent, endDate: undefined, startDate: '2026-11-10' }, '2026-12-10'), ['2026-12-05']);
assertDeepEqual(dueOccurrences({ ...rent, endDate: undefined, lastHandledDate: '2026-10-05' }, '2026-12-10'), ['2026-11-05', '2026-12-05']);
assertDeepEqual(dueOccurrences({ ...rent, active: false }, '2026-12-10'), []);
assertDeepEqual(pendingList([rent, { ...mon, id: 'r2' }], '2026-12-10'),
  [{ ruleId: 'r2', date: '2026-11-02', count: 6 }, { ruleId: 'r1', date: '2026-09-05', count: 3 }].sort((a, b) => a.date.localeCompare(b.date)));
assertEqual(describeRule({ freq: 'monthly', day: 5 }), 'Tous les mois, le 5');
assertEqual(describeRule({ freq: 'monthly', day: 1 }), 'Tous les mois, le 1er');
assertEqual(describeRule({ freq: 'weekly', weekday: 1 }), 'Toutes les semaines, le lundi');
assertEqual(describeRule({ freq: 'yearly', month: 3, day: 15 }), 'Tous les ans, le 15 mars');
```

- [ ] **Step 2:** Run `python tools/run_tests.py recurring` → FAIL.
- [ ] **Step 3:** Implement (iterate month by month / week by week from `max(after+1, startDate)`; never loop day by day over years).
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Commit** — `feat: règles des opérations récurrentes`

---

### Task 6: Savings goals and loans

**Files:** Create `app/js/logic/goals.js`, `app/js/logic/debts.js`; Test `tests/goals.test.js`, `tests/debts.test.js`

**Interfaces:**
- Goal `{ id, name, emoji, target, deadline?, archived, achievedAt? }`; goal move `{ id, goalId, amount, direction: 'in'|'out', date, note? }`.
- Debt `{ id, direction: 'lent'|'borrowed', person, amount, date, dueDate?, note?, accountId?, affectsAccounts, closedAt? }`. Its account movements are transactions `type: 'debt'` with `debtId`; the opening one goes `out` for `lent`, `in` for `borrowed`; repayments go the other way.
- Produces (`goals.js`): `goalSaved(goalId, goalMoves) → number`; `reservedTotal(goals, goalMoves) → number` (non-archived goals only); `goalProgress(goal, goalMoves, today) → { saved, remaining, ratio, achieved, monthsLeft, monthlyNeeded, overdue }` — `remaining = max(0, target − saved)`, `ratio = min(1, saved / target)`, no deadline → `monthsLeft = monthlyNeeded = null`, deadline month passed → `monthsLeft = 0`, `monthlyNeeded = remaining`, `overdue = true`; otherwise `monthsLeft = monthDiff(monthOf(today), monthOf(deadline)) + 1` and `monthlyNeeded = ceil(remaining / monthsLeft)`; achieved → `monthlyNeeded = 0`.
- Produces (`debts.js`): `repaymentDirection(debt) → 'in'|'out'`; `openingDirection(debt)`; `debtStatus(debt, transactions, today) → { repaid, remaining, closed, overdue }`; `debtSummary(debts, transactions) → { owedToMe, iOwe }` (sum of `remaining` of open debts).

- [ ] **Step 1: Write the failing tests:**

```js
const g1 = { id: 'g1', target: 300000, deadline: '2027-05-31', archived: false };
const moves = [{ goalId: 'g1', amount: 100000, direction: 'in' }, { goalId: 'g1', amount: 80000, direction: 'in' },
               { goalId: 'g1', amount: 30000, direction: 'out' }, { goalId: 'g2', amount: 9000, direction: 'in' }];
assertEqual(goalSaved('g1', moves), 150000);
assertDeepEqual(goalProgress(g1, moves, '2026-12-01'),
  { saved: 150000, remaining: 150000, ratio: 0.5, achieved: false, monthsLeft: 6, monthlyNeeded: 25000, overdue: false });
assertEqual(goalProgress({ ...g1, deadline: undefined }, moves, '2026-12-01').monthlyNeeded, null);
assertDeepEqual(pick(goalProgress({ ...g1, deadline: '2026-11-30' }, moves, '2026-12-01'), ['monthsLeft', 'monthlyNeeded', 'overdue']),
  { monthsLeft: 0, monthlyNeeded: 150000, overdue: true });
assertEqual(goalProgress({ ...g1, target: 250000, deadline: '2027-02-28' }, moves, '2026-12-01').monthlyNeeded, 33334);
assertDeepEqual(pick(goalProgress({ ...g1, target: 100000 }, moves, '2026-12-01'), ['remaining', 'ratio', 'achieved', 'monthlyNeeded']),
  { remaining: 0, ratio: 1, achieved: true, monthlyNeeded: 0 });
assertEqual(reservedTotal([g1, { id: 'g2', archived: true }], moves), 150000);
// debts
const d1 = { id: 'd1', direction: 'lent', amount: 50000, date: '2026-11-01', dueDate: '2026-11-30', affectsAccounts: true };
const d2 = { id: 'd2', direction: 'borrowed', amount: 100000, date: '2026-11-01', affectsAccounts: false };
const dtx = [{ type: 'debt', debtId: 'd1', direction: 'out', amount: 50000 }, { type: 'debt', debtId: 'd1', direction: 'in', amount: 20000 },
             { type: 'debt', debtId: 'd1', direction: 'in', amount: 10000 }, { type: 'debt', debtId: 'd2', direction: 'out', amount: 100000 }];
assertDeepEqual(debtStatus(d1, dtx, '2026-12-01'), { repaid: 30000, remaining: 20000, closed: false, overdue: true });
assertDeepEqual(debtStatus(d2, dtx, '2026-12-01'), { repaid: 100000, remaining: 0, closed: true, overdue: false });
assertDeepEqual(debtSummary([d1, d2], dtx), { owedToMe: 20000, iOwe: 0 });
assertEqual(repaymentDirection(d1), 'in');  assertEqual(repaymentDirection(d2), 'out');
```

(`pick` is a small test helper in `tests/fixtures.js`.)

- [ ] **Step 2:** Run `python tools/run_tests.py goals` / `debts` → FAIL.
- [ ] **Step 3:** Implement both modules.
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Commit** — `feat: objectifs d'épargne et prêts/emprunts`

---

### Task 7: Statistics

**Files:** Create `app/js/logic/stats.js`; Test `tests/stats.test.js`

**Interfaces:**
- Consumes: `balances.js` (`totalBalance`), `dates.js`.
- Produces: `expenseByCategory(transactions, ym) → { categoryId, amount, share }[]` (desc by amount); `categoryAverage(transactions, categoryId, ym, n = 3) → number` (rounded mean of the `n` months before `ym`, empty months count as 0); `monthlySeries(transactions, endYm, n = 12) → { ym, income, expense, net }[]` (oldest first); `balanceSeries(accounts, transactions, endYm, today, n = 12) → { ym, balance }[]` (balance at `min(month end, today)`, archived accounts included); `topCategories(transactions, kind: 'expense'|'income', categoriesById, today, n = 8, days = 90) → categoryId[]` (count desc, tie → most recent use); `lastEntryDate(transactions) → string|null` (latest `dateOfIso(createdAt)`).

- [ ] **Step 1: Write the failing tests:**

```js
// Dec: food 30 000, fuel 10 000, one transfer, one income → ignored
assertDeepEqual(expenseByCategory(dec, '2026-12'), [{ categoryId: 'food', amount: 30000, share: 0.75 }, { categoryId: 'fuel', amount: 10000, share: 0.25 }]);
// food: Sep 30 000, Oct none, Nov 60 000
assertEqual(categoryAverage(hist, 'food', '2026-12'), 30000);
assertDeepEqual(monthlySeries(fixtureTransactions(), '2026-12', 2).map(m => [m.ym, m.income, m.expense]),
  [['2026-11', 100000, 2500], ['2026-12', 0, 0]]);
assertDeepEqual(balanceSeries(fixtureAccounts(), fixtureTransactions(), '2026-12', '2026-12-01', 2),
  [{ ym: '2026-11', balance: 153500 }, { ym: '2026-12', balance: 155500 }]);
// 3× fuel, 2× food (food used more recently), 1× food 120 days ago (outside window)
assertDeepEqual(topCategories(usage, 'expense', categoriesById, '2026-12-01', 2), ['fuel', 'food']);
assertEqual(lastEntryDate([]), null);
assertEqual(lastEntryDate([{ createdAt: '2026-11-03T10:00:00' }, { createdAt: '2026-11-28T09:00:00' }]), '2026-11-28');
```

- [ ] **Step 2:** Run `python tools/run_tests.py stats` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Commit** — `feat: statistiques`

---

### Task 8: Data layer — schema, adapters, Store

**Files:**
- Create: `app/js/data/schema.js`, `app/js/data/defaults.js`, `app/js/data/memdb.js`, `app/js/data/db.js`, `app/js/data/store.js`
- Test: `tests/store.test.js`, `tests/db.test.js`

**Interfaces:**
- `schema.js`: `SCHEMA_VERSION = 1`; `STORES = ['accounts', 'categories', 'transactions', 'budgets', 'recurring', 'goals', 'goalMoves', 'debts']` (+ `meta`, key–value).
- `defaults.js`: `ACCOUNT_TYPES = [{ value: 'cash', label: 'Espèces', emoji: '💵' }, { value: 'mobile', label: 'Mobile Money', emoji: '📲' }, { value: 'bank', label: 'Banque', emoji: '🏦' }, { value: 'other', label: 'Autre', emoji: '👛' }]`; `DEFAULT_CATEGORIES` = the 13 expense + 5 income categories of spec §5.4 (names and emojis verbatim, `Frais` has `system: 'fees'`), each with a color.
- Adapter contract (both `memdb.js` and `db.js`): `open() → Promise`, `getAll(store) → Promise<obj[]>`, `put(store, obj)`, `delete(store, id)`, `getMeta() → Promise<object>`, `setMeta(key, value)`, `replaceAll(dataByStore, meta)`, `clearAll()`. `createMemAdapter(seed?)` keeps data across `Store` instances that share it. `createIdbAdapter(name = 'mes-finances')` runs migrations by `SCHEMA_VERSION` (v1: one object store per `STORES` entry, keyPath `id`, plus `meta` keyPath `key`).
- `store.js` produces:
  - `class ValidationError extends Error`, `class StorageError extends Error`.
  - `class Store { constructor(adapter, { today = dates.today } = {}) }` with `state = { accounts, categories, transactions, budgets, recurring, goals, goalMoves, debts, meta }`, `load()` (wraps adapter failures in `StorageError('Impossible d\'accéder au stockage de l\'appareil.')`), `subscribe(fn) → unsubscribe` (called after every mutation), `ensureDefaults()` (adds `DEFAULT_CATEGORIES` when there are no categories), `saveMeta(key, value)`, `upsert(storeName, obj) → obj`, `remove(storeName, id)`, getters `accountsById`, `categoriesById`, `feesCategoryId`.
  - Domain methods (each validates, throws `ValidationError` with the French copy, writes through, then notifies): `addTransaction(input) → tx`, `updateTransaction(id, patch) → tx`, `deleteTransaction(id)` (also deletes `linkedId`), `addTransfer({ fromId, toId, amount, fee = 0, date, note }) → { transfer, feeTx }`, `updateTransfer(id, sameShape)` (creates/updates/deletes the fee expense), `adjustBalance(accountId, realBalance, date) → tx|null`, `archiveAccount(id)` (`'Le solde du compte doit être à zéro pour l\'archiver.'`), `setBudget(categoryId, ym, amount)` (one record per category and month), `confirmOccurrence(ruleId, date, amount) → tx|{transfer}`, `skipOccurrence(ruleId, date)` (both require `date` to be the oldest due date: `'Traitez d\'abord l\'échéance la plus ancienne.'`, and set `lastHandledDate = date`), `addGoalMove(goalId, direction, amount, date, note)` (`'Vous ne pouvez pas retirer plus que le montant mis de côté.'`), `closeGoal(id)`, `createDebt(input) → debt` (opening transaction only when `affectsAccounts`), `addRepayment(debtId, { amount, date, accountId, note }) → tx` (`'Le remboursement dépasse le reste dû.'`; sets `closedAt` when fully repaid), `deleteDebt(id)` (with its transactions), `replaceAll(data)`, `wipe()`.

- [ ] **Step 1: Write the failing tests** (`store.test.js`, each with a fresh `createMemAdapter()`, `today: () => '2026-12-01'`, seeded with the fixture accounts and categories):

```js
await store.ensureDefaults(); await store.ensureDefaults();      // on an empty store
assertEqual(store.state.categories.length, 18);
await assertRejects(() => store.addTransaction({ type: 'expense', amount: 0, date: '2026-12-01', accountId: 'A', categoryId: 'food' }),
  'Saisissez un montant supérieur à zéro.');
assertEqual(store.state.transactions.length, 0);
const { transfer, feeTx } = await store.addTransfer({ fromId: 'B', toId: 'A', amount: 50000, fee: 1000, date: '2026-12-01' });
assertEqual(feeTx.categoryId, 'fees'); assertEqual(feeTx.accountId, 'B');
assertEqual(transfer.linkedId, feeTx.id); assertEqual(feeTx.linkedId, transfer.id);
assertEqual(accountBalances(store.state.accounts, store.state.transactions).get('B'), -1000);   // 50 000 − 51 000
await store.updateTransfer(transfer.id, { fromId: 'B', toId: 'A', amount: 50000, fee: 0, date: '2026-12-01' });
assertEqual(store.state.transactions.length, 1);                                               // fee removed
await store.updateTransfer(transfer.id, { fromId: 'B', toId: 'A', amount: 50000, fee: 500, date: '2026-12-01' });
assertEqual(store.state.transactions.length, 2);                                               // fee re-created
await store.deleteTransaction(transfer.id);  assertEqual(store.state.transactions.length, 0);
const adj = await store.adjustBalance('A', 9000, '2026-12-01');
assertDeepEqual([adj.type, adj.direction, adj.amount], ['adjustment', 'out', 1000]);
assertEqual(await store.adjustBalance('A', 9000, '2026-12-01'), null);
await assertRejects(() => store.archiveAccount('A'), 'Le solde du compte doit être à zéro');
await store.setBudget('food', '2026-12', 50000); await store.setBudget('food', '2026-12', 60000);
assertEqual(store.state.budgets.length, 1); assertEqual(store.state.budgets[0].amount, 60000);
// recurring rule r1: monthly day 5, start 2026-10-01, expense A food 75 000
await assertRejects(() => store.confirmOccurrence('r1', '2026-11-05', 75000), "Traitez d'abord l'échéance la plus ancienne.");
const rtx = await store.confirmOccurrence('r1', '2026-10-05', 80000);
assertDeepEqual([rtx.amount, rtx.recurringId, rtx.date], [80000, 'r1', '2026-10-05']);
await store.skipOccurrence('r1', '2026-11-05');
assertEqual(store.state.recurring[0].lastHandledDate, '2026-11-05');
// Review Focus 4: rule r2 points to archived account C
await assertRejects(() => store.confirmOccurrence('r2', '2026-11-05', 1000), 'Ce compte est archivé.');
// goals and debts
await store.addGoalMove('g1', 'in', 20000, '2026-12-01');
await assertRejects(() => store.addGoalMove('g1', 'out', 30000, '2026-12-01'), 'Vous ne pouvez pas retirer plus');
const d = await store.createDebt({ direction: 'lent', person: 'Paul', amount: 5000, date: '2026-12-01', accountId: 'A', affectsAccounts: true });
assertEqual(store.state.transactions.filter(t => t.debtId === d.id).length, 1);
await assertRejects(() => store.addRepayment(d.id, { amount: 6000, date: '2026-12-01', accountId: 'A' }), 'Le remboursement dépasse le reste dû.');
await store.addRepayment(d.id, { amount: 5000, date: '2026-12-01', accountId: 'A' });
assertTrue(!!store.state.debts.find(x => x.id === d.id).closedAt);
await store.deleteDebt(d.id); assertEqual(store.state.transactions.filter(t => t.debtId === d.id).length, 0);
// persistence through the adapter, notifications, restore, wipe
const again = new Store(adapter); await again.load(); assertDeepEqual(again.state.budgets, store.state.budgets);
let calls = 0; store.subscribe(() => calls++); await store.setBudget('fuel', '2026-12', 1); assertEqual(calls, 1);
await store.wipe(); assertEqual(store.state.transactions.length + store.state.accounts.length, 0);
// Review Focus 1
const broken = new Store({ open: async () => { throw new Error('blocked'); } });
await assertRejects(() => broken.load(), "Impossible d'accéder au stockage de l'appareil.");
```

`db.test.js` (real IndexedDB, database `mes-finances-test`, deleted in a final step): `put` then `getAll` returns the object; `delete` removes it; `setMeta`/`getMeta` round-trip; `replaceAll` replaces every store; a `Store` on this adapter reloads its data after `load()`.

- [ ] **Step 2:** Run `python tools/run_tests.py store` and `db` → FAIL.
- [ ] **Step 3:** Implement `schema.js`, `defaults.js`, `memdb.js`, `db.js`, `store.js`. `Store` builds the validation context from its own state and `today()`; it never mutates state before the adapter write succeeded.
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Commit** — `feat: couche de données (IndexedDB, Store)`

---

### Task 9: JSON backup and restore

**Files:** Create `app/js/io/backup.js`; Test `tests/backup.test.js`

**Interfaces:**
- Consumes: `SCHEMA_VERSION`, `STORES`, `Store.replaceAll`.
- Produces: `buildBackup(state, nowIso) → { app: 'mes-finances', schemaVersion, exportedAt, data: { <each STORES entry>, settings } }`; `validateBackup(obj) → { ok: true, data, summary: { exportedAt, accounts, transactions } } | { ok: false, error }`; `parseBackupText(text) → same`; `backupFileName(today) → string`.

- [ ] **Step 1: Write the failing tests:**

```js
const b = buildBackup(state, '2026-12-01T20:00:00.000Z');
const back = parseBackupText(JSON.stringify(b));
assertTrue(back.ok); assertDeepEqual(back.data.transactions, state.transactions);
assertDeepEqual(back.summary, { exportedAt: '2026-12-01T20:00:00.000Z', accounts: 3, transactions: 7 });
assertEqual(parseBackupText('pas du json').error, "Fichier illisible : ce n'est pas un fichier de sauvegarde valide.");
assertEqual(validateBackup({}).error, "Ce fichier n'est pas une sauvegarde de Mes Finances.");
assertEqual(validateBackup({ ...b, schemaVersion: SCHEMA_VERSION + 1 }).error,
  "Cette sauvegarde vient d'une version plus récente de l'application. Mettez l'application à jour puis réessayez.");
const bad = structuredClone(b); bad.data.transactions[0].accountId = 'inconnu';
assertEqual(validateBackup(bad).error, 'Sauvegarde endommagée : une opération fait référence à un compte inconnu.');
const bad2 = structuredClone(b); bad2.data.transactions[0].amount = -5;
assertEqual(validateBackup(bad2).error, 'Sauvegarde endommagée : montant invalide.');
assertEqual(backupFileName('2026-12-01'), 'mes-finances-sauvegarde-2026-12-01.json');
// Review Focus 2: an invalid file never reaches the store
const before = structuredClone(store.state.transactions);
const r = parseBackupText(JSON.stringify(bad)); if (r.ok) await store.replaceAll(r.data);
assertDeepEqual(store.state.transactions, before);
```

- [ ] **Step 2:** Run `python tools/run_tests.py backup` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Commit** — `feat: sauvegarde et restauration JSON`

---

### Task 10: Excel export

**Files:**
- Create: `app/js/io/zip.js`, `app/js/io/xlsx.js`, `app/js/io/export.js`, `tests/xlsx-sample.html`, `tools/check_xlsx.py`
- Test: `tests/xlsx.test.js`

**Interfaces:**
- `zip.js`: `crc32(bytes: Uint8Array) → number` (unsigned); `zipStore(files: { name, data: Uint8Array }[], date = new Date()) → Uint8Array` (method 0 "stored", UTF-8 flag bit 11, local headers + central directory + end record).
- `xlsx.js`: `excelSerial(isoDate) → number` (days since 1899-12-30); `buildXlsx(sheets: { name, columns: { header, type: 'text'|'number'|'date', width? }[], rows: any[][] }[]) → Uint8Array`. Text as inline strings (`t="inlineStr"`, no sharedStrings), XML-escaped; styles: 0 normal, 1 bold header, 2 date (`numFmtId 14`), 3 integer with thousands (`numFmtId 3`); header row frozen.
- `export.js`: `workbookSheets(state, period: null | { from, to }, { budgetMonth }) → sheets` — sheets in this order: `Opérations` (Date, Type, Montant, Compte, Vers compte, Catégorie, Note — `Montant` is signed from the account's point of view: expense −, income +, transfer + with both accounts named, adjustment/debt by direction; types labelled Dépense, Entrée, Transfert, Ajustement, Prêt/emprunt), `Comptes` (Compte, Type, Solde), `Budgets` (Catégorie, Budget, Dépensé, Reste), `Objectifs` (Objectif, Cible, Mis de côté, Reste, Échéance), `Prêts et emprunts` (Sens, Personne, Montant, Remboursé, Reste, Échéance). `saveFile(blob, fileName) → Promise` — `navigator.share({ files })` when `navigator.canShare` accepts the file, else a temporary `<a download>`; a share cancelled by the user (`AbortError`) is not an error.

- [ ] **Step 1: Write the failing tests:**

```js
assertEqual(crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
const z = zipStore([{ name: 'a.txt', data: new TextEncoder().encode('hello') }]);
assertDeepEqual([...z.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
assertDeepEqual([...z.slice(z.length - 22, z.length - 18)], [0x50, 0x4b, 0x05, 0x06]);
assertEqual(excelSerial('2026-12-01'), 46357);  assertEqual(excelSerial('2024-01-01'), 45292);
const x = buildXlsx([{ name: 'Test', columns: [{ header: 'Note', type: 'text' }], rows: [['R&D <x>']] }]);
assertDeepEqual(listZipNames(x).sort(), ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml']);
assertTrue(readZipText(x, 'xl/worksheets/sheet1.xml').includes('R&amp;D &lt;x&gt;'));
const sheets = workbookSheets(fixtureState(), null, { budgetMonth: '2026-12' });
assertDeepEqual(sheets.map(s => s.name), ['Opérations', 'Comptes', 'Budgets', 'Objectifs', 'Prêts et emprunts']);
assertEqual(sheets[0].rows.length, 7);
assertDeepEqual(sheets[0].rows[0], ['2026-11-02', 'Dépense', -2000, 'Espèces', '', 'Alimentation', '']);
```

(`listZipNames`, `readZipText` are test helpers reading the central directory of a stored zip — in `tests/fixtures.js`.)

- [ ] **Step 2:** Run `python tools/run_tests.py xlsx` → FAIL.
- [ ] **Step 3:** Implement the three modules.
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Real Excel check.** `tests/xlsx-sample.html` builds the fixture workbook and POSTs it (base64) to `/__results`; `python tools/check_xlsx.py` serves the project, drives headless Edge to that page, writes `tests/out/sample.xlsx`, opens it with Excel COM (`Visible = False`, `DisplayAlerts = False`, `Quit()` in `finally`), and prints the sheet names, `Opérations!A2` and `Opérations!C2`. Expected: the 5 sheet names, a date `02/11/2026`, `-2000`, and no Excel repair prompt (the open would raise).
- [ ] **Step 6: Commit** — `feat: export Excel (.xlsx) sans bibliothèque`

---

### Task 11: Application shell — HTML, CSS, routing, offline, icons

**Files:**
- Create: `app/index.html`, `app/css/app.css`, `app/js/version.js`, `app/js/app.js`, `app/js/ui/dom.js`, `app/js/ui/toast.js`, `app/js/ui/sheet.js`, `app/manifest.webmanifest`, `app/sw.js`, `tools/make_icons.py`, `app/icons/*`
- Modify: `tools/run_tests.py` (asset check)
- Test: `tests/dom.test.js`

**Interfaces:**
- `version.js`: `APP_VERSION = '1.0.0'`. `sw.js`: `const VERSION = '1.0.0'`, `ASSETS = [...]` (every file under `app/`), cache name `mes-finances-<VERSION>`, cache-first for same-origin GET, old caches deleted on activate, `message 'skipWaiting'` handled.
- `dom.js`: `h(tag, props?, ...children) → HTMLElement` (props: `class`, `style`, `dataset`, `on<Event>` listeners, other keys as attributes; children: strings, nodes, arrays, `null`/`false` skipped); `clear(el)`.
- `toast.js`: `showToast(message, { actionLabel?, onAction?, duration = 5000 } = {})`.
- `sheet.js`: `openSheet({ title, content: HTMLElement, onClose? }) → { close() }` — bottom sheet with backdrop, close button, Escape key.
- `app.js`: creates `Store(createIdbAdapter())`, `load()`, `ensureDefaults()`, requests `navigator.storage.persist()` once, applies `meta.settings.theme` (`auto|light|dark` → `document.documentElement.dataset.theme`), registers `sw.js`, shows « Mise à jour disponible » toast with « Recharger » when a waiting worker exists. Routes (hash): `#/accueil` (default), `#/operations`, `#/stats`, `#/plus`, `#/plus/comptes`, `#/plus/categories`, `#/plus/budgets`, `#/plus/recurrentes`, `#/plus/objectifs`, `#/plus/prets`, `#/plus/sauvegarde`, `#/plus/reglages`, `#/plus/rappel`. Each view module exports `render(ctx) → HTMLElement` with `ctx = { store, navigate(hash), openEntry(options?), today() }`; the current view re-renders on `hashchange` and on every store notification (scroll position kept). Shows the onboarding view while `meta.onboardingDone !== true`. On `StorageError`, renders a full-screen message (title « Stockage indisponible », text explaining private browsing / storage settings) instead of the app. The tab bar: Accueil, Opérations, [+] (calls `openEntry()`), Statistiques, Plus. Until Tasks 12–18 exist, routes render a placeholder.
- `index.html`: `viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-touch-icon` (180), `theme-color` light/dark, manifest link, `<main id="view">`, `<nav id="tabbar">`.
- `manifest.webmanifest`: name « Mes Finances », short_name « Finances », `start_url: "./"`, `scope: "./"`, `display: "standalone"`, `lang: "fr"`, icons 192/512/maskable.
- `tools/make_icons.py`: Pillow draws the icon (rounded square, app color, white « F » or coin glyph) at 180, 192, 512 and maskable 512 (safe zone 80 %).
- `run_tests.py` asset check: before launching Edge, fail if a file under `app/` (other than `sw.js`) is missing from `ASSETS`, or if `VERSION` in `sw.js` ≠ `APP_VERSION`.

- [ ] **Step 1: Write the failing test** `tests/dom.test.js`:

```js
let clicked = 0;
const el = h('button', { class: 'btn primary', 'aria-label': 'Valider', onClick: () => clicked++ }, 'Valider', null, [' ', h('span', {}, '✓')]);
assertEqual(el.className, 'btn primary'); assertEqual(el.getAttribute('aria-label'), 'Valider');
assertEqual(el.textContent, 'Valider ✓'); el.click(); assertEqual(clicked, 1);
```

- [ ] **Step 2:** Run `python tools/run_tests.py dom` → FAIL.
- [ ] **Step 3:** Implement the shell files, generate the icons with `python tools/make_icons.py`, update `run_tests.py`.
- [ ] **Step 4:** Run `python tools/run_tests.py` → all PASS (including the asset check).
- [ ] **Step 5: Verify in the browser pane** (server: `python tools/serve.py 8765`, URL `http://localhost:8765/app/`, mobile preset 375×812): the tab bar shows 5 entries and each switches the hash and the placeholder; no console error; `navigator.serviceWorker.controller` is set after one reload; with the server stopped, a reload still shows the app (offline). Open `http://localhost:8765/app/?simulate-storage-error` (handled in `app.js`: the adapter's `open()` rejects) → the « Stockage indisponible » screen shows instead of a blank page.
- [ ] **Step 6: Commit** — `feat: coquille de l'application, hors ligne et icônes`

---

### Task 12: First launch and quick entry

**Files:**
- Create: `app/js/ui/keypad.js`, `app/js/ui/views/onboarding.js`, `app/js/ui/views/entry.js`
- Modify: `app/js/app.js` (wire `openEntry`, `?saisie`)
- Test: `tests/entry.test.js`

**Interfaces:**
- `keypad.js`: `createKeypad({ value = '', onChange }) → HTMLElement` — keys 1–9, `000`, 0, ⌫ (uses `keypadPress`).
- `entry.js`: `openEntrySheet(ctx, { type = 'expense', tx? } = {})` — create or edit (when `tx` given, including transfers with their fee). Also exports pure helpers `defaultAccountId(state, type) → id` (account of the most recent transaction of that type, else first active account) and `entryToInput(form) → input for store.addTransaction / addTransfer`.
- `onboarding.js`: `render(ctx)` — steps: welcome → accounts (rows name / type / current balance / start date default today; « Ajouter un compte ») → categories (« Garder les catégories proposées » or edit later) → done (`meta.onboardingDone = true`, go to `#/accueil`). « Passer » creates an « Espèces » account with balance 0 and finishes.
- `?saisie` in the URL opens the entry sheet right after loading (Raccourcis reminder).

- [ ] **Step 1: Write the failing tests** (`entry.test.js`, pure helpers):

```js
assertEqual(defaultAccountId(stateWithLastExpenseOnB, 'expense'), 'B');
assertEqual(defaultAccountId(stateWithNoTransactions, 'expense'), 'A');           // first active account
assertDeepEqual(entryToInput({ type: 'expense', amount: '12500', accountId: 'A', categoryId: 'food', date: '2026-12-01', note: ' taxi ' }),
  { type: 'expense', amount: 12500, accountId: 'A', categoryId: 'food', date: '2026-12-01', note: 'taxi' });
assertDeepEqual(entryToInput({ type: 'transfer', amount: '50000', fee: '1000', accountId: 'B', toAccountId: 'A', date: '2026-12-01', note: '' }),
  { fromId: 'B', toId: 'A', amount: 50000, fee: 1000, date: '2026-12-01', note: '' });
```

- [ ] **Step 2:** Run `python tools/run_tests.py entry` → FAIL.
- [ ] **Step 3:** Implement. Sheet layout (spec §5.2 and §6 sketch): type segmented control, large amount display, category grid (top 8 from `topCategories`, then « Toutes »), account chip, date chips Aujourd'hui / Hier / Autre (native date input, `max` = today, `min` = account start), note field, « Valider ». Store errors appear inline in French under the amount; the sheet stays open. On success: close, toast « Enregistré » with « Annuler » (deletes the created transaction/transfer).
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Verify in the browser pane** (fresh profile: `indexedDB.deleteDatabase('mes-finances')` then reload): onboarding creates « Espèces » 20 000 and « Orange Money » 50 000; tap « + », type 2500, tap 🛒 Alimentation, Valider → toast appears, « Annuler » removes it; redo it and count the taps from the home screen: 4 (+, digits aside, category, Valider). A transfer Orange Money → Espèces 10 000 with 200 fees saves; `0` or a date before the start is refused with the exact messages. Open `http://localhost:8765/app/?saisie` → the entry sheet is open on load.
- [ ] **Step 6: Commit** — `feat: premier lancement et saisie rapide`

---

### Task 13: Home and Operations screens

**Files:**
- Create: `app/js/ui/views/home.js`, `app/js/ui/views/operations.js`
- Test: `tests/operations.test.js`

**Interfaces:**
- `home.js`: `render(ctx)` — in this order (spec §5.5): total balance with « dont mis de côté » and « disponible » (only when something is set aside), account cards (tap → `#/plus/comptes`), « Ce mois-ci » entries/expenses/difference, « À confirmer » (from `pendingList`; Confirmer opens a small sheet with the amount editable → `store.confirmOccurrence`; Ignorer → `store.skipOccurrence`; shows « + 2 autres échéances » when `count > 1`), alerts (`budgetAlerts`, overdue debts), « Dernière saisie : aujourd'hui / hier / il y a N jours », backup banner when `meta.lastBackupAt` is missing or older than 7 days (link to `#/plus/sauvegarde`). Empty states guide to the « + » button.
- `operations.js`: `render(ctx)` + pure `filterTransactions(transactions, { ym, accountId?, categoryId?, type?, query? }) → tx[]` (date desc, then `createdAt` desc; `query` matches the note case- and accent-insensitively; an account filter matches `accountId` or `toAccountId`) and `groupByDay(transactions) → { date, total, items }[]` (`total` = income − expense of the day). Fee expenses linked to a transfer are shown under their transfer, not as separate rows. Tap → `openEntrySheet(ctx, { tx })` with a « Supprimer » button (confirmation).

- [ ] **Step 1: Write the failing tests:**

```js
assertDeepEqual(filterTransactions(fixtureTransactions(), { ym: '2026-11', accountId: 'A' }).map(t => t.id), ['t6', 't5', 't3', 't1']);
assertDeepEqual(filterTransactions(withNotes, { ym: '2026-12', query: 'ELEC' }).map(t => t.note), ['Facture électricité']);
assertDeepEqual(groupByDay(fixtureTransactions().filter(t => t.date === '2026-11-10')).map(g => [g.date, g.total]), [['2026-11-10', -500]]);
```

- [ ] **Step 2:** Run `python tools/run_tests.py operations` → FAIL.
- [ ] **Step 3:** Implement both views.
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Verify in the browser pane:** after a few entries the home figures match a hand calculation; the month navigation ‹ › in Opérations crosses December → January; search « elec » finds « Facture électricité »; editing an expense's amount updates the home balance; deleting a transfer also removes its fee.
- [ ] **Step 6: Commit** — `feat: écrans Accueil et Opérations`

---

### Task 14: More menu, Accounts and Categories

**Files:** Create `app/js/ui/views/more.js`, `app/js/ui/views/accounts.js`, `app/js/ui/views/categories.js`

**Interfaces:**
- `more.js`: list linking to Budgets, Objectifs, Prêts & emprunts, Récurrentes, Comptes, Catégories, Sauvegarde & export, Rappel quotidien, Réglages.
- `accounts.js`: list with balances (`accountBalances`), add/edit (name, type from `ACCOUNT_TYPES`, color, initial balance, start date — start date not editable later than the first transaction of the account), reorder (up/down buttons), « Corriger le solde » (input real balance → `store.adjustBalance`, shows the gap before confirming), « Archiver » (error copy from the store when balance ≠ 0), show archived accounts in a collapsed section.
- `categories.js`: two tabs Dépenses / Entrées; add/edit (name, emoji input, color), reorder, archive; the `Frais` system category cannot be archived.

- [ ] **Step 1: Verify-first check** — in the browser pane, open `#/plus/comptes` → placeholder (expected before implementation).
- [ ] **Step 2:** Implement the three views.
- [ ] **Step 3: Verify in the browser pane:** create « Afriland » bank 250 000; correct « Espèces » from its computed balance to a value 1 500 lower → an « Ajustement » of −1 500 appears in Opérations and is absent from the month's expenses; archiving a non-zero account shows « Le solde du compte doit être à zéro pour l'archiver. »; a new category « Carburant moto » ⛽ appears in the entry grid; `Frais` has no archive button.
- [ ] **Step 4:** Run `python tools/run_tests.py` → all PASS (no regression).
- [ ] **Step 5: Commit** — `feat: gestion des comptes et des catégories`

---

### Task 15: Budgets and Recurring screens

**Files:** Create `app/js/ui/views/budgets.js`, `app/js/ui/views/recurring.js`

**Interfaces:**
- `budgets.js`: month navigation; per expense category: a row with the budget amount (tap to edit with the keypad → `store.setBudget(categoryId, ym, amount)` effective from the displayed month; editing a past month is not allowed — only the current month or later), spent, remaining, a bar coloured by `level` with a marker at `pace`; totals at the top; categories without budget listed below with « Définir un budget ».
- `recurring.js`: list of rules with `describeRule`, amount, account, next due date, active toggle; add/edit form (type, amount, account(s), category, note, frequency with its fields, start date, optional end date); delete with confirmation (past confirmed transactions remain).

- [ ] **Step 1: Verify-first check** — `#/plus/budgets` shows the placeholder.
- [ ] **Step 2:** Implement both views.
- [ ] **Step 3: Verify in the browser pane:** budget Alimentation 50 000 this month, spend 42 000 → orange bar and a home alert; spend 9 000 more → red, remaining « -1 000 FCFA »; previous month still shows no budget. Create a monthly rule « Loyer » 75 000 day 1 starting two months ago → home shows « À confirmer : Loyer » with « + 2 autres échéances »; confirm with 76 000 → the operation exists with 76 000, the next due date appears; pause the rule → it leaves « À confirmer ».
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Commit** — `feat: écrans Budgets et Récurrentes`

---

### Task 16: Goals and Loans screens

**Files:** Create `app/js/ui/views/goals.js`, `app/js/ui/views/debts.js`

**Interfaces:**
- `goals.js`: cards with emoji, name, progress bar, saved / target, remaining, « X FCFA par mois jusqu'au <date> » or « Échéance dépassée »; « Mettre de côté » / « Retirer » (keypad + date + note → `store.addGoalMove`); « Objectif atteint 🎉 » badge; « Clôturer » → `store.closeGoal` (archived goals in a collapsed section); add/edit goal form.
- `debts.js`: summary « On me doit » / « Je dois »; two lists (open first, settled collapsed); creation form (sense, person, amount, date, due date, account, « Ne pas toucher aux comptes » checkbox); detail with repayment history and « Ajouter un remboursement » (amount ≤ remaining, account, date); delete with confirmation explaining that the related account movements are removed too.

- [ ] **Step 1: Verify-first check** — `#/plus/objectifs` shows the placeholder.
- [ ] **Step 2:** Implement both views.
- [ ] **Step 3: Verify in the browser pane:** goal « Fête de fin d'année » 300 000 by end of May next year, put aside 150 000 → « 25 000 FCFA par mois » (if today is 2026-12-01) and home shows « dont mis de côté 150 000 » with « disponible » reduced, account balances unchanged; withdrawing 200 000 is refused. Lend 50 000 to « Paul » from Espèces → Espèces −50 000, month expenses unchanged; repay 20 000 → reste 30 000; an overdue due date shows a home alert; an old debt with « Ne pas toucher aux comptes » leaves balances unchanged.
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Commit** — `feat: écrans Objectifs et Prêts/emprunts`

---

### Task 17: Statistics screen and SVG charts

**Files:**
- Create: `app/js/ui/charts.js`, `app/js/ui/views/stats.js`
- Test: `tests/charts.test.js`

**Interfaces:**
- `charts.js`: `hBars(items: { label, value, color, note? }[]) → HTMLElement` (HTML bars, widths proportional to the max, value and share shown as text); `groupedBars(series: { label, a, b }[], { aLabel, bLabel, aColor, bColor }) → SVGElement`; `lineChart(points: { label, value }[], { color }) → SVGElement`. SVG charts use a `viewBox` and scale to the container width; tapping a bar or point shows its label and `formatMoney` value in a caption under the chart; colours come from CSS variables so dark mode works; the y-axis has 0 and the max labelled.
- `stats.js`: month navigation; section « Dépenses par catégorie » (`expenseByCategory` + arrow ↑/↓ vs `categoryAverage`, hidden when the average is 0); « Entrées et dépenses — 12 mois » (`monthlySeries` → `groupedBars`, net listed under); « Solde total — 12 mois » (`balanceSeries` → `lineChart`). Empty month → a short message instead of empty charts.

- [ ] **Step 1: Write the failing test:**

```js
const svg = groupedBars([{ label: 'nov.', a: 100000, b: 2500 }, { label: 'déc.', a: 0, b: 0 }], { aLabel: 'Entrées', bLabel: 'Dépenses' });
assertEqual(svg.querySelectorAll('rect[data-value]').length, 4);
assertEqual(svg.querySelector('rect[data-value="100000"]').getAttribute('height') > 0, true);
const line = lineChart([{ label: 'nov.', value: 153500 }, { label: 'déc.', value: 155500 }], {});
assertEqual(line.querySelectorAll('circle[data-value]').length, 2);
const bars = hBars([{ label: 'Alimentation', value: 30000 }, { label: 'Transport', value: 10000 }]);
assertTrue(bars.textContent.includes('30\u202f000'));
```

- [ ] **Step 2:** Run `python tools/run_tests.py charts` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Verify in the browser pane** (light and dark color scheme): charts readable, tap shows values, no horizontal scroll at 375 px.
- [ ] **Step 6: Commit** — `feat: statistiques et graphiques`

---

### Task 18: Backup, export, reminder and settings screens

**Files:** Create `app/js/ui/views/backup.js`, `app/js/ui/views/reminder.js`, `app/js/ui/views/settings.js`

**Interfaces:**
- `backup.js`: « Sauvegarder maintenant » (`buildBackup` → `saveFile` → `store.saveMeta('lastBackupAt', nowIso())` only after the save/share resolves without abort); last backup date; « Restaurer une sauvegarde » (file input `.json` → `parseBackupText` → preview sheet « Sauvegarde du <date> — N comptes, M opérations. Toutes vos données actuelles seront remplacées. » → confirm → `store.replaceAll`), errors shown verbatim; « Exporter vers Excel » with period choice Tout / Cette année / Ce mois-ci → `workbookSheets` → `buildXlsx` → `saveFile(blob, 'mes-finances-<today>.xlsx')`.
- `reminder.js`: the step-by-step text of spec §5.13 with the app URL (`location.origin + location.pathname + '?saisie'`) and a « Copier l'adresse » button.
- `settings.js`: theme (Automatique / Clair / Sombre → `meta.settings.theme`), app version (`APP_VERSION`), « Effacer toutes les données » (two confirmations, the second asks to type `EFFACER`) → `store.wipe()` → onboarding.

- [ ] **Step 1: Verify-first check** — `#/plus/sauvegarde` shows the placeholder.
- [ ] **Step 2:** Implement the three views.
- [ ] **Step 3: Verify in the browser pane:** save a backup (downloaded JSON); wipe the data (types `EFFACER`) → onboarding; restore the file → preview counts are right and all screens show the same figures as before; restoring a text file renamed `.json` shows « Fichier illisible … » and changes nothing; export Excel « Ce mois-ci » downloads an `.xlsx`; copy it to `tests/out/` and open it with `python tools/check_xlsx.py tests/out/<file>.xlsx` (the script accepts a path) → 5 sheets, no repair prompt; the theme switch works; the home backup banner disappears after a backup.
- [ ] **Step 4:** Run all tests → PASS.
- [ ] **Step 5: Commit** — `feat: sauvegarde, export, rappel et réglages`

---

### Task 19: README and end-to-end verification

**Files:** Create `README.md`

- [ ] **Step 1:** Write `README.md` in French: what the app does, run locally (`python tools/serve.py`), run the tests (`python tools/run_tests.py`), publish on GitHub Pages (publish the `app/` folder; the repository holds code only), install on iPhone (Safari → Partager → Sur l'écran d'accueil), configure the reminder (Raccourcis), back up and move data between phone and PC, release a new version (bump `APP_VERSION` and `VERSION` together).
- [ ] **Step 2:** Run `python tools/run_tests.py` → all PASS, exit 0.
- [ ] **Step 3:** Run `python tools/check_xlsx.py` → 5 sheets, no error.
- [ ] **Step 4: Full walkthrough in the browser pane** (mobile preset, fresh database): onboarding → 10 mixed entries over two months (backdate with the date chip) → transfer with fees → balance correction → budget alert → recurring confirmation → goal → loan and repayment → stats → backup → wipe → restore → identical home figures → offline reload. Check the console: no errors.
- [ ] **Step 5: Commit** — `docs: README et vérification finale`

---

## Self-Review Notes

- Spec coverage: §5.1 → T12; §5.2 → T12; §5.3 → T3, T8, T14; §5.4 → T8, T14; §5.5 → T13; §5.6 → T13; §5.7 → T4, T15; §5.8 → T5, T8, T13, T15; §5.9 → T6, T16; §5.10 → T6, T8, T16; §5.11 → T7, T17; §5.12 → T9, T10, T18; §5.13 → T12 (`?saisie`), T18; §5.14 → T14, T18; §6 → T11–T18; §7 → T8; §8 → T3–T7; §9 → T11; §10 → all; §11 → T19 (actual publication is a separate step needing the user's GitHub account).
- Builder choices made here (not in the spec): signed `Montant` in the Excel `Opérations` sheet; recurring occurrences handled oldest first; « Passer » on onboarding creates an « Espèces » account at 0; budgets cannot be edited for past months.
