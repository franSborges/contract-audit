import { resolvePrice } from './resolver-price';

describe('resolvePrice', () => {
  const prices = [
    {
      contractId: 'C-100',
      itemCode: 'LIM-01',
      version: 1,
      unitPrice: '100.00',
      validFrom: new Date('2026-01-01'),
      validTo: null,
    },
    {
      contractId: 'C-100',
      itemCode: 'LIM-01',
      version: 2,
      unitPrice: '120.00',
      validFrom: new Date('2026-07-01'),
      validTo: null,
    },
  ];

  it('deve utilizar o preço anterior ao reajuste', () => {
    const result = resolvePrice(
      prices,
      'C-100',
      'LIM-01',
      new Date('2026-06-30'),
    );

    expect(result?.unitPrice).toBe('100.00');
  });

  it('deve utilizar o novo preço no início do reajuste', () => {
    const result = resolvePrice(
      prices,
      'C-100',
      'LIM-01',
      new Date('2026-07-01'),
    );

    expect(result?.unitPrice).toBe('120.00');
  });

  it('deve retornar null quando não houver preço vigente', () => {
    const result = resolvePrice(
      prices,
      'C-100',
      'LIM-01',
      new Date('2025-12-31'),
    );

    expect(result).toBeNull();
  });

  it('deve ignorar preços de outros contratos', () => {
    const result = resolvePrice(
      prices,
      'C-200',
      'LIM-01',
      new Date('2026-07-01'),
    );

    expect(result).toBeNull();
  });
});
