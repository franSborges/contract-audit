'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Calculator, CircleCheck, Files, ScrollText, X } from 'lucide-react';
import { useSession } from '../../../components/session';
import { Badge, CopyButton, Loading, Problem } from '../../../components/common';
import { HistoryLine } from '../../../components/timeline';
import { Draft, Questions } from '../../../components/assistant';
import { DecisionBar } from '../../../components/decision';
import { message } from '../../../lib/client';
import { date, isDetail, money, type AlertDetail } from '../../../lib/types';

export default function AlertPage() {
  const { id } = useParams<{ id: string }>();
  return <Audit key={id} id={id} />;
}

function Audit({ id }: { id: string }) {
  const api = useSession();
  const [data, setData] = useState<AlertDetail>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [revision, reload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api.request<AlertDetail>('exceptions/' + encodeURIComponent(id), controller.signal).then(result => {
      if (!isDetail(result, id)) throw new Error('Detalhe incompleto');
      if (!controller.signal.aborted) setData(result);
    }).catch(err => {
      if (!controller.signal.aborted) { setData(undefined); setError(message(err)); }
    }).finally(() => {
      if (!controller.signal.aborted) setSyncing(false);
    });
    return () => controller.abort();
  }, [id, api, revision]);

  function refresh(text: string) {
    setNotice(text);
    setSyncing(true);
    reload(n => n + 1);
  }

  return <>
    <nav className="crumbs" aria-label="Localização">
      <Link href="/"><Files size={16} />Fila de auditoria</Link>
      <span aria-hidden="true">/</span><span>{data?.measurementId || 'Detalhes'}</span>
    </nav>
    {notice && <div role="status" className="notice">
      <CircleCheck size={19} />{notice}
      <button type="button" className="icon-button" aria-label="Dispensar" onClick={() => setNotice('')}><X size={17} /></button>
    </div>}
    {error ? <Problem text={error} retry={() => refresh('')} /> :
      !data ? <Loading>Carregando boletim</Loading> :
        <>
          <header className="audit-heading">
            <div>
              <div className="name-line"><h1>Boletim {data.measurementId}</h1><Badge status={data.status} /></div>
              <div className="meta">
                <span>Contrato <strong>{data.contractId}</strong></span>
                {data.itemCode && <span>Item <strong>{data.itemCode}</strong></span>}
                <span>Execução <strong>{date(data.executedAt)}</strong></span>
                {data.approvedAt && <span>Aprovação <strong>{date(data.approvedAt)}</strong></span>}
                {data.issuedAt && <span>Emissão <strong>{date(data.issuedAt)}</strong></span>}
              </div>
            </div>
            <div className="difference"><span>Diferença apurada</span><strong>{money(data.calculation.differenceCents)}</strong></div>
          </header>
          <HistoryLine data={data} />
          <div className="box panels">
            <Calculation values={data.calculation} />
            <section className="panel evidence" aria-labelledby="clause-title">
              <h2 id="clause-title"><ScrollText size={20} />Cláusula contratual</h2>
              <div className="panel-body">
                <blockquote>{data.clause.text}</blockquote>
                <p className="source">Documento de origem · <strong>{data.clause.sourceId}</strong></p>
              </div>
              <div className="panel-actions"><CopyButton text={data.clause.text} label="Copiar cláusula" /></div>
            </section>
            <Draft id={id} />
          </div>
          <Questions data={data} />
          {syncing ? <Loading>Atualizando decisão</Loading> : <DecisionBar data={data} refresh={refresh} />}
        </>}
  </>;
}

function Calculation({ values }: { values: AlertDetail['calculation'] }) {
  return <section className="panel calculations" aria-labelledby="finance-title">
    <h2 id="finance-title"><Calculator size={20} />Memória de cálculo</h2>
    <div className="panel-body">
      <dl>
        {values.quantity != null && <div><dt>Quantidade medida</dt><dd>{Number(values.quantity).toLocaleString('pt-BR', { maximumFractionDigits: 6 })}</dd></div>}
        {values.unitPriceCents != null && <div><dt>Preço vigente por un.</dt><dd>{money(values.unitPriceCents)}</dd></div>}
        {values.billedUnitPriceCents != null && <div><dt>Preço cobrado por un.</dt><dd>{money(values.billedUnitPriceCents)}</dd></div>}
        <div className="due"><dt>Valor devido</dt><dd>{money(values.expectedCents)}</dd></div>
        <div><dt>Faturado líquido</dt><dd>{money(values.billedCents)}</dd></div>
        <div className="delta"><dt>Diferença</dt><dd>{money(values.differenceCents)}</dd></div>
      </dl>
    </div>
  </section>;
}
