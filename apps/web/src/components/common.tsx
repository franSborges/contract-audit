'use client';

import { useEffect, useState } from 'react';
import { Check, CircleAlert, Copy, LoaderCircle, RefreshCcw } from 'lucide-react';
import { statusLabels, type Status } from '../lib/types';

export function Brand() {
  return <span className="brand">
    <svg width="34" height="38" viewBox="0 0 34 38" fill="none" aria-hidden="true">
      <path d="M2 2h18l8 8v10L13 35H2z" fill="#9cefc1" />
      <path d="m8 18 6 6L32 6" stroke="#103438" strokeWidth="5" />
      <path d="M17 35 32 20v15z" fill="#41c29b" />
    </svg>
    <span>Contract <b>Audit</b></span>
  </span>;
}

export function Loading({ children }: { children: React.ReactNode }) {
  return <div className="loading" role="status"><LoaderCircle className="spin" size={20} />{children}</div>;
}

export function Problem({ text, retry }: { text: string; retry?: () => void }) {
  return <div className="problem" role="alert">
    <CircleAlert size={18} /><span>{text}</span>
    {retry && <button type="button" className="link" onClick={retry}><RefreshCcw size={15} />Tentar novamente</button>}
  </div>;
}

export function Badge({ status }: { status?: Status }) {
  if (!status || !Object.hasOwn(statusLabels, status)) return <span>—</span>;
  return <span className={'badge ' + status}><i />{statusLabels[status]}</span>;
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [result, setResult] = useState('');
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(''), 2500);
    return () => clearTimeout(timer);
  }, [result]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult('Copiado');
    } catch {
      setResult('Selecione e copie o texto');
    }
  }
  return <button className="link" type="button" disabled={!text.trim()} onClick={copy}>
    {result === 'Copiado' ? <Check size={16} /> : <Copy size={16} />}<span aria-live="polite">{result || label}</span>
  </button>;
}
