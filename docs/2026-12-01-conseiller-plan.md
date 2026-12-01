# Conseiller intégré — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (the user chose inline execution for v1). Steps use `- [ ]`.

**Goal:** Add the on-device advisor (9 rules + « Avant de placer ») and switch the whole UI to « tu ».
**Spec:** `docs/2026-12-01-conseiller-design.md` (approved 2026-12-01). Base: `main` at `d58ce50`; work on branch `feat/conseiller`.
**Test command:** `python tools/run_tests.py` (must print `PASS n FAIL 0`).

## Global Constraints
- Same as v1 plan: no dependency, French UI, integer FCFA, `formatMoney`, pure logic in `app/js/logic/`, every new app file listed in `sw.js` ASSETS; bump `APP_VERSION` and `VERSION` to `1.1.0`.
- Advice never names a product, an allocation or an amount to invest.

## Review Focus
1. Early weeks (no complete previous month): rules 1, 2, 4, 7 and « Avant de placer » stay silent / say « pas encore assez d'historique ».
2. Category average and income average count only tracked months (≥ `firstTrackedMonth`).
3. Archived goals/accounts never produce advice.

### Task 1: Tutoiement everywhere
- [ ] Add to `tools/run_tests.py` `check_assets()` a scan of `app/**/*.js|html|webmanifest` for `\b(vous|votre|vos)\b` (case-insensitive) and words ending in `ez` (allowlist: `chez`, `assez`) → each hit is a problem. Run → FAIL (70 hits in 16 files).
- [ ] Rewrite every string in « tu » (`Saisis un montant supérieur à zéro.`, `Choisis un compte.`, `Tu ne peux pas retirer plus que le montant mis de côté.`, `Traite d'abord l'échéance la plus ancienne.`, `Mets l'application à jour puis réessaie.` …); update the exact-message assertions in `tests/*.test.js`. Run → PASS. Commit `refactor: tutoiement dans toute l'application`.

### Task 2: `app/js/logic/advice.js`
**Produces:** `adviceList(state, today) → { id, level: 'warn'|'info'|'good', emoji, title, text, href? }[]` (sorted warn → info → good, then rule order); `beforeInvesting(state, today) → { monthlyExpense|null, available, surplus|null, checks: { label, ok }[] }`; helper `monthlyAverages(state, today) → { expense|null, income|null, months }` over up to 3 complete tracked months before the current one.
- [ ] Write `tests/advice.test.js` (fixture: accounts start 2026-09-01, monthly salary 400 000, food 30 000/month, today 2026-12-15), one test per rule with the spec's exact wording and thresholds: projection (from day 5, > income ref), category drift (>30 % and ≥ 5 000 vs prorated average, max 2), budget pace (50–80 % and > pace + 15 pts), previous-month result (days 1–10; ≥ 10 % good, < 0 warn), goal left this month / overdue, loans (lent overdue warn, borrowed due ≤ 7 days info, borrowed overdue warn), cushion (<1 warn, <3 info, ≥3 good; text « un repère courant est 3 mois »), fees ≥ 2 000 info, no entry for ≥ 2 days info; plus Review Focus 1–3; `beforeInvesting` surplus = available − 3 × monthly expense, three checks. Run → FAIL.
- [ ] Implement; run → PASS; commit `feat: calcul des conseils`.

### Task 3: Views
- [ ] Home: card « Conseils » under « Ce mois-ci » with `adviceList(...).slice(0, 3)` and link « Voir tous les conseils » → `#/plus/conseils`. New `app/js/ui/views/advice.js` (route `#/plus/conseils` in `app.js`, entry 💡 in `more.js`): full list + section « Avant de placer » (figure, checklist ✓/✗, principles, fixed mention « Avant de choisir un produit, demande l'avis d'un conseiller agréé (banque, société de bourse agréée). »). Add files to ASSETS, bump versions.
- [ ] Browser check (mobile 375×812, light + dark): card shows ≤ 3 items, screen lists all, no horizontal scroll, fresh database shows no misleading advice. Commit `feat: écran Conseils et carte Accueil`.

### Task 4: Finish
- [ ] Final whole-branch review (fresh reviewer, Opus), one fix pass with tests, update README + bilan, merge `feat/conseiller` into `main` after the user's go.
