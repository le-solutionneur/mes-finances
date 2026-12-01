import { describe, expect, it } from 'vitest';
import { createTestStore } from '@/test/commandStore';
import { completeOnboarding } from './commands';

describe('onboarding', () => {
  it('creates every account and finishes onboarding in one change', () => {
    const s = createTestStore({}, '2026-12-01');
    s.run(completeOnboarding, { rows: [
      { name: 'Espèces', type: 'cash', balance: '20000', startDate: '2026-12-01' },
      { name: 'Orange Money', type: 'mobile', balance: '50000', startDate: '2026-12-01' },
    ] });
    expect(s.state.accounts.map((a) => [a.name, a.initialBalance, a.order])).toEqual([['Espèces', 20000, 0], ['Orange Money', 50000, 1]]);
    expect(s.state.meta.onboardingDone).toBe(true);
  });

  it('writes nothing when one row is invalid (safe to retry)', () => {
    const s = createTestStore({}, '2026-12-01');
    expect(() => s.run(completeOnboarding, { rows: [
      { name: 'Espèces', type: 'cash', balance: '20000', startDate: '2026-12-01' },
      { name: 'Futur', type: 'bank', balance: '1', startDate: '2026-12-31' },
    ] })).toThrow('La date ne peut pas être dans le futur.');
    expect(s.state.accounts).toHaveLength(0);
    expect(s.state.meta.onboardingDone).toBeUndefined();
  });

  it('skipping creates a cash account only when there is none', () => {
    const s = createTestStore({}, '2026-12-01');
    s.run(completeOnboarding, { rows: [] });
    expect(s.state.accounts.map((a) => a.name)).toEqual(['Espèces']);
    s.run(completeOnboarding, { rows: [] });
    expect(s.state.accounts).toHaveLength(1);
  });
});
