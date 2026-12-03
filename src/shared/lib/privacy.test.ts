import { describe, expect, it } from 'vitest';
import { maskMoney, privacy } from './privacy';

describe('privacy', () => {
  it('remembers the choice on this device and tells listeners', () => {
    privacy.set(false);
    let calls = 0;
    const stop = privacy.subscribe(() => { calls++; });
    privacy.toggle();
    expect(privacy.get()).toBe(true);
    expect(localStorage.getItem('mf.hideAmounts')).toBe('1');
    stop();
    privacy.toggle();
    expect(calls).toBe(1);
    expect(privacy.get()).toBe(false);
  });

  it('masks the figures but keeps the currency', () => {
    expect(maskMoney()).toBe('••• FCFA');
  });
});
