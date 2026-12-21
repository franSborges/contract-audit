'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, Check, History } from 'lucide-react';
import { message } from '../lib/client';
import { date, type AlertDetail, type Timeline } from '../lib/types';
import { useSession } from './session';
import { Loading, Problem } from './common';

export function HistoryLine({ data }: { data: AlertDetail }) {
  const api = useSession();
  const [timeline, setTimeline] = useState<Timeline>();
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const path = 'contracts/' + encodeURIComponent(data.contractId) + '/timeline?measurementId=' +
      encodeURIComponent(data.measurementId);
    setError('');
    api.request<Timeline>(path, controller.signal).then(result => {
      if (!Array.isArray(result.events) || !result.activeVersion ||
        !result.events.some(event => event.version === result.activeVersion)) throw new Error('Histórico incompleto');
      if (!controller.signal.aborted) setTimeline(result);
    }).catch(e => { if (!controller.signal.aborted) setError(message(e)); });
    return () => controller.abort();
  }, [data.contractId, data.measurementId, api, attempt]);

  const events = (timeline?.events ?? []).map(event => ({
    date: event.effectiveFrom,
    active: event.version === timeline?.activeVersion,
    title: event.label || (event.version === 'V1' ? 'Contrato original' : 'Alteração contratual'),
    version: event.version,
  }));
  events.push({ date: data.executedAt, active: false, title: 'Execução do serviço', version: '' });
  events.sort((a, b) => a.date.slice(0, 10).localeCompare(b.date.slice(0, 10)));

  return <section className="box timeline" aria-labelledby="timeline-title">
    <h2 id="timeline-title"><History size={20} />Linha do tempo contratual</h2>
    {error ? <Problem text={error} retry={() => retry(n => n + 1)} /> :
      !timeline ? <Loading>Carregando versões</Loading> :
        <ol>{events.map((event, i) => <li key={i}
          className={event.active ? 'active' : !event.version ? 'service' : ''}>
          <span className="point">{event.active ? <Check size={15} /> : !event.version ? <CalendarDays size={14} /> : null}</span>
          <time dateTime={event.date}>{date(event.date)}</time>
          <strong>{event.version && <span>{event.version} · </span>}{event.title}</strong>
          {event.active && <span className="valid">Vigente na execução</span>}
        </li>)}</ol>}
  </section>;
}
