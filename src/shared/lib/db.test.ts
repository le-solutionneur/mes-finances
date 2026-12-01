import { describe, expect, it } from 'vitest';
import { createDb } from './db';
import type { Change } from './finance';

const account = (id: string) => ({ id, name: id, type: 'cash', initialBalance: 0, startDate: '2026-12-01' });

describe('IndexedDB adapter', () => {
  it('round-trips records and meta, deletes, and replaces everything', async () => {
    const db = createDb('test-roundtrip');
    await db.apply({ puts: [{ store: 'accounts', rec: account('A') }, { store: 'accounts', rec: account('B') }], deletes: [], meta: { onboardingDone: true } });
    let data = await db.loadAll();
    expect(data.accounts.map((a) => a.id).sort()).toEqual(['A', 'B']);
    expect(data.meta).toEqual({ onboardingDone: true });
    await db.apply({ puts: [], deletes: [{ store: 'accounts', id: 'A' }] });
    expect((await db.loadAll()).accounts.map((a) => a.id)).toEqual(['B']);
    const replace = { data: { accounts: [account('Z')], categories: [], transactions: [], budgets: [], recurring: [], goals: [], goalMoves: [], debts: [] }, meta: { lastBackupAt: 'x' } };
    await db.apply({ puts: [], deletes: [], replace } as unknown as Change);
    data = await db.loadAll();
    expect(data.accounts.map((a) => a.id)).toEqual(['Z']);
    expect(data.meta).toEqual({ lastBackupAt: 'x' });
    await db.apply({ puts: [], deletes: [], wipe: true });
    data = await db.loadAll();
    expect(data.accounts).toEqual([]);
    expect(data.meta).toEqual({});
    db.close();
  });

  it('writes a change all or nothing', async () => {
    const db = createDb('test-atomic');
    // The second record has no id (keyPath): the whole transaction must be rolled back.
    const broken = { puts: [{ store: 'accounts', rec: account('OK') }, { store: 'accounts', rec: { name: 'sans id' } }], deletes: [] } as unknown as Change;
    await expect(db.apply(broken)).rejects.toBeTruthy();
    expect((await db.loadAll()).accounts).toEqual([]);
    db.close();
  });
});
