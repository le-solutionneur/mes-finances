// Bridge so the v1 test bodies (assertEqual, assertDeepEqual…) run unchanged on Vitest.
import { expect, it } from 'vitest';

export const test = it;
export const assertEqual = (actual: unknown, expected: unknown) => expect(actual).toBe(expected);
export const assertTrue = (value: unknown) => expect(value).toBe(true);
export const assertDeepEqual = (actual: unknown, expected: unknown) => expect(actual).toEqual(expected);
export const assertClose = (actual: number, expected: number, eps = 1e-9) => expect(Math.abs(actual - expected)).toBeLessThanOrEqual(eps);
export function assertThrows(fn: () => unknown, includes?: string) {
  let error: unknown;
  try { fn(); } catch (e) { error = e; }
  expect(error, 'aucune exception levée').toBeTruthy();
  if (includes) expect(String((error as Error).message)).toContain(includes);
  return error as Error;
}
export async function assertRejects(fn: () => Promise<unknown>, includes?: string) {
  let error: unknown;
  try { await fn(); } catch (e) { error = e; }
  expect(error, 'aucune exception levée').toBeTruthy();
  if (includes) expect(String((error as Error).message)).toContain(includes);
  return error as Error;
}
