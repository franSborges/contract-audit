'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageSquareText, PencilLine, RefreshCcw, Sparkles } from 'lucide-react';
import { message } from '../lib/client';
import type { AlertDetail, Answer } from '../lib/types';
import { useSession } from './session';
import { CopyButton, Loading, Problem } from './common';

export function Draft({ id }: { id: string }) {
  const api = useSession();
  const [draft, setDraft] = useState('');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [version, retry] = useState(0);
  const [editing, setEditing] = useState(false);
  const [original, setOriginal] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setReady(false);
    setError(false);
    setDraft('');
    setOriginal('');
    setEditing(false);
    api.draft(id, controller.signal, setDraft).then(() => {
      if (!controller.signal.aborted) setReady(true);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [api, id, version]);

  return <section className="panel draft" aria-labelledby="draft-title">
    <h2 id="draft-title"><Sparkles size={20} />Minuta de notificação <span className="ai">IA</span></h2>
    <div className="panel-body">
      {error ? <Problem text="A minuta não foi concluída. O cálculo continua disponível." retry={() => retry(x => x + 1)} /> :
        !draft && !ready ? <div className="writing">
          <Loading>Redigindo minuta…</Loading>
          <div className="skeleton" aria-hidden="true"><i /><i /><i /><i /></div>
        </div> : editing ? <textarea className="editor" autoFocus aria-label="Editar minuta" rows={8}
          value={draft} onChange={e => setDraft(e.target.value)} /> :
          <p className={'draft-text' + (ready ? '' : ' streaming')}>{draft}</p>}
      {ready && <small className="muted">Revise antes de usar. A edição fica apenas nesta tela.</small>}
    </div>
    {ready && <div className="panel-actions">
      {editing ? <>
        <button className="link" onClick={() => { setDraft(original); setEditing(false); }}>Cancelar</button>
        <button className="link" disabled={!draft.trim()} onClick={() => setEditing(false)}><PencilLine size={15} />Concluir edição</button>
      </> : <>
        <CopyButton text={draft} label="Copiar minuta" />
        <button className="link" onClick={() => { setOriginal(draft); setEditing(true); }}><PencilLine size={15} />Editar</button>
      </>}
    </div>}
  </section>;
}

export function Questions({ data }: { data: AlertDetail }) {
  const api = useSession();
  const [question, setQuestion] = useState('');
  const [response, setResponse] = useState<Answer>();
  const [asked, setAsked] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);
  async function ask(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    const controller = new AbortController();
    running.current = controller;
    setBusy(true);
    setAsked(text);
    setResponse(undefined);
    setError('');
    try {
      const result = await api.request<Answer>('contracts/' + encodeURIComponent(data.contractId) + '/ask',
        controller.signal, { measurementId: data.measurementId, question: text });
      if (controller.signal.aborted) return;
      if (!result?.answer?.trim() || !Array.isArray(result.sourceIds)) throw new Error('Resposta incompleta');
      setResponse(result);
      setQuestion('');
    } catch (err) {
      if (!controller.signal.aborted) setError(message(err));
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <section className="box questions" aria-labelledby="ask-title">
    <h2 id="ask-title"><MessageSquareText size={20} />Pergunte sobre o contrato</h2>
    <form onSubmit={ask}>
      <input value={question} onChange={e => setQuestion(e.target.value)} disabled={busy} maxLength={1200}
        placeholder="Qual preço valia no dia da execução?" aria-label="Pergunta sobre o contrato" required />
      <button type="submit" disabled={!question.trim() || busy} className="button secondary">
        {busy ? 'Consultando…' : error ? <><RefreshCcw size={16} />Tentar novamente</> : 'Perguntar'}
      </button>
    </form>
    {error && <Problem text={error} />}
    {response && <div className="answer" aria-live="polite">
      <strong>{asked}</strong><p>{response.answer}</p>
      {response.sourceIds.length > 0 && <small>Fontes · {response.sourceIds.join(', ')}</small>}
    </div>}
  </section>;
}
