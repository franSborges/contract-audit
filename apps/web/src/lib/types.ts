export type Identity = {
  role: 'AUDITOR' | 'READER';
  regionalCode: string;
  expiresAt: number;
  sessionId: string;
};

export type Status = 'PENDING' | 'CONFIRMED' | 'REJECTED';
export const statusLabels: Record<Status, string> = {
  PENDING: 'Pendente', CONFIRMED: 'Confirmado', REJECTED: 'Rejeitado',
};

export const reasons: Record<string, string> = {
  EVIDENCIA_INSUFICIENTE: 'Evidência insuficiente',
  COBRANCA_CORRETA: 'Cobrança correta',
  DADOS_INCONSISTENTES: 'Dados inconsistentes',
  OUTRO: 'Outro motivo',
};

export type DecisionInput =
  | { action: 'CONFIRM' }
  | { action: 'REJECT'; reasonCode: string; comment: string };

export type Decision = {
  action: 'CONFIRM' | 'REJECT';
  decidedBy: string;
  decidedAt: string;
  reasonCode?: string;
  comment?: string;
};

export type AlertRow = {
  id: string | number;
  contractId: string;
  measurementId: string;
  status?: Status;
  executedAt?: string;
  differenceCents?: number;
  categoryCode?: string;
};

export type AlertDetail = AlertRow & {
  executedAt: string;
  approvedAt?: string | null;
  issuedAt?: string | null;
  itemCode?: string;
  status: Status;
  calculation: {
    quantity?: number | string;
    unitPriceCents?: number;
    billedUnitPriceCents?: number;
    expectedCents: number;
    billedCents: number;
    differenceCents: number;
  };
  clause: { sourceId: string; text: string };
  decision: Decision | null;
};

export type Timeline = {
  activeVersion: string;
  events: { version: string; effectiveFrom: string; label?: string; documentId?: string }[];
};
export type Answer = { answer: string; sourceIds: string[] };

const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function money(value?: number) {
  return value !== undefined && Number.isSafeInteger(value) ? real.format(value / 100) : '—';
}


export function date(value?: string | null) {
  const parts = value?.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return parts ? [parts[3], parts[2], parts[1]].join('/') : '—';
}
export function stamp(value: string) {
  const instant = new Date(value);
  return Number.isNaN(instant.getTime()) ? '—' : instant.toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}
export function title(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).toLocaleLowerCase('pt-BR');
}

export function isDetail(data: AlertDetail, id: string) {
  return !!data && String(data.id) === id && !!data.contractId && !!data.measurementId &&
    typeof data.executedAt === 'string' && !!data.clause?.text && !!data.clause?.sourceId &&
    Object.hasOwn(statusLabels, data.status) &&
    [data.calculation?.expectedCents, data.calculation?.billedCents, data.calculation?.differenceCents]
      .every(Number.isSafeInteger);
}
