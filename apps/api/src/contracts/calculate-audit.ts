import {
    Prisma,
    type ContractPrice,
    type InvoiceMovement,
    type Measurement,
} from '../generated/prisma/client';

import { resolvePrice } from './resolver-price';

type AuditMeasurement = Pick<
    Measurement,
    'id' | 'contractId' | 'itemCode' | 'executedAt' | 'quantity'
>;

type AuditMovement = Pick<
    InvoiceMovement,
    'contractId' | 'measurementId' | 'type' | 'amount'
>;

function toCents(value: Prisma.Decimal): number {
    const cents = value.mul(100).toNumber();

    if (!Number.isSafeInteger(cents)) {
        throw new RangeError('Valor inválido para conversão em centavos');
    }

    return cents;
}

export function calculateAudit(
    measurement: AuditMeasurement,
    prices: readonly ContractPrice[],
    movements: readonly AuditMovement[],
) {
    const { id, contractId, itemCode, executedAt, quantity } = measurement;

    const price = resolvePrice(
        prices,
        contractId,
        itemCode,
        executedAt,
    );

    if (!price) return null;

    const linked = movements.filter(
        (movement) =>
            movement.contractId === contractId &&
            movement.measurementId === id,
    );

    if (!linked.length) return null;

    const expected = quantity
        .mul(price.unitPrice)
        .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    const billed = linked.reduce(
        (sum, movement) =>
            movement.type === 'ESTORNO'
                ? sum.minus(movement.amount)
                : sum.plus(movement.amount),
        new Prisma.Decimal(0),
    );

    const differenceCents = toCents(billed.minus(expected));

    return {
        version: price.version,
        expectedCents: toCents(expected),
        billedCents: toCents(billed),
        differenceCents,
        hasOvercharge: differenceCents > 0,
    };
}