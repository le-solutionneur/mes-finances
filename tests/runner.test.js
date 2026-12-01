import { test, assertEqual, assertTrue, assertDeepEqual, assertThrows, assertRejects, assertClose } from './runner.js';

test('runner: assertEqual passes on equal values', () => assertEqual(2 + 2, 4));

test('runner: assertDeepEqual compares nested structures', () =>
  assertDeepEqual(
    { a: [1, { b: 'x' }], m: new Map([['k', 1]]) },
    { a: [1, { b: 'x' }], m: new Map([['k', 1]]) },
  ));

test('runner: assertDeepEqual rejects different structures', () =>
  assertThrows(() => assertDeepEqual({ a: [1, 2] }, { a: [1, 3] })));

test('runner: assertThrows catches a failing assertEqual', () => assertThrows(() => assertEqual(1, 2)));

test('runner: assertThrows checks the message', () =>
  assertThrows(() => { throw new Error('Ce compte est archivé.'); }, 'archivé'));

test('runner: assertRejects catches async errors', () =>
  assertRejects(async () => { throw new Error('boom'); }, 'boom'));

test('runner: assertClose tolerates float noise', () => assertClose(0.1 + 0.2, 0.3));

test('runner: assertTrue accepts only true', () => {
  assertTrue(1 < 2);
  assertThrows(() => assertTrue(1));
});
