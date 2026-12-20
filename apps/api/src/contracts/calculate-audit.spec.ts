import { Prisma } from '../generated/prisma/client';
import { calculateAudit } from './calculate-audit';

describe('calculateAudit', () => {
  const Decimal = Prisma.Decimal;

  const measurement = {
    id: 'B-101',
    contractId: 'C-100',
    itemCode: 'LIM-01',
    executedAt: new Date('2026-06-30'),
    quantity: new Decimal(10),
  };

  const prices = [
    {
      sourceId: 1,
      contractId: 'C-100',
      itemCode: 'LIM-01',
      version: 1,
      unitPrice: new Decimal(100),
      validFrom: new Date('2026-01-01'),
      validTo: null,
    },
    {
      sourceId: 2,
      contractId: 'C-100',
      itemCode: 'LIM-01',
      version: 2,
      unitPrice: new Decimal(120),
      validFrom: new Date('2026-07-01'),
      validTo: null,
    },
  ];

  const invoice = {
    miroNumber: 'NF-101',
    contractId: 'C-100',
    measurementId: 'B-101',
    type: 'FATURA' as const,
    amount: new Decimal(1200),
  };

  it('deve identificar cobrança indevida de R$ 200', () => {
    const result = calculateAudit(
      measurement,
      prices,
      [invoice],
    );

    expect(result).toEqual({
      version: 1,
      expectedCents: 100000,
      billedCents: 120000,
      differenceCents: 20000,
      hasOvercharge: true,
    });
  });

  it('deve considerar o estorno como valor negativo', () => {
    const reversal = {
      ...invoice,
      type: 'ESTORNO' as const,
      amount: new Decimal(200),
    };

    const result = calculateAudit(
      measurement,
      prices,
      [invoice, reversal],
    );

    expect(result?.billedCents).toBe(100000);
    expect(result?.differenceCents).toBe(0);
    expect(result?.hasOvercharge).toBe(false);
  });

  it('deve ignorar faturas sem boletim vinculado', () => {
    const result = calculateAudit(measurement, prices, [
      { ...invoice, measurementId: null },
    ]);

    expect(result).toBeNull();
  });

  it('deve retornar null quando não houver preço vigente', () => {
    const result = calculateAudit(
      measurement,
      [],
      [invoice],
    );

    expect(result).toBeNull();
  });

  it('deve ignorar movimentos de outro contrato', () => {
    const result = calculateAudit(measurement, prices, [
      { ...invoice, contractId: 'C-200' },
    ]);

    expect(result).toBeNull();
  });

  it('deve somar lançamentos com o mesmo número MIRO', () => {
    const result = calculateAudit(measurement, prices, [
      { ...invoice, amount: new Decimal(600) },
      { ...invoice, amount: new Decimal(600) },
    ]);

    expect(result?.billedCents).toBe(120000);
    expect(result?.differenceCents).toBe(20000);
  });
});