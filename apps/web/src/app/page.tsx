'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { FileCheck2, FileSearch, Files, RefreshCcw, Search, X } from 'lucide-react';
import { Badge, Loading, Problem } from '../components/common';
import { useSession } from '../components/session';
import { ApiError, message } from '../lib/client';
import { date, money, title, type AlertRow } from '../lib/types';

const pageSize = 10;
const filters = ['Todos', 'Pendentes', 'Revisados'] as const;

export default function Queue() {
  const api = useSession();
  const [rows, setRows] = useState<AlertRow[]>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<number>(0);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setRows(undefined);
    setPage(0);
    api.request<AlertRow[]>('exceptions', controller.signal).then(data => {
      if (!Array.isArray(data) || data.some(item => item?.id == null || !item.contractId || !item.measurementId)) {
        throw new Error('Lista inválida');
      }
      if (!controller.signal.aborted) setRows(data);
    }).catch(err => {
      if (controller.signal.aborted) return;
      setError(err instanceof ApiError && err.status === 404
        ? 'A lista de alertas ainda não está disponível na API.'
        : message(err));
    });
    return () => controller.abort();
  }, [api, revision]);

  function reload() { setRevision(value => value + 1); }
  const list = rows ?? [];
  const hasStatus = list.length > 0 && list.every(row => !!row.status);
  const hasDate = list.some(row => !!row.executedAt);
  const hasValue = list.some(row => Number.isSafeInteger(row.differenceCents));
  const pending = list.filter(row => row.status === 'PENDING').length;
  const amounts = [list.length, pending, list.length - pending];
  const filtered = list.filter(row => {
    if (hasStatus && filter === 1 && row.status !== 'PENDING') return false;
    if (hasStatus && filter === 2 && row.status === 'PENDING') return false;
    return [row.contractId, row.measurementId, row.categoryCode].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  });

  return <>
    <div className="page-heading">
      <div>
        <h1>Fila de auditoria</h1>
        <p className="muted">Divergências entre os valores contratados e faturados.</p>
      </div>
      <button className="button secondary" onClick={reload} disabled={!rows && !error}>
        <RefreshCcw size={16} />Atualizar
      </button>
    </div>
    {error ? <Problem text={error} retry={reload} /> : !rows ? <Loading>Consultando alertas</Loading> :
      <section className="box queue" aria-label="Alertas da regional">
        <div className="toolbar">
          {hasStatus ? <div className="filters" role="group" aria-label="Filtrar por situação">
            {filters.map((label, index) => <button key={label} type="button" aria-pressed={index === filter}
              onClick={() => { setFilter(index); setPage(0); }}>{label} <span>{amounts[index]}</span></button>)}
          </div> : <h2><Files size={21} />Alertas <span>({rows.length})</span></h2>}
          <div className="with-icon finder">
            <Search size={17} />
            <input value={query} onChange={e => { setQuery(e.target.value); setPage(0); }}
              placeholder="Buscar contrato ou boletim" aria-label="Buscar contrato ou boletim" />
            {query && <button type="button" className="icon-button" aria-label="Limpar busca" onClick={() => {
              setQuery(''); setPage(0);
            }}><X size={16} /></button>}
          </div>
        </div>
        {filtered.length ? <>
          <table className="queue-table">
            <thead><tr>
              <th>Contrato</th><th>Boletim</th>
              {hasDate && <th>Execução</th>}{hasValue && <th>Diferença</th>}
              {hasStatus && <th>Situação</th>}<th><span className="sr-only">Ação</span></th>
            </tr></thead>
            <tbody>{filtered.slice(page * pageSize, (page + 1) * pageSize).map(row => <tr key={row.id}>
              <td><div className="contract-cell">
                <span className="tile"><FileSearch size={21} /></span>
                <div><strong>{row.contractId}</strong>{row.categoryCode && <small>{title(row.categoryCode)}</small>}</div>
              </div></td>
              <td data-label="Boletim">{row.measurementId}</td>
              {hasDate && <td data-label="Execução">{date(row.executedAt)}</td>}
              {hasValue && <td data-label="Diferença" className="amount">{money(row.differenceCents)}</td>}
              {hasStatus && <td data-label="Situação"><Badge status={row.status} /></td>}
              <td><Link href={'/alertas/' + encodeURIComponent(row.id)}
                aria-label={'Abrir boletim ' + row.measurementId}
                className="button compact primary">
                {api.user.role === 'AUDITOR' && row.status === 'PENDING' ? 'Analisar' : 'Ver detalhes'}
              </Link></td>
            </tr>)}</tbody>
          </table>
          <div className="row-foot">
            <span aria-live="polite">{filtered.length} {filtered.length === 1 ? 'alerta' : 'alertas'}</span>
            {filtered.length > pageSize && <div className="pagination">
              <button type="button" className="link" disabled={!page} onClick={() => setPage(page - 1)}>Anterior</button>
              <span>{page + 1} de {Math.ceil(filtered.length / pageSize)}</span>
              <button type="button" className="link" disabled={(page + 1) * pageSize >= filtered.length}
                onClick={() => setPage(page + 1)}>Próxima</button>
            </div>}
          </div>
        </> : <div className="empty">
          <FileCheck2 size={31} />
          <h2>{rows.length ? 'Nenhum resultado' : 'Nenhum alerta na sua regional'}</h2>
          {rows.length > 0 && <button className="link" onClick={() => {
            setFilter(0); setQuery(''); setPage(0);
          }}>Limpar filtros</button>}
        </div>}
      </section>}
  </>;
}
