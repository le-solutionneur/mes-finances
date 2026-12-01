import { test, assertTrue } from '@/test/assert';
import { uuid, nowIso } from './ids';

test('ids: uuid returns distinct UUID strings', () => {
  const a = uuid();
  assertTrue(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(a));
  assertTrue(a !== uuid());
});

test('ids: nowIso returns an ISO timestamp', () => {
  assertTrue(!Number.isNaN(Date.parse(nowIso())));
});
