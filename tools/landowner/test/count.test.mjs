import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { onRequestPost } from '../../../functions/api/count.js';

async function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(await readFile(new URL('../../../migrations-counts/0001_counts.sql', import.meta.url), 'utf8'));
  return {
    rows: () => db.prepare('SELECT event, n FROM counts ORDER BY event').all().map((r) => ({ ...r })),
    d1: { prepare: (sql) => ({ bind: (...a) => ({ run: async () => db.prepare(sql).run(...a) }) }) },
  };
}
const post = (body, headers = {}) => new Request('https://arithim.com/api/count', { method: 'POST', body, headers });
const call = (request, env) => onRequestPost({ request, env }).then((r) => r.status);

test('adds up the two events per day', async () => {
  const { d1, rows } = await database();
  for (const event of ['check', 'check', 'pay_click']) assert.equal(await call(post(JSON.stringify({ event })), { COUNTS_DB: d1 }), 204);
  assert.deepEqual(rows(), [{ event: 'check', n: 2 }, { event: 'pay_click', n: 1 }]);
});

test('ignores other events, bad bodies and other origins, always with 204', async () => {
  const { d1, rows } = await database();
  const env = { COUNTS_DB: d1 };
  assert.equal(await call(post('{"event":"other"}'), env), 204);
  assert.equal(await call(post('not json'), env), 204);
  assert.equal(await call(post('{"event":"check"}', { origin: 'https://example.com' }), env), 204);
  assert.deepEqual(rows(), []);
});

test('works with no binding and with a failing database', async () => {
  assert.equal(await call(post('{"event":"check"}'), {}), 204);
  const broken = { prepare: () => { throw new Error('down'); } };
  assert.equal(await call(post('{"event":"check"}'), { COUNTS_DB: broken }), 204);
});
