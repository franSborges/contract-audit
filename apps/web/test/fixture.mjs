import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';

const accounts = new Map([
  ['auditor.norte', { role: 'AUDITOR', regionalCode: 'NORTE' }],
  ['auditor.sul', { role: 'AUDITOR', regionalCode: 'SUL' }],
  ['leitor.norte', { role: 'READER', regionalCode: 'NORTE' }],
]);

function sample() {
  return [
    {
      regionalCode: 'NORTE', id: 'A-1', contractId: 'C-100', measurementId: 'B-101', categoryCode: 'Limpeza',
      executedAt: '2026-06-30', approvedAt: '2026-07-02', issuedAt: '2026-07-05', itemCode: 'LIM-01',
      calculation: {
        quantity: 10, unitPriceCents: 10000, billedUnitPriceCents: 12000,
        expectedCents: 100000, billedCents: 120000, differenceCents: 20000
      },
      clause: { sourceId: 'G-101', text: 'Cláusula 4.1. A partir de 01/01/2026, o serviço LIM-01 será remunerado a R$ 100,00 por unidade executada.' },
      status: 'PENDING', decision: null,
    },
    {
      regionalCode: 'SUL', id: 'A-2', contractId: 'C-200', measurementId: 'B-201', categoryCode: 'Manutenção',
      executedAt: '2026-08-10', approvedAt: '2026-08-12', issuedAt: '2026-08-13', itemCode: 'MAN-01',
      calculation: {
        quantity: 4, unitPriceCents: 8000, billedUnitPriceCents: 9000,
        expectedCents: 32000, billedCents: 36000, differenceCents: 4000
      },
      clause: { sourceId: 'G-201', text: 'Cláusula 3.2. A partir de 01/01/2026, o valor do serviço MAN-01 é de R$ 80,00 por unidade executada.' },
      status: 'PENDING', decision: null,
    },
  ];
}

export async function startFixture({ delay = 5200 } = {}) {
  const records = sample();
  const sessions = new Map();
  const server = createServer(async (req, res) => {
    const send = (code, body = {}) => {
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
      res.end(JSON.stringify(body));
    };
    const url = new URL(req.url, 'http://127.0.0.1');
    let raw = '';
    for await (const buffer of req) raw += buffer;
    let body = {};
    try { body = JSON.parse(raw || '{}'); } catch { return send(400); }
    if (!body || typeof body !== 'object') return send(400);

    if (url.pathname === '/auth/login' && req.method === 'POST') {
      if (!body.username || !body.password || Object.keys(body).length !== 2) return send(400);
      const user = accounts.get(body.username);
      if (!user || body.password !== 'local-demo-123') return send(401);
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const claims = { sub: body.username, ...user, exp };
      const token = 'demo.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.' + randomBytes(24).toString('hex');
      sessions.set(token, claims);
      return send(200, { accessToken: token });
    }

    const user = sessions.get(req.headers.authorization?.slice(7));
    if (!user || user.exp * 1000 <= Date.now()) return send(401);
    const row = records.find(item => item.regionalCode === user.regionalCode);
    const root = '/exceptions/' + row.id;
    const contract = '/contracts/' + row.contractId;
    const north = row.regionalCode === 'NORTE';
    const read = req.method === 'GET';

    if (read && url.pathname === '/exceptions') {
      const { id, contractId, measurementId, executedAt, status, categoryCode, calculation } = row;
      return send(200, [{
        id, contractId, measurementId, executedAt, status, categoryCode,
        differenceCents: calculation.differenceCents
      }]);
    }
    if (read && url.pathname === root) return send(200, row);
    if (read && url.pathname === contract + '/timeline') {
      const id = url.searchParams.get('measurementId');
      if (id !== row.measurementId && !(north && id === 'B-102')) return send(404);
      const events = [{ version: 'V1', effectiveFrom: '2026-01-01', label: 'Contrato original' }];
      if (north) events.push({ version: 'V2', effectiveFrom: '2026-07-01', label: 'Reajuste de preço' });
      return send(200, { activeVersion: id === 'B-102' ? 'V2' : 'V1', events });
    }
    if (read && url.pathname === root + '/draft') {
      const parts = [
        'Prezados,\n\n',
        'Na análise do boletim ' + row.measurementId + ', referente ao contrato ' + row.contractId + ', ',
        north ? 'identificamos uma diferença de R$ 200,00. ' : 'identificamos uma diferença de R$ 40,00. ',
        north ? 'A cláusula 4.1 prevê R$ 100,00 por unidade em 30/06/2026. ' : 'A cláusula 3.2 prevê R$ 80,00 por unidade em 10/08/2026. ',
        'Solicitamos a revisão da cobrança ou o envio dos documentos que justifiquem o valor faturado.\n\n',
        'Atenciosamente,\nEquipe de auditoria',
      ];
      await wait(delay);
      if (res.destroyed) return;
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
      for (const part of parts) {
        if (res.destroyed) return;
        res.write(part);
        await wait(Math.min(180, delay));
      }
      return res.end();
    }
    if (!read && url.pathname === contract + '/ask') {
      if (row.measurementId !== body.measurementId) return send(404);
      if (!body.question?.trim()) return send(400);
      const q = body.question.toLocaleLowerCase('pt-BR');
      const sourceIds = [row.clause.sourceId];
      if (/diferença|divergência|a mais/.test(q)) return send(200, {
        sourceIds,
        answer: north ? 'O valor devido é R$ 1.000,00. Foram faturados R$ 1.200,00, com diferença de R$ 200,00.'
          : 'O valor devido é R$ 320,00. Foram faturados R$ 360,00, com diferença de R$ 40,00.'
      });
      if (/preço|valor|unitário|cláusula|competência/.test(q)) return send(200, {
        sourceIds, answer: north ?
          'Na execução em 30/06/2026, valia R$ 100,00 por unidade, conforme a cláusula 4.1. O reajuste passou a valer em 01/07/2026.'
          : 'Na execução em 10/08/2026, valia R$ 80,00 por unidade, conforme a cláusula 3.2.'
      });
      return send(200, { answer: 'Esta demonstração só tem exemplos sobre preço, cláusula e diferença de cobrança.', sourceIds: [] });
    }
    if (!read && url.pathname === root + '/decisions') {
      if (user.role !== 'AUDITOR') return send(403);
      if (row.decision) return send(409);
      if (!['CONFIRM', 'REJECT'].includes(body.action) ||
        (body.action === 'REJECT' && (!body.reasonCode || !body.comment?.trim()))) return send(400);
      row.decision = { action: body.action, decidedBy: user.sub, decidedAt: new Date().toISOString() };
      if (body.action === 'REJECT') Object.assign(row.decision, { reasonCode: body.reasonCode, comment: body.comment.trim() });
      row.status = body.action === 'CONFIRM' ? 'CONFIRMED' : 'REJECTED';
      return send(201, row.decision);
    }
    return send(404);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    stop() { server.close(); server.closeAllConnections(); },
  };
}
