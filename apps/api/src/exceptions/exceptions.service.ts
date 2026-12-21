import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthRequest } from '../auth/access.guards';
import { resolvePrice } from '../contracts/resolver-price';
import { calculateAudit } from '../contracts/calculate-audit';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { DecisionDto } from './requests';

type Tx = Prisma.TransactionClient;
type SessionUser = NonNullable<AuthRequest['user']>;
const snapshot = { isolationLevel: 'RepeatableRead' } as const;
const date = (d: Date) => d.toISOString().slice(0, 10);
const cents = (p: Prisma.Decimal) =>
  p.times(100).toDecimalPlaces(0, 4).toNumber();

const eventLabels = {
  ORIGINAL: 'Contrato original',
  PRICE_CHANGE: 'Reajuste de preço',
  BUDGET_CHANGE: 'Alteração de verba',
  EXTENSION: 'Prorrogação',
  SUSPENSION: 'Suspensão',
  EARLY_TERMINATION: 'Encerramento antecipado',
};

@Injectable()
export class ExceptionsService {
  constructor(private readonly prisma: PrismaService) { }

  private async load(
    tx: Tx,
    regionalCode: string,
    measurementId?: string,
    contractId?: string,
  ) {
    const contracts = await tx.contract.findMany({
      where: { regionalCode, ...(contractId ? { id: contractId } : {}) },
      select: { id: true, categoryCode: true },
    });
    if (!contracts.length) return [];
    const categories = new Map(contracts.map((c) => [c.id, c.categoryCode]));
    const scope = { contractId: { in: [...categories.keys()] } };
    const measurements = await tx.measurement.findMany({
      where: { ...scope, ...(measurementId ? { id: measurementId } : {}) },
      include: { movements: { where: scope } },
      orderBy: [{ executedAt: 'asc' }, { id: 'asc' }],
    });
    if (!measurements.length) return [];
    const ids = [...new Set(measurements.map((m) => m.contractId))];
    const prices = await tx.contractPrice.findMany({
      where: { contractId: { in: ids } },
    });
    const decisions = await tx.auditDecision.findMany({
      where: {
        regionalCode,
        contractId: { in: ids },
        ...(measurementId ? { measurementId } : {}),
      },
    });
    const byId = new Map(
      decisions.map((d) => [
        JSON.stringify([d.contractId, d.measurementId]),
        d,
      ]),
    );
    const byContract = new Map<string, typeof prices>();
    for (const price of prices) {
      const group = byContract.get(price.contractId) ?? [];
      group.push(price);
      byContract.set(price.contractId, group);
    }
    return measurements.flatMap((m) => {
      const history = byContract.get(m.contractId) ?? [];
      const movements = m.movements.filter(
        (f) => f.contractId === m.contractId,
      );
      const audit = calculateAudit(m, history, movements);
      if (!audit) return [];
      const decision = byId.get(JSON.stringify([m.contractId, m.id])) ?? null;
      const status = !decision
        ? 'PENDING'
        : decision.action === 'CONFIRM'
          ? 'CONFIRMED'
          : 'REJECTED';
      const summary = {
        id: m.id,
        measurementId: m.id,
        contractId: m.contractId,
        status,
        categoryCode: categories.get(m.contractId),
        executedAt: date(m.executedAt),
        differenceCents: audit.differenceCents,
      };
      return [{ m, audit, history, movements, decision, summary }];
    });
  }

