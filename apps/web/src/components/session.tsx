'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Eye, EyeOff, KeyRound, LogOut, MapPin, ShieldCheck, UserRound } from 'lucide-react';
import { ApiError, createClient, sessionRequest } from '../lib/client';
import { type Identity, title } from '../lib/types';
import { Brand, Loading, Problem } from './common';

const Session = createContext<ReturnType<typeof createClient> | null>(null);
export function useSession() {
  const session = useContext(Session);
  if (!session) throw new Error('Sessão indisponível');
  return session;
}

export function SessionGate({ children, demo }: { children: React.ReactNode; demo: boolean }) {
  const channel = useRef<BroadcastChannel | null>(null);
  const [user, setUser] = useState<Identity | null>();
  const [notice, setNotice] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [exitError, setExitError] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const expire = useCallback(() => {
    setUser(null);
    setNotice('Sua sessão expirou ou mudou em outra aba. Entre novamente.');
  }, []);
  const client = useMemo(() => user && createClient(user, expire), [user, expire]);

  useEffect(() => {
    const controller = new AbortController();
    sessionRequest('session', { signal: controller.signal }).then(profile => {
      if (!controller.signal.aborted) setUser(profile);
    }).catch(() => {
      if (!controller.signal.aborted) setUser(null);
    });

    const updates = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('contract-audit') : null;
    channel.current = updates;
    if (updates) updates.onmessage = () => { controller.abort(); expire(); };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) location.reload(); };
    window.addEventListener('pageshow', restore);
    return () => {
      controller.abort();
      channel.current = null;
      updates?.close();
      window.removeEventListener('pageshow', restore);
    };
  }, [expire]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(expire, Math.max(0, user.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [user, expire]);

  async function logout() {
    if (!user || signingOut) return;
    setSigningOut(true);
    setExitError(false);
    try {
      await sessionRequest('logout', { sessionId: user.sessionId });
      setNotice('');
      setUser(null);
      router.replace('/');
      channel.current?.postMessage('changed');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) expire();
      else setExitError(true);
    } finally {
      setSigningOut(false);
    }
  }

  if (user === undefined) return <div className="splash"><Loading>Verificando sessão</Loading></div>;
  if (!user || !client) return <Login demo={demo} notice={notice} enter={profile => {
    setUser(profile);
    setNotice('');
    setExitError(false);
    channel.current?.postMessage('changed');
  }} />;

  const role = user.role === 'AUDITOR' ? 'Auditor' : 'Leitor';
  const region = title(user.regionalCode);
  return <Session.Provider value={client} key={user.sessionId}>
    <a href="#principal" className="skip">Ir ao conteúdo</a>
    <header className="top">
      <div className="wrap top-inner">
        <Link href="/" aria-label="Contract Audit, início" className="home"><Brand /></Link>
        <Link href="/" className="nav-item" aria-current={path === '/' ? 'page' : undefined}>Fila de auditoria</Link>
        <div className="identity">
          {demo && <span className="demo-flag">Demonstração</span>}
          <span className="region"><MapPin size={16} />Regional {region}</span>
          <span className="person"><span className="avatar" aria-hidden="true">{role[0]}{region[0]}</span>
            <span>{role}<small>Regional {region}</small></span>
          </span>
          <button className="exit" title="Sair" aria-label="Sair" disabled={signingOut} onClick={logout}><LogOut size={19} /></button>
        </div>
      </div>
    </header>
    <main id="principal" className="wrap main">
      {exitError && <Problem text="Falha ao encerrar a sessão. Tente sair novamente." />}
      {children}
    </main>
  </Session.Provider>;
}

function Login({ enter, demo, notice }: {
  enter: (user: Identity) => void; demo: boolean; notice: string;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const profile = await sessionRequest('login', { body: { username: username.trim(), password } });
      if (!profile) throw new Error('Sessão ausente');
      enter(profile);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setError('Usuário ou senha inválidos.');
      else if (err instanceof ApiError && err.status === 400) setError('Confira o usuário e a senha informados.');
      else setError('Não foi possível entrar. Verifique se a API está disponível.');
      setBusy(false);
    }
  }
  return <main className="login">
    <section className="login-art" aria-label="Contract Audit">
      <Brand />
      <div className="ledger" aria-hidden="true" />
      <div className="art-title">
        <p>Auditoria contratual</p>
        <h1>Da cláusula à decisão.</h1>
      </div>
    </section>
    <section className="login-side" aria-labelledby="login-title">
      <form onSubmit={submit} className="login-form">
        <div className="login-mark"><ShieldCheck size={29} /></div>
        <h2 id="login-title">Acesse sua conta</h2>
        <p className="muted">Entre para revisar os alertas da sua regional.</p>
        {demo && <fieldset className="presets" disabled={busy}>
          <legend>Demonstração local · Escolha um perfil</legend>
          {[['auditor.norte', 'Auditor Norte'], ['leitor.norte', 'Leitor Norte'], ['auditor.sul', 'Auditor Sul']].map(([name, label]) =>
            <button type="button" key={name} aria-pressed={username === name}
              onClick={() => { setUsername(name); setPassword('local-demo-123'); setError(''); }}>
              {label}
            </button>)}
        </fieldset>}
        {notice && !error && <p role="status" className="info">{notice}</p>}
        <label className="field"><span>Usuário</span>
          <span className="with-icon"><UserRound size={19} />
            <input required autoComplete="username" autoCapitalize="none" spellCheck={false} value={username}
              placeholder="Seu usuário" onChange={e => setUsername(e.target.value)} />
          </span>
        </label>
        <label className="field" htmlFor="password">Senha</label>
        <div className="with-icon password">
          <KeyRound size={19} />
          <input id="password" required autoComplete="current-password" value={password}
            type={show ? 'text' : 'password'} placeholder="Sua senha" onChange={e => setPassword(e.target.value)} />
          <button type="button" className="icon-button" aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
            onClick={() => setShow(!show)}>{show ? <EyeOff size={19} /> : <Eye size={19} />}</button>
        </div>
        {error && <Problem text={error} />}
        <button type="submit" className="button primary login-submit" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </section>
  </main>;
}
