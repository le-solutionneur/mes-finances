// Minimal browser test runner (no dependency).
const tests = [];

export class AssertionError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AssertionError';
  }
}

export function test(name, fn) {
  tests.push({ name, fn });
}

function show(value) {
  try {
    return JSON.stringify(value, (k, v) => {
      if (v instanceof Map) return { Map: [...v.entries()] };
      if (v instanceof Set) return { Set: [...v] };
      if (v === undefined) return '‹undefined›';
      return v;
    });
  } catch {
    return String(value);
  }
}

function fail(msg, prefix) {
  throw new AssertionError(prefix ? `${prefix} — ${msg}` : msg);
}

export function assertEqual(actual, expected, msg) {
  if (!Object.is(actual, expected)) fail(`attendu ${show(expected)}, obtenu ${show(actual)}`, msg);
}

export function assertTrue(value, msg) {
  assertEqual(value, true, msg);
}

// Structural equality with toEqual semantics: keys whose value is undefined are ignored.
function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (a instanceof Date) return a.getTime() === b.getTime();
  if (a instanceof Map) {
    if (a.size !== b.size) return false;
    for (const [k, v] of a) if (!b.has(k) || !deepEqual(v, b.get(k))) return false;
    return true;
  }
  if (a instanceof Set) {
    if (a.size !== b.size) return false;
    for (const v of a) if (!b.has(v)) return false;
    return true;
  }
  if (ArrayBuffer.isView(a)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    return a.every((v, i) => deepEqual(v, b[i]));
  }
  const keys = (o) => Object.keys(o).filter((k) => o[k] !== undefined);
  const ka = keys(a);
  const kb = keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
}

export function assertDeepEqual(actual, expected, msg) {
  if (!deepEqual(actual, expected)) fail(`attendu ${show(expected)}, obtenu ${show(actual)}`, msg);
}

export function assertClose(actual, expected, eps = 1e-9, msg) {
  if (!(Math.abs(actual - expected) <= eps)) fail(`attendu ≈ ${expected}, obtenu ${actual}`, msg);
}

function checkMessage(error, includes) {
  if (includes && !String(error && error.message).includes(includes)) {
    fail(`le message « ${error && error.message} » ne contient pas « ${includes} »`);
  }
  return error;
}

export function assertThrows(fn, includes) {
  let error;
  try {
    fn();
  } catch (e) {
    error = e;
  }
  if (!error) fail('aucune exception levée');
  return checkMessage(error, includes);
}

export async function assertRejects(fn, includes) {
  let error;
  try {
    await fn();
  } catch (e) {
    error = e;
  }
  if (!error) fail('aucune exception levée');
  return checkMessage(error, includes);
}

export async function run({ grep = '' } = {}) {
  const needle = grep.toLowerCase();
  const selected = tests.filter((t) => t.name.toLowerCase().includes(needle));
  const failures = [];
  let passed = 0;
  for (const t of selected) {
    try {
      await t.fn();
      passed++;
    } catch (e) {
      failures.push({ name: t.name, error: String((e && e.stack) || e) });
    }
  }
  const summary = document.getElementById('summary');
  if (summary) summary.textContent = `PASS ${passed} FAIL ${failures.length}`;
  const list = document.getElementById('failures');
  if (list) {
    for (const f of failures) {
      const li = document.createElement('li');
      li.className = 'fail';
      li.textContent = `${f.name}\n${f.error}`;
      list.appendChild(li);
    }
  }
  document.body.dataset.done = '1';
  return { passed, failed: failures.length, failures };
}