  list(regionalCode: string) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await this.load(tx, regionalCode);
      return rows.filter((r) => r.audit.hasOvercharge).map((r) => r.summary);
    }, snapshot);
  }

  private async find(tx: Tx, regional: string, id: string, contract?: string) {
    if (typeof id !== 'string' || !id.trim())
      throw new BadRequestException('Informe o boletim.');
    const rows = await this.load(tx, regional, id, contract);
    if (rows.length !== 1) throw new NotFoundException();
    return rows[0];
  }

  async timeline(regional: string, contract: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const { audit } = await this.find(tx, regional, id, contract);
      const events = await tx.contractEvent.findMany({
        where: { contractId: contract },
        orderBy: [{ effectiveFrom: 'asc' }, { version: 'asc' }],
      });
      return {
        activeVersion: 'V' + audit.version,
        events: events.map((e) => ({
          version: 'V' + e.version,
          effectiveFrom: date(e.effectiveFrom),
          documentId: e.documentId,
          label: eventLabels[e.type],
        })),
      };
    }, snapshot);
  }

  private async context(
    tx: Tx,
    regional: string,
    id: string,
    contract?: string,
  ) {
    const { m, audit, history, movements, summary, decision } = await this.find(
      tx,
      regional,
      id,
      contract,
    );
    if (!contract && !audit.hasOvercharge) throw new NotFoundException();
    const event = await tx.contractEvent.findFirst({
      where: { contractId: m.contractId, version: audit.version },
    });
    if (!event?.documentId)
      throw new NotFoundException('Documento indisponível.');
    const doc = await tx.document.findFirst({
      where: { contractId: m.contractId, id: event.documentId },
      select: { id: true, extractedText: true },
    });
    const price = resolvePrice(history, m.contractId, m.itemCode, m.executedAt);
    if (!doc?.extractedText || !price)
      throw new NotFoundException('Evidência indisponível.');
    const invoices = movements.filter((f) => f.type === 'FATURA');
    const invoice = invoices.length === 1 ? invoices[0] : undefined;

    return {
      ...summary,
      version: audit.version,
      itemCode: m.itemCode,
      approvedAt: m.approvedAt ? date(m.approvedAt) : null,
      issuedAt: invoice ? date(invoice.issuedAt) : null,
      calculation: {
        quantity: m.quantity.toString(),
        unitPriceCents: cents(price.unitPrice),
        billedUnitPriceCents: invoice
          ? cents(invoice.billedUnitPrice)
          : undefined,
        expectedCents: audit.expectedCents,
        billedCents: audit.billedCents,
        differenceCents: audit.differenceCents,
      },
      clause: { sourceId: doc.id, text: doc.extractedText },
      decision: decision && {
        action: decision.action,
        decidedBy: decision.decidedBy,
        decidedAt: decision.decidedAt,
        reasonCode: decision.reasonCode,
        comment: decision.comment,
      },
    };
  }

  detail(regional: string, id: string) {
    return this.prisma.$transaction(
      (tx) => this.context(tx, regional, id),
      snapshot,
    );
  }

  forQuestion(regional: string, contract: string, id: string) {
    return this.prisma.$transaction(
      (tx) => this.context(tx, regional, id, contract),
      snapshot,
    );
  }

  async decide(user: SessionUser, id: string, body: DecisionDto) {
    if (user.role !== 'AUDITOR') throw new ForbiddenException();
    if (
      body.action === 'CONFIRM' &&
      (body.comment !== undefined || body.reasonCode !== undefined)
    ) {
      throw new BadRequestException('A confirmação recebe apenas a ação.');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const detail = await this.context(tx, user.regionalCode, id);
        if (detail.decision) throw new ConflictException('Alerta já revisado.');
        const totals = detail.calculation;
        return tx.auditDecision.create({
          select: {
            action: true,
            decidedBy: true,
            decidedAt: true,
            reasonCode: true,
            comment: true,
          },
          data: {
            contractId: detail.contractId,
            measurementId: detail.measurementId,
            regionalCode: user.regionalCode,
            version: detail.version,
            sourceId: detail.clause.sourceId,
            action: body.action,
            reasonCode: body.reasonCode,
            comment: body.comment?.trim(),
            decidedBy: user.sub,
            expectedCents: totals.expectedCents,
            billedCents: totals.billedCents,
            differenceCents: totals.differenceCents,
          },
        });
      }, snapshot);
    } catch (err) {
      if (err instanceof Error && 'code' in err && err.code === 'P2002') {
        throw new ConflictException('Alerta já revisado.');
      }
      throw err;
    }
  }
}
