import assert from 'node:assert/strict';
import { test } from 'node:test';

const port = process.env.PORT ?? '3001';
const password = process.env.PASSWORD_DEMO;
assert.match(port, /^\d{1,5}$/);
assert.ok(password, 'Defina PASSWORD_DEMO no .env da API');

const base = 'http://127.0.0.1:' + port;

async function getQueue(username, query = '') {
  const headers = {};

  if (username) {
    const session = await fetch(base + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(session.status, 200, 'Falha de login para ' + username);
    const { accessToken } = await session.json();
    assert.ok(accessToken);
    headers.Authorization = 'Bearer ' + accessToken;
  }

  return fetch(base + '/exceptions' + query, {
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
}

test('GET /exceptions exige autenticação', async () => {
  const response = await getQueue();
  assert.equal(response.status, 401);
  await response.body?.cancel();
});

for (const [user, contract, measurement, difference, date] of [
  ['auditor.norte', 'C-100', 'B-101', 20000, '2026-06-30'],
  ['leitor.norte', 'C-100', 'B-101', 20000, '2026-06-30'],
  ['auditor.sul', 'C-200', 'B-201', 4000, '2026-08-10'],
]) {
  test(user + ' vê apenas ' + measurement + ' com a diferença em centavos', async () => {
    const response = await getQueue(user);
    assert.equal(response.status, 200);
    const rows = await response.json();
    assert.ok(Array.isArray(rows));
    assert.equal(rows.length, 1);
    assert.ok(rows[0].id != null);
    assert.equal(rows[0].contractId, contract);
    assert.equal(rows[0].measurementId, measurement);
    assert.equal(rows[0].differenceCents, difference);
    assert.equal(rows[0].executedAt, date);
  });
}

test('a regional informada na URL não muda o escopo da sessão', async () => {
  const response = await getQueue('auditor.norte', '?regionalCode=SUL');
  assert.equal(response.status, 200);
  const rows = await response.json();
  assert.deepEqual(rows.map((row) => row.measurementId), ['B-101']);
});
