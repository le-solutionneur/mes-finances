import { test, assertEqual } from './runner.js';
import { fixtureAccounts, fixtureCategories, byId } from './fixtures.js';
import { validateTransaction } from '../app/js/logic/validate.js';

const ctx = () => ({ accountsById: byId(fixtureAccounts()), categoriesById: byId(fixtureCategories()), today: '2026-12-01' });
const ok = { type: 'expense', date: '2026-12-01', amount: 2500, accountId: 'A', categoryId: 'food' };

test('validate: a correct expense passes', () => {
  assertEqual(validateTransaction(ok, ctx()), null);
});

test('validate: amount must be a positive integer within the limit', () => {
  assertEqual(validateTransaction({ ...ok, amount: 0 }, ctx()), 'Saisissez un montant supérieur à zéro.');
  assertEqual(validateTransaction({ ...ok, amount: 12.5 }, ctx()), 'Saisissez un montant supérieur à zéro.');
  assertEqual(validateTransaction({ ...ok, amount: '100' }, ctx()), 'Saisissez un montant supérieur à zéro.');
  assertEqual(validateTransaction({ ...ok, amount: 1e12 }, ctx()), 'Montant trop élevé.');
});

test('validate: dates must be valid, not in the future, not before the account start', () => {
  assertEqual(validateTransaction({ ...ok, date: '2026-13-01' }, ctx()), 'Date invalide.');
  assertEqual(validateTransaction({ ...ok, date: '2026-12-02' }, ctx()), 'La date ne peut pas être dans le futur.');
  assertEqual(validateTransaction({ ...ok, date: '2026-10-31' }, ctx()),
    'Cette date est antérieure au début du suivi du compte « Espèces » (01/11/2026).');
});

test('validate: the account must exist and be active', () => {
  assertEqual(validateTransaction({ ...ok, accountId: undefined }, ctx()), 'Choisissez un compte.');
  assertEqual(validateTransaction({ ...ok, accountId: 'nope' }, ctx()), 'Choisissez un compte.');
  assertEqual(validateTransaction({ ...ok, accountId: 'C' }, ctx()), 'Ce compte est archivé.');
});

test('validate: transfers need two different active accounts', () => {
  const tr = { type: 'transfer', date: '2026-12-01', amount: 100, accountId: 'A', toAccountId: 'A' };
  assertEqual(validateTransaction(tr, ctx()), 'Choisissez deux comptes différents.');
  assertEqual(validateTransaction({ ...tr, toAccountId: undefined }, ctx()), 'Choisissez un compte.');
  assertEqual(validateTransaction({ ...tr, toAccountId: 'C' }, ctx()), 'Ce compte est archivé.');
  assertEqual(validateTransaction({ ...tr, toAccountId: 'B' }, ctx()), null);
});

test('validate: the category must match the operation kind', () => {
  assertEqual(validateTransaction({ ...ok, categoryId: 'salary' }, ctx()), 'Choisissez une catégorie de dépense.');
  assertEqual(validateTransaction({ ...ok, categoryId: undefined }, ctx()), 'Choisissez une catégorie de dépense.');
  assertEqual(validateTransaction({ ...ok, type: 'income', categoryId: 'food' }, ctx()), "Choisissez une catégorie d'entrée.");
  assertEqual(validateTransaction({ ...ok, type: 'income', categoryId: 'salary' }, ctx()), null);
});

test('validate: adjustments and debt movements need a direction', () => {
  const adj = { type: 'adjustment', date: '2026-12-01', amount: 100, accountId: 'A' };
  assertEqual(validateTransaction(adj, ctx()), 'Sens du mouvement manquant.');
  assertEqual(validateTransaction({ ...adj, direction: 'in' }, ctx()), null);
  assertEqual(validateTransaction({ ...adj, type: 'debt', direction: 'out' }, ctx()), null);
});
