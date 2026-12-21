import { BadGatewayException } from '@nestjs/common';
import { answerQuestion, composeDraft } from './assistant';
import type { ExceptionsService } from './exceptions.service';

const sample: Awaited<ReturnType<ExceptionsService['detail']>> = {
  contractId: 'C-100',
  id: 'B-101',
  measurementId: 'B-101',
  version: 1,
  executedAt: '2026-06-30',
  approvedAt: '2026-07-02',
  issuedAt: '2026-07-05',
  itemCode: 'LIM-01',
  categoryCode: 'LIMPEZA',
  status: 'REJECTED',
  differenceCents: 20000,
  calculation: {
    quantity: '10',
    unitPriceCents: 10000,
    billedUnitPriceCents: 12000,
    expectedCents: 100000,
    billedCents: 120000,
    differenceCents: 20000,
  },
  clause: { sourceId: 'G-101', text: 'Cláusula 4.1. R$ 100,00 por unidade.' },
  decision: {
    action: 'REJECT',
    decidedAt: new Date(),
    decidedBy: 'id-privado',
    reasonCode: 'OUTRO',
    comment: 'Parecer interno',
  },
};

describe('Assistente do contrato', () => {
  const before = process.env;
  const originalFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  const network = jest.fn<
    Promise<Pick<Response, 'ok' | 'status' | 'json'>>,
    Parameters<typeof fetch>
  >();

  beforeEach(() => {
    network.mockReset().mockRejectedValue(new Error('Chamada HTTP inesperada'));
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      writable: true,
      value: network,
    });

    process.env = {
      ...before,
      AI_PROVIDER: 'mock',
      GEMINI_API_KEY: 'chave-ficticia',
      GEMINI_MODEL: 'modelo-de-teste',
    };
  });

  afterEach(() => {
    process.env = before;
    if (originalFetch) {
      Object.defineProperty(globalThis, 'fetch', originalFetch);
    } else {
      Reflect.deleteProperty(globalThis, 'fetch');
    }
  });

  it('explica a diferença com a fonte do boletim sem usar rede no modo mock', async () => {
    const result = await answerQuestion(sample, 'Qual é a diferença?');
    expect(result.sourceIds).toEqual(['G-101']);
    expect(result.answer).toContain('R$ 200,00');
    expect(result.answer).toContain(sample.clause.text);
    expect(network).not.toHaveBeenCalled();
  });

  it('informa a falta de evidência para uma pergunta fora do escopo', async () => {
    const result = await answerQuestion(
      sample,
      'Quem assinou a ata na sede da empresa?',
    );
    expect(result.answer).toContain('não permitem responder');
  });

  it('envia a evidência e os valores, sem a decisão, autor ou comentário', async () => {
    process.env.AI_PROVIDER = 'gemini';
    network.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          candidates: [{ content: { parts: [{ text: 'Minuta de teste' }] } }],
        }),
    });
    const text = await composeDraft(sample, new AbortController().signal);
    expect(network).toHaveBeenCalledTimes(1);
    const body = network.mock.calls[0][1]?.body;
    expect(typeof body).toBe('string');
    expect(text).toBe('Minuta de teste');
    expect(body).toContain('G-101');
    expect(body).toContain('differenceCents');
    expect(body).not.toMatch(
      /id-privado|Parecer interno|REJECT|chave-ficticia/,
    );
  });

  it('encerra a geração simulada quando o cliente sai da tela', async () => {
    const controller = new AbortController();
    const pending = composeDraft(sample, controller.signal);
    controller.abort();
    await expect(pending).resolves.toBe('');
  });

  it('devolve erro controlado quando a IA falha', async () => {
    process.env.AI_PROVIDER = 'gemini';
    network.mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: () => Promise.resolve(null),
    });
    await expect(
      answerQuestion(sample, 'Qual o valor?'),
    ).rejects.toBeInstanceOf(BadGatewayException);
    expect(network).toHaveBeenCalledTimes(1);
  });
});
