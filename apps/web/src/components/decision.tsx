'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, CircleCheck, CircleX, Eye, X } from 'lucide-react';
import { ApiError, message } from '../lib/client';
import { reasons, stamp, type AlertDetail, type DecisionInput } from '../lib/types';
import { useSession } from './session';
import { Problem } from './common';

export function DecisionBar({ data, refresh }: { data: AlertDetail; refresh: (text: string) => void }) {
  const api = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const writing = useRef<AbortController | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reasonCode, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsRefresh, setNeedsRefresh] = useState(false);
  useEffect(() => () => writing.current?.abort(), []);

  if (data.status !== 'PENDING') {
    const decision = data.decision;
    const confirmed = data.status === 'CONFIRMED';
    return <section className="box recorded">
      <h2>{confirmed ? <CircleCheck size={22}/> : <CircleX size={22}/>}
        {confirmed ? 'Divergência confirmada' : 'Alerta rejeitado'}
      </h2>
      {decision && <>
        <p className="muted">Registrado por {decision.decidedBy} em {stamp(decision.decidedAt)}</p>
        {decision.reasonCode && <strong>{reasons[decision.reasonCode] ?? decision.reasonCode}</strong>}
        {decision.comment && <p className="comment">{decision.comment}</p>}
      </>}
    </section>;
  }

  if (api.user.role !== 'AUDITOR') {
    return <aside className="box reader"><Eye size={19}/>Somente leitura. A decisão cabe a um auditor da regional.</aside>;
  }

  function open(reject: boolean) {
    setRejecting(reject);
    setComment('');
    setReason('');
    setError('');
    setNeedsRefresh(false);
    dialog.current?.showModal();
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (writing.current || (rejecting && (!reasonCode || !comment.trim()))) return;
    const body: DecisionInput = rejecting
      ? { action: 'REJECT', reasonCode, comment: comment.trim() }
      : { action: 'CONFIRM' };
    const controller = new AbortController();
    writing.current = controller;
    setBusy(true);
    setError('');
    try {
      await api.request('exceptions/' + encodeURIComponent(data.id) + '/decisions', controller.signal, body);
      if (controller.signal.aborted) return;
      dialog.current?.close();
      refresh('Decisão registrada. Nenhuma notificação foi enviada.');
    } catch (err) {
      if (controller.signal.aborted) return;
      const code = err instanceof ApiError ? err.status : 0;
      const unknown = !code || code >= 500;
      setNeedsRefresh(unknown || code === 409);
      setError(unknown ? 'Não foi possível confirmar a gravação. Consulte a situação antes de tentar outra vez.' : message(err));
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      writing.current = null;
    }
  }

  return <>
    <section className="box decision">
      <div><h2>Decisão da auditoria</h2><p className="muted">A decisão fica registrada neste boletim.</p></div>
      <div className="decision-actions">
        <button className="button reject" onClick={() => open(true)}><CircleX size={18}/>Rejeitar alerta</button>
        <button className="button primary" onClick={() => open(false)}><Check size={19}/>Confirmar divergência</button>
      </div>
    </section>
    <dialog ref={dialog} aria-labelledby="decision-title" onCancel={e => { if (busy) e.preventDefault(); }}>
      <form className="decision-form" onSubmit={submit}>
        <div className="dialog-title">
          <h2 id="decision-title">{rejecting ? 'Rejeitar alerta' : 'Confirmar divergência'}</h2>
          <button className="icon-button" type="button" disabled={busy} aria-label="Fechar"
            onClick={() => dialog.current?.close()}><X size={20}/></button>
        </div>
        <p className="muted">Contrato {data.contractId} · Boletim {data.measurementId}</p>
        {rejecting ? <>
          <label className="field">Motivo
            <span className="select-wrap">
              <select required value={reasonCode} disabled={busy} onChange={e => setReason(e.target.value)}>
                <option value="">Selecione um motivo</option>
                {Object.entries(reasons).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
              </select><ChevronDown size={17} aria-hidden="true"/>
            </span>
          </label>
          <label className="field">Justificativa
            <textarea rows={4} required maxLength={1500} value={comment} disabled={busy}
              placeholder="Explique o que motivou a rejeição." onChange={e => setComment(e.target.value)}/>
          </label>
        </> : <p>Ao confirmar, você registra que a cobrança excede o valor devido. A minuta não será enviada.</p>}
        <small className="muted">A decisão é definitiva.</small>
        {error && <Problem text={error}/>}
        <div className="decision-actions">
          <button type="button" className="button secondary" disabled={busy}
            onClick={() => dialog.current?.close()}>Cancelar</button>
          {needsRefresh ? <button type="button" className="button primary"
            onClick={() => { dialog.current?.close(); refresh(''); }}>Consultar situação</button> :
            <button type="submit" className={'button ' + (rejecting ? 'danger' : 'primary')}
              disabled={busy || (rejecting && (!reasonCode || !comment.trim()))}>
              {busy ? 'Registrando…' : rejecting ? 'Registrar rejeição' : 'Confirmar decisão'}
            </button>}
        </div>
      </form>
    </dialog>
  </>;
}
