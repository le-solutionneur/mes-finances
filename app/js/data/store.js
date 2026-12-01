import { STORES } from './schema.js';
import { DEFAULT_CATEGORIES } from './defaults.js';
import { uuid, nowIso } from '../logic/ids.js';
import { today as systemToday, isValidISODate, formatDateShort } from '../logic/dates.js';
import { MAX_AMOUNT } from '../logic/money.js';
import { validateTransaction } from '../logic/validate.js';
import { accountBalances } from '../logic/balances.js';
import { dueOccurrences } from '../logic/recurring.js';
import { goalSaved } from '../logic/goals.js';
import { debtStatus, openingDirection, repaymentDirection } from '../logic/debts.js';

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class StorageError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'StorageError';
    this.cause = cause;
  }
}

const emptyState = () => ({ ...Object.fromEntries(STORES.map((s) => [s, []])), meta: {} });
const isAmount = (n) => Number.isInteger(n) && n > 0 && n <= MAX_AMOUNT;
const TX_FIELDS = ['id', 'type', 'date', 'amount', 'accountId', 'toAccountId', 'categoryId', 'direction', 'note',
  'linkedId', 'debtId', 'recurringId', 'createdAt', 'updatedAt'];

function pickTx(input) {
  const tx = {};
  for (const k of TX_FIELDS) if (input[k] !== undefined) tx[k] = input[k];
  tx.note = String(input.note ?? '').trim();
  return tx;
}

// Holds every record in memory and writes through the adapter before touching the state.
export class Store {
  constructor(adapter, { today = systemToday } = {}) {
    this.adapter = adapter;
    this.today = today;
    this.state = emptyState();
    this.listeners = new Set();
  }

