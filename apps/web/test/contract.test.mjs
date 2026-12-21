import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server.js';
import { relay } from '../src/lib/gateway.ts';
import { date, isDetail, money } from '../src/lib/types.ts';
import { startFixture } from './fixture.mjs';

let fake;
const origin = 'http://localhost:3000';
const previous = process.env.BFF_URL;

before(async () => {
  fake = await startFixture({ delay: 80 });
  process.env.BFF_URL = fake.url;
});

after(() => {
  fake.stop();
  if (previous) process.env.BFF_URL = previous;
  else delete process.env.BFF_URL;
});

function call(path, session, body, extras = {}) {
  const headers = new Headers({
    host: 'localhost:3000', origin, 'content-type': 'application/json',
    ...(session && { cookie: session.cookie, 'x-session-id': session.user.sessionId }), ...extras,
  });
  const req = new NextRequest(origin + '/api/' + path, {
    method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined,
  });
  return relay(req, path.split('?')[0].split('/'));
}

async function login(username) {
  const res = await call('auth/login', null, { username, password: 'local-demo-123' });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal('accessToken' in data, false);
  const header = res.headers.get('set-cookie');
  assert.match(header, /HttpOnly/i);
  assert.match(header, /SameSite=strict/i);
  return { cookie: header.split(';')[0], user: data.user };
}

test('formata moeda e datas civis sem recalcular o devido', () => {
  assert.equal(date('2026-07-01T00:00:00.000Z'), '01/07/2026');
  assert.equal(money(20000).replace(/\s/g, ' '), 'R$ 200,00');
  assert.equal(money(0).replace(/\s/g, ' '), 'R$ 0,00');
  assert.equal(money(undefined), '—');
});

test('exige sessão, impede troca de identidade entre abas e encerra a sessão', async () => {
  assert.equal((await call('exceptions')).status, 401);
  const normal = await login('auditor.norte');
  assert.equal((await call('auth/session', normal)).status, 200);
  assert.equal((await call('exceptions', normal, null, { 'x-session-id': 'antigo' })).status, 401);
  const out = await call('auth/logout', normal, {});
  assert.match(out.headers.get('set-cookie'), /Max-Age=0/i);
});

test('recusa origem diferente, rotas desconhecidas e login com senha inválida', async () => {
  assert.equal((await call('auth/login', null, { username: 'auditor.norte', password: 'errada' })).status, 401);
  assert.equal((await call('auth/login', null, {}, { origin: 'https://exemplo.invalid' })).status, 403);
  assert.equal((await call('admin', await login('auditor.norte'))).status, 404);
});

test('fila e detalhe por regional e dados financeiros em centavos', async () => {
  const north = await login('auditor.norte');
  const south = await login('auditor.sul');
  const list = await (await call('exceptions', north)).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].measurementId, 'B-101');
  const first = await (await call('exceptions/A-1', north)).json();
  assert.ok(isDetail(first, 'A-1'));
  assert.equal(first.calculation.differenceCents, 20000);
  assert.equal(first.clause.sourceId, 'G-101');
  assert.equal((await call('exceptions/A-1', south)).status, 404);
  assert.equal((await call('exceptions/A-2', north)).status, 404);
  assert.equal((await (await call('exceptions/A-2', south)).json()).calculation.differenceCents, 4000);
});

test('destaca a versão devolvida pela linha do tempo no dia da execução', async () => {
  const north = await login('leitor.norte');
  for (const [id, expected] of [['B-101', 'V1'], ['B-102', 'V2']]) {
    const data = await (await call('contracts/C-100/timeline?measurementId=' + id, north)).json();
    assert.equal(data.activeVersion, expected);
  }
  assert.equal((await call('contracts/C-100/timeline?measurementId=B-201', north)).status, 404);
});

test('encaminha a minuta em trechos, preserva acentos e envia perguntas com o boletim', async () => {
  const north = await login('auditor.norte');
  const res = await call('exceptions/A-1/draft', north);
  assert.match(res.headers.get('content-type'), /text\/plain/);
  const chunks = [];
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) chunks.push(chunk);
  assert.ok(chunks.length > 1);
  assert.match(chunks.join(''), /diferença de R\$ 200,00/);
  const q = { question: 'Qual era o preço?', measurementId: 'B-101' };
  const answer = await (await call('contracts/C-100/ask', north, q)).json();
  assert.deepEqual(answer.sourceIds, ['G-101']);
  assert.equal((await call('contracts/C-100/ask', north, { ...q, measurementId: 'B-201' })).status, 404);
  assert.equal((await call('exceptions/A-2/draft', north)).status, 404);
});

test('rejeição estruturada, leitura da decisão, bloqueio de leitor e conflito', async () => {
  const north = await login('auditor.norte');
  const reader = await login('leitor.norte');
  const south = await login('auditor.sul');
  const path = 'exceptions/A-1/decisions';
  const reject = { action: 'REJECT', reasonCode: 'EVIDENCIA_INSUFICIENTE', comment: 'Conferir documento assinado.' };
  assert.equal((await call(path, reader, reject)).status, 403);
  assert.equal((await call(path, south, reject)).status, 404);
  assert.equal((await call(path, north, { action: 'REJECT' })).status, 400);
  assert.equal((await call(path, north, reject)).status, 201);
  const result = await (await call('exceptions/A-1', reader)).json();
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.decision.comment, reject.comment);
  assert.equal((await call(path, north, { action: 'CONFIRM' })).status, 409);
  assert.equal((await call('exceptions/A-2/decisions', south, { action: 'CONFIRM' })).status, 201);
});
