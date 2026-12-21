import 'dotenv/config';
import { hash } from 'bcryptjs';
import { deepStrictEqual } from 'node:assert/strict';
import data from '../../../data/origens.json';
import type { Prisma } from '../src/generated/prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import { calculateAudit } from '../src/contracts/calculate-audit';

const db = new PrismaService();

function date(value: string): Date {
    const [day, month, year] = value.split('/');
    const iso = `${year}-${month}-${day}`;

    const parsed = new Date(iso + 'T00:00:00Z');

    if (parsed.toISOString().slice(0, 10) !== iso) {
        throw new Error(`Data inválida: ${value}`);
    }

    return parsed;
}

const links: Record<string, [version: number, documentId: string]> = {
    'C-100:base': [1, 'G-101'],
    'C-100:1': [2, 'G-102'],
    'C-200:base': [1, 'G-201'],
};

async function main() {
    const password = process.env.PASSWORD_DEMO

    if (!password) {
        throw new Error('Defina PASSWORD_DEMO no .env da API');
    }

    const accounts = [
        {
            username: 'auditor.norte',
            role: 'AUDITOR',
            regionalCode: 'NORTE',
        },
        {
            username: 'leitor.norte',
            role: 'READER',
            regionalCode: 'NORTE',
        },
        {
            username: 'auditor.sul',
            role: 'AUDITOR',
            regionalCode: 'SUL',
        },
    ] as const;


    const users = await Promise.all(
        accounts.map(async (account) => ({
            ...account,
            passwordHash: await hash(password, 12),
        })),
    );


    const contracts = data.tb_contratos_mestre.map((c) => ({
        id: c.cd_contrato,
        categoryCode: c.cd_categoria,
        regionalCode: c.cd_regional,
        originalStart: date(c.dt_inicio_orig),
        originalEnd: date(c.dt_fim_orig),
        initialCeiling: c.vl_teto_inicial,
    }));

    const regions = contracts.map((c) => ({
        code: c.regionalCode,
    }));

    const documents = data.tb_anexos_ged.map((d) => ({
        id: d.id_anexo,
        contractId: d.cd_contrato,
        type: d.tp_documento,
        fileName: d.nm_arquivo,
        uploadedAt: date(d.dt_upload),
        extractedText: d.conteudo_extraido_txt,
    }));

    const events: Prisma.ContractEventCreateManyInput[] = [];

    const prices = data.tb_itens_lpu_origem.map((p) => {
        const contractId = p.cd_contrato;

        const key = `${contractId}:${p.nr_aditivo_origem ?? 'base'}`;

        const link = links[key];

        if (!link) {
            throw new Error(`Vínculo não definido: ${key}`);
        }

        const [version, documentId] = link;

        const validFrom = date(p.dt_inicio_vigencia);

        events.push({
            contractId,
            version,
            documentId,
            type: p.nr_aditivo_origem === null ? 'ORIGINAL' : 'PRICE_CHANGE',
            effectiveFrom: validFrom,
        });

        return {
            sourceId: p.id_seq,
            contractId,
            version,
            itemCode: p.cd_item_servico,
            unitPrice: p.vl_unitario,
            validFrom,
            validTo: p.dt_fim_vigencia ? date(p.dt_fim_vigencia) : null,
        };
    });

    const measurements = data.tb_medicoes_campo.map((m) => ({
        id: m.id_boletim,
        contractId: m.cd_contrato,
        itemCode: m.cd_item_servico,
        executedAt: date(m.dt_execucao_servico),
        approvedAt: m.dt_aprovacao_campo ? date(m.dt_aprovacao_campo) : null,
        quantity: m.qtd_medida,
        slaPercent: m.pct_sla_atingido,
    }));

    const movements = data.tb_faturas_sap.map(
        (f, index): Prisma.InvoiceMovementCreateManyInput => {
            const type = f.tp_movimento;

            if (type !== 'FATURA' && type !== 'ESTORNO') {
                throw new Error(`Movimento inválido: ${type}`);
            }

            return {
                id: `kit-sap-${index + 1}`,
                miroNumber: f.nr_doc_miro,
                contractId: f.cd_contrato,
                measurementId: f.id_boletim_ref,
                type,
                issuedAt: date(f.dt_emissao_nf),
                billedQuantity: f.qtd_faturada,
                billedUnitPrice: f.vl_unitario_cobrado,
                amount: f.vl_total_movimento,
            };
        },
    );

    const report = await db.$transaction(async (tx) => {
        const opts = { skipDuplicates: true };

        const writes = [
            await tx.regional.createMany({ data: regions, ...opts }),
            await tx.user.createMany({ data: users, ...opts }),
            await tx.contract.createMany({ data: contracts, ...opts }),
            await tx.document.createMany({ data: documents, ...opts }),
            await tx.contractEvent.createMany({ data: events, ...opts }),
            await tx.contractPrice.createMany({ data: prices, ...opts }),
            await tx.measurement.createMany({ data: measurements, ...opts }),
            await tx.invoiceMovement.createMany({ data: movements, ...opts }),
        ];

        const storedPrices = await tx.contractPrice.findMany({
            where: {
                contractId: {
                    in: contracts.map((c) => c.id),
                },
            },
        });

        const stored = await tx.measurement.findMany({
            where: {
                OR: measurements.map(({ id, contractId }) => ({
                    id,
                    contractId,
                })),
            },
            include: {
                movements: true,
            },
            orderBy: {
                id: 'asc',
            },
        });

        const rows = stored.map((measurement) => {
            const result = calculateAudit(
                measurement,
                storedPrices,
                measurement.movements,
            );

            if (!result) {
                throw new Error(`Auditoria incompleta: ${measurement.id}`);
            }

            return {
                id: measurement.id,
                ...result,
            };
        });

        deepStrictEqual(
            rows.map((r) => [r.id, r.version, r.differenceCents]),
            [
                ['B-101', 1, 20000],
                ['B-102', 2, 0],
                ['B-201', 1, 4000],
            ],
        );

        return {
            rows,
            inserted: writes.reduce((sum, write) => sum + write.count, 0),
        };
    });

    console.log('Registros inseridos:', report.inserted);
    console.table(report.rows);
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
