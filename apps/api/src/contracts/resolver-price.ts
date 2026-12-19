import type { ContractPrice } from '../generated/prisma/client';

type PricePeriod = Pick<
    ContractPrice,
    'contractId' | 'itemCode' | 'validFrom' | 'validTo' | 'version'
>;

export function resolvePrice<T extends PricePeriod>(
    prices: readonly T[],
    contractId: string,
    itemCode: string,
    executedAt: Date,
): T | null {
    const applicable = prices.filter(
        (price) =>
            price.contractId === contractId &&
            price.itemCode === itemCode &&
            price.validFrom <= executedAt &&
            (price.validTo === null || executedAt <= price.validTo),
    );

    applicable.sort(
        (a, b) =>
            b.validFrom.getTime() - a.validFrom.getTime() ||
            b.version - a.version,
    );

    return applicable[0] ?? null;
}