  async load() {
    try {
      await this.adapter.open();
      const state = emptyState();
      for (const s of STORES) state[s] = await this.adapter.getAll(s);
      state.meta = await this.adapter.getMeta();
      this.state = state;
    } catch (e) {
      throw new StorageError("Impossible d'accéder au stockage de l'appareil.", e);
    }
    this.emit();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.state);
  }

  get accountsById() {
    return new Map(this.state.accounts.map((a) => [a.id, a]));
  }

  get categoriesById() {
    return new Map(this.state.categories.map((c) => [c.id, c]));
  }

  get feesCategoryId() {
    const fees = this.state.categories.find((c) => c.system === 'fees');
    return fees ? fees.id : undefined;
  }

  context() {
    return { accountsById: this.accountsById, categoriesById: this.categoriesById, today: this.today() };
  }

  // ---- low level ----------------------------------------------------------------------------

  stamp(storeName, obj) {
    const existing = obj.id ? this.state[storeName].find((x) => x.id === obj.id) : undefined;
    const now = nowIso();
    return { ...existing, ...obj, id: obj.id || uuid(), createdAt: (existing && existing.createdAt) || obj.createdAt || now, updatedAt: now };
  }

  async write(storeName, rec) {
    await this.adapter.put(storeName, rec);
    const list = this.state[storeName];
    const i = list.findIndex((x) => x.id === rec.id);
    if (i >= 0) list[i] = rec;
    else list.push(rec);
    return rec;
  }

  async erase(storeName, id) {
    await this.adapter.delete(storeName, id);
    this.state[storeName] = this.state[storeName].filter((x) => x.id !== id);
  }

  checkTx(tx) {
    const error = validateTransaction(tx, this.context());
    if (error) throw new ValidationError(error);
  }

  find(storeName, id) {
    const rec = this.state[storeName].find((x) => x.id === id);
    if (!rec) throw new ValidationError('Élément introuvable.');
    return rec;
  }

  // ---- generic -----------------------------------------------------------------------------

  async ensureDefaults() {
    if (this.state.categories.length) return;
    let order = { expense: 0, income: 0 };
    for (const c of DEFAULT_CATEGORIES) {
      await this.write('categories', this.stamp('categories', { ...c, order: order[c.kind]++, archived: false }));
    }
    this.emit();
  }

  async saveMeta(key, value) {
    await this.adapter.setMeta(key, value);
    this.state.meta = { ...this.state.meta, [key]: value };
    this.emit();
  }

  async upsert(storeName, obj) {
    const rec = await this.write(storeName, this.stamp(storeName, obj));
    this.emit();
    return rec;
  }

  async remove(storeName, id) {
    await this.erase(storeName, id);
    this.emit();
  }

  // ---- operations --------------------------------------------------------------------------

  async addTransaction(input) {
    const tx = this.stamp('transactions', pickTx({ ...input, id: undefined }));
    this.checkTx(tx);
    await this.write('transactions', tx);
    this.emit();
    return tx;
  }

  async updateTransaction(id, patch) {
    const existing = this.find('transactions', id);
    const tx = this.stamp('transactions', pickTx({ ...existing, ...patch, id }));
    this.checkTx(tx);
    await this.write('transactions', tx);
    this.emit();
    return tx;
  }

  async deleteTransaction(id) {
    const tx = this.find('transactions', id);
    if (tx.linkedId && this.state.transactions.some((t) => t.id === tx.linkedId)) await this.erase('transactions', tx.linkedId);
    await this.erase('transactions', id);
    this.emit();
  }

  buildTransfer({ fromId, toId, amount, fee = 0, date, note }, existing) {
    const transfer = this.stamp('transactions', pickTx({
      ...(existing || {}), type: 'transfer', accountId: fromId, toAccountId: toId, amount, date, note, linkedId: undefined,
    }));
    delete transfer.linkedId;
    this.checkTx(transfer);
    let feeTx = null;
    if (fee) {
      const oldFee = existing && existing.linkedId ? this.state.transactions.find((t) => t.id === existing.linkedId) : undefined;
      feeTx = this.stamp('transactions', {
        ...(oldFee || {}), type: 'expense', accountId: fromId, categoryId: this.feesCategoryId, amount: fee, date,
        note: 'Frais de transfert', linkedId: transfer.id,
      });
      this.checkTx(feeTx);
      transfer.linkedId = feeTx.id;
    }
    return { transfer, feeTx };
  }

  async addTransfer(input) {
    const { transfer, feeTx } = this.buildTransfer(input);
    await this.write('transactions', transfer);
    if (feeTx) await this.write('transactions', feeTx);
    this.emit();
    return { transfer, feeTx };
  }

  async updateTransfer(id, input) {
    const existing = this.find('transactions', id);
    const { transfer, feeTx } = this.buildTransfer(input, existing);
    await this.write('transactions', transfer);
    if (feeTx) await this.write('transactions', feeTx);
    else if (existing.linkedId && this.state.transactions.some((t) => t.id === existing.linkedId)) {
      await this.erase('transactions', existing.linkedId);
    }
    this.emit();
    return { transfer, feeTx };
  }

  async adjustBalance(accountId, realBalance, date) {
    if (!Number.isInteger(realBalance)) throw new ValidationError('Saisissez un montant valide.');
    const current = accountBalances(this.state.accounts, this.state.transactions).get(accountId);
    const gap = realBalance - current;
    if (gap === 0) return null;
    return this.addTransaction({
      type: 'adjustment', direction: gap > 0 ? 'in' : 'out', amount: Math.abs(gap), accountId, date, note: 'Correction du solde',
    });
  }

  async archiveAccount(id) {
    const account = this.find('accounts', id);
    if (accountBalances(this.state.accounts, this.state.transactions).get(id) !== 0) {
      throw new ValidationError("Le solde du compte doit être à zéro pour l'archiver.");
    }
    return this.upsert('accounts', { ...account, archived: true });
  }

  // ---- accounts & categories ---------------------------------------------------------------

  nextOrder(storeName, filter = () => true) {
    const orders = this.state[storeName].filter(filter).map((x) => x.order ?? 0);
    return orders.length ? Math.max(...orders) + 1 : 0;
  }

  async saveAccount(input) {
    const name = String(input.name || '').trim();
    if (!name) throw new ValidationError('Donnez un nom au compte.');
    if (!Number.isInteger(input.initialBalance) || Math.abs(input.initialBalance) > MAX_AMOUNT) {
      throw new ValidationError('Saisissez un montant valide.');
    }
    if (!isValidISODate(input.startDate)) throw new ValidationError('Date invalide.');
    if (input.startDate > this.today()) throw new ValidationError('La date ne peut pas être dans le futur.');
    const existing = input.id ? this.find('accounts', input.id) : null;
    if (existing) {
      const first = this.state.transactions
        .filter((t) => t.accountId === existing.id || t.toAccountId === existing.id)
        .reduce((min, t) => (!min || t.date < min ? t.date : min), null);
      if (first && input.startDate > first) {
        throw new ValidationError(`La date de début doit précéder la première opération du compte (${formatDateShort(first)}).`);
      }
    }
    return this.upsert('accounts', {
      ...(existing || { archived: false, order: this.nextOrder('accounts') }),
      name, type: input.type || 'other', initialBalance: input.initialBalance, startDate: input.startDate,
      color: input.color || (existing && existing.color) || '#0f766e',
    });
  }

  async saveCategory(input) {
    const name = String(input.name || '').trim();
    if (!name) throw new ValidationError('Donnez un nom à la catégorie.');
    const existing = input.id ? this.find('categories', input.id) : null;
    const kind = existing ? existing.kind : input.kind === 'income' ? 'income' : 'expense';
    return this.upsert('categories', {
      ...(existing || { archived: false, order: this.nextOrder('categories', (c) => c.kind === kind) }),
      name, kind, emoji: String(input.emoji || '').trim() || '🏷️', color: input.color || (existing && existing.color) || '#757575',
    });
  }

  async archiveCategory(id) {
    const category = this.find('categories', id);
    if (category.system === 'fees') throw new ValidationError('La catégorie Frais ne peut pas être archivée.');
    return this.upsert('categories', { ...category, archived: true });
  }

  async unarchive(storeName, id) {
    return this.upsert(storeName, { ...this.find(storeName, id), archived: false });
  }

  // Moves an item up (-1) or down (+1) among the active items of the same list, then renumbers them.
  async reorder(storeName, id, delta) {
    const item = this.find(storeName, id);
    const siblings = this.state[storeName]
      .filter((x) => !x.archived && (storeName !== 'categories' || x.kind === item.kind))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const from = siblings.findIndex((x) => x.id === id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= siblings.length) return;
    [siblings[from], siblings[to]] = [siblings[to], siblings[from]];
    for (let i = 0; i < siblings.length; i++) {
      if (siblings[i].order !== i) await this.write(storeName, this.stamp(storeName, { ...siblings[i], order: i }));
    }
    this.emit();
  }

  async setBudget(categoryId, ym, amount) {
    if (!Number.isInteger(amount) || amount < 0 || amount > MAX_AMOUNT) throw new ValidationError('Saisissez un montant valide.');
    const existing = this.state.budgets.find((b) => b.categoryId === categoryId && b.month === ym);
    return this.upsert('budgets', { ...(existing || {}), categoryId, month: ym, amount });
  }

  // ---- recurring ---------------------------------------------------------------------------

  async saveRecurring(input) {
    const type = ['expense', 'income', 'transfer'].includes(input.type) ? input.type : 'expense';
    if (!isAmount(input.amount)) throw new ValidationError('Saisissez un montant supérieur à zéro.');
    const accounts = this.accountsById;
    const ids = type === 'transfer' ? [input.accountId, input.toAccountId] : [input.accountId];
    if (ids.some((id) => !id || !accounts.get(id))) throw new ValidationError('Choisissez un compte.');
    if (ids.some((id) => accounts.get(id).archived)) throw new ValidationError('Ce compte est archivé.');
    if (type === 'transfer' && input.accountId === input.toAccountId) throw new ValidationError('Choisissez deux comptes différents.');
    if (type !== 'transfer') {
      const c = this.categoriesById.get(input.categoryId);
      if (!c || c.kind !== type) {
        throw new ValidationError(type === 'expense' ? 'Choisissez une catégorie de dépense.' : "Choisissez une catégorie d'entrée.");
      }
    }
    const freq = ['monthly', 'weekly', 'yearly'].includes(input.freq) ? input.freq : 'monthly';
    const inRange = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
    if (freq !== 'weekly' && !inRange(input.day, 1, 31)) throw new ValidationError('Choisissez un jour entre 1 et 31.');
    if (freq === 'weekly' && !inRange(input.weekday, 1, 7)) throw new ValidationError('Choisissez un jour de la semaine.');
    if (freq === 'yearly' && !inRange(input.month, 1, 12)) throw new ValidationError('Choisissez un mois.');
    if (!isValidISODate(input.startDate)) throw new ValidationError('Date invalide.');
    if (input.endDate && (!isValidISODate(input.endDate) || input.endDate < input.startDate)) {
      throw new ValidationError('La date de fin doit suivre la date de début.');
    }
    const existing = input.id ? this.find('recurring', input.id) : null;
    return this.upsert('recurring', {
      ...(existing || { active: true }),
      type, amount: input.amount, accountId: input.accountId,
      toAccountId: type === 'transfer' ? input.toAccountId : undefined,
      categoryId: type === 'transfer' ? undefined : input.categoryId,
      note: String(input.note || '').trim(), freq,
      day: freq === 'weekly' ? undefined : input.day,
      weekday: freq === 'weekly' ? input.weekday : undefined,
      month: freq === 'yearly' ? input.month : undefined,
      startDate: input.startDate, endDate: input.endDate || undefined,
      active: input.active ?? (existing ? existing.active : true),
    });
  }

  // Pausing or resuming never re-validates the rule: a rule whose account was archived must stay pausable.
  async setRuleActive(id, active) {
    return this.upsert('recurring', { ...this.find('recurring', id), active: !!active });
  }

  async deleteRecurring(id) {
    this.find('recurring', id);
    await this.remove('recurring', id);
  }

  checkOldest(rule, date) {
    const due = dueOccurrences(rule, this.today());
    if (due[0] !== date) throw new ValidationError("Traitez d'abord l'échéance la plus ancienne.");
  }

  async confirmOccurrence(ruleId, date, amount) {
    const rule = this.find('recurring', ruleId);
    this.checkOldest(rule, date);
    const tx = this.stamp('transactions', pickTx({
      type: rule.type, amount, date, accountId: rule.accountId, toAccountId: rule.type === 'transfer' ? rule.toAccountId : undefined,
      categoryId: rule.type === 'transfer' ? undefined : rule.categoryId, note: rule.note, recurringId: rule.id,
    }));
    this.checkTx(tx);
    await this.write('transactions', tx);
    await this.write('recurring', this.stamp('recurring', { ...rule, lastHandledDate: date }));
    this.emit();
    return tx;
  }

  async skipOccurrence(ruleId, date) {
    const rule = this.find('recurring', ruleId);
    this.checkOldest(rule, date);
    await this.write('recurring', this.stamp('recurring', { ...rule, lastHandledDate: date }));
    this.emit();
  }

  // ---- goals -------------------------------------------------------------------------------

  async saveGoal(input) {
    const name = String(input.name || '').trim();
    if (!name) throw new ValidationError("Donnez un nom à l'objectif.");
    if (!isAmount(input.target)) throw new ValidationError('Saisissez un montant supérieur à zéro.');
    if (input.deadline && !isValidISODate(input.deadline)) throw new ValidationError('Date invalide.');
    const existing = input.id ? this.find('goals', input.id) : null;
    return this.upsert('goals', {
      ...(existing || { archived: false }),
      name, emoji: String(input.emoji || '').trim() || '🎯', target: input.target, deadline: input.deadline || undefined,
    });
  }

  async addGoalMove(goalId, direction, amount, date, note = '') {
    this.find('goals', goalId);
    if (!isAmount(amount)) throw new ValidationError('Saisissez un montant supérieur à zéro.');
    if (!isValidISODate(date)) throw new ValidationError('Date invalide.');
    if (date > this.today()) throw new ValidationError('La date ne peut pas être dans le futur.');
    if (direction === 'out' && amount > goalSaved(goalId, this.state.goalMoves)) {
      throw new ValidationError('Vous ne pouvez pas retirer plus que le montant mis de côté.');
    }
    return this.upsert('goalMoves', { goalId, direction: direction === 'out' ? 'out' : 'in', amount, date, note: String(note).trim() });
  }

  async closeGoal(id) {
    const goal = this.find('goals', id);
    return this.upsert('goals', { ...goal, archived: true, closedAt: nowIso() });
  }

  // ---- loans -------------------------------------------------------------------------------

  async createDebt(input) {
    const person = String(input.person || '').trim();
    if (!person) throw new ValidationError('Indiquez le nom de la personne.');
    if (!isAmount(input.amount)) throw new ValidationError('Saisissez un montant supérieur à zéro.');
    if (!isValidISODate(input.date)) throw new ValidationError('Date invalide.');
    const debt = this.stamp('debts', {
      direction: input.direction === 'borrowed' ? 'borrowed' : 'lent', person, amount: input.amount, date: input.date,
      dueDate: input.dueDate || undefined, note: String(input.note || '').trim(), accountId: input.accountId,
      affectsAccounts: !!input.affectsAccounts,
    });
    let opening = null;
    if (debt.affectsAccounts) {
      opening = this.stamp('transactions', pickTx({
        type: 'debt', direction: openingDirection(debt), amount: debt.amount, date: debt.date, accountId: debt.accountId,
        debtId: debt.id, note: debt.direction === 'lent' ? `Prêt à ${person}` : `Emprunt à ${person}`,
      }));
      this.checkTx(opening);
    }
    await this.write('debts', debt);
    if (opening) await this.write('transactions', opening);
    this.emit();
    return debt;
  }

  async addRepayment(debtId, { amount, date, accountId, note }) {
    const debt = this.find('debts', debtId);
    const { remaining } = debtStatus(debt, this.state.transactions, this.today());
    if (isAmount(amount) && amount > remaining) throw new ValidationError('Le remboursement dépasse le reste dû.');
    const tx = this.stamp('transactions', pickTx({
      type: 'debt', direction: repaymentDirection(debt), amount, date, accountId, debtId,
      note: note || `Remboursement — ${debt.person}`,
    }));
    this.checkTx(tx);
    await this.write('transactions', tx);
    if (amount === remaining) await this.write('debts', this.stamp('debts', { ...debt, closedAt: nowIso() }));
    this.emit();
    return tx;
  }

  // Keeps closedAt in line with what is still owed.
  async syncDebtClosed(debtId) {
    const debt = this.find('debts', debtId);
    const { remaining } = debtStatus(debt, this.state.transactions, this.today());
    if (remaining === 0 && !debt.closedAt) await this.write('debts', this.stamp('debts', { ...debt, closedAt: nowIso() }));
    if (remaining > 0 && debt.closedAt) {
      const reopened = this.stamp('debts', { ...debt });
      delete reopened.closedAt;
      await this.write('debts', reopened);
    }
  }

  async deleteDebtMovement(txId) {
    const tx = this.find('transactions', txId);
    const debt = this.find('debts', tx.debtId);
    if (tx.direction !== repaymentDirection(debt)) throw new ValidationError('Pour annuler le prêt lui-même, supprimez-le en entier.');
    await this.erase('transactions', txId);
    await this.syncDebtClosed(debt.id);
    this.emit();
  }

  async updateDebt(id, input) {
    const debt = this.find('debts', id);
    const person = String(input.person || '').trim();
    if (!person) throw new ValidationError('Indiquez le nom de la personne.');
    if (!isAmount(input.amount)) throw new ValidationError('Saisissez un montant supérieur à zéro.');
    const { repaid } = debtStatus(debt, this.state.transactions, this.today());
    if (input.amount < repaid) throw new ValidationError('Le montant ne peut pas être inférieur à ce qui a déjà été remboursé.');
    if (input.dueDate && !isValidISODate(input.dueDate)) throw new ValidationError('Date invalide.');
    const updated = this.stamp('debts', {
      ...debt, person, amount: input.amount, dueDate: input.dueDate || undefined, note: String(input.note ?? debt.note ?? '').trim(),
    });
    const opening = this.state.transactions.find((t) => t.debtId === id && t.direction === openingDirection(debt));
    await this.write('debts', updated);
    if (opening && opening.amount !== input.amount) await this.write('transactions', this.stamp('transactions', { ...opening, amount: input.amount }));
    await this.syncDebtClosed(id);
    this.emit();
    return this.find('debts', id);
  }

  async deleteDebt(id) {
    this.find('debts', id);
    for (const t of this.state.transactions.filter((x) => x.debtId === id)) await this.erase('transactions', t.id);
    await this.erase('debts', id);
    this.emit();
  }

  // ---- whole data --------------------------------------------------------------------------

  async replaceAll(data) {
    const stores = Object.fromEntries(STORES.map((s) => [s, data[s] || []]));
    const meta = { onboardingDone: true };
    if (data.settings) meta.settings = data.settings;
    if (this.state.meta.lastBackupAt) meta.lastBackupAt = this.state.meta.lastBackupAt;
    await this.adapter.replaceAll(stores, meta);
    this.state = { ...structuredClone(stores), meta };
    this.emit();
  }

  async wipe() {
    await this.adapter.clearAll();
    this.state = emptyState();
    this.emit();
  }
}
