import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import type { Identity } from './types';

const cookieName = process.env.NODE_ENV === 'development' && process.env.CONTRACT_DEMO === '1'
  ? 'ca_demo_session' : 'ca_session';
const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const validId = /^[A-Za-z0-9_-]{1,128}$/;

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: privateHeaders });
}

function identity(token: string): Identity | null {
  try {
    const pieces = token.split('.');
    if (pieces.length !== 3) return null;
    const { role, regionalCode, exp, sub } = JSON.parse(Buffer.from(pieces[1], 'base64url').toString());
    if (!sub || !['AUDITOR', 'READER'].includes(role) ||
      typeof regionalCode !== 'string' || !regionalCode.trim() ||
      !Number.isSafeInteger(exp) || exp * 1000 <= Date.now()) return null;
    return {
      role, regionalCode, expiresAt: exp * 1000,
      sessionId: createHash('sha256').update(token).digest('hex').slice(0, 24),
    };
  } catch {
    return null;
  }
}

function withCookie(req: NextRequest, token: string, session: Identity | null) {
  const res = json({ user: session });
  res.cookies.set(cookieName, token, {
    httpOnly: true, path: '/api', sameSite: 'strict',
    secure: req.nextUrl.protocol === 'https:',
    maxAge: session ? Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000)) : 0,
  });
  return res;
}

function resolveRoute(parts: string[], method: string, req: NextRequest) {
  if (parts.some(part => !validId.test(part))) return null;
  const [group, id, action] = parts;
  const path = parts.join('/');
  if (method === 'POST' && path === 'auth/login') return path;
  if (method === 'GET' && (path === 'exceptions' ||
    (group === 'exceptions' && (parts.length === 2 || (parts.length === 3 && action === 'draft'))))) return path;
  if (parts.length !== 3 || !id) return null;
  if (method === 'GET' && group === 'contracts' && action === 'timeline') {
    const key = req.nextUrl.searchParams.get('measurementId');
    return key && validId.test(key) ? path + '?measurementId=' + key : null;
  }
  if (method === 'POST' && ((group === 'exceptions' && action === 'decisions') ||
    (group === 'contracts' && action === 'ask'))) return path;
  return null;
}

export async function relay(req: NextRequest, parts: string[]) {
  const { method } = req;
  const path = parts.join('/');
  const token = req.cookies.get(cookieName)?.value ?? '';
  const current = identity(token);
  const login = path === 'auth/login' && method === 'POST';

  if (method === 'POST') {
    const origin = req.headers.get('origin');
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== req.headers.get('host') ||
      req.headers.get('sec-fetch-site') === 'cross-site') return json({}, 403);
    if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return json({}, 415);
  }
  if (method === 'GET' && path === 'auth/session') return json({ user: current });
  if (!login && current && req.headers.get('x-session-id') !== current.sessionId) return json({}, 401);
  if (method === 'POST' && path === 'auth/logout') return withCookie(req, '', null);
  if (!login && !current) return json({}, 401);

  const route = resolveRoute(parts, method, req);
  if (!route) return json({}, 404);
  const base = (process.env.BFF_URL ?? 'http://127.0.0.1:3001').replace(/\/+$/, '');
  const headers = new Headers();
  if (!login) headers.set('Authorization', 'Bearer ' + token);
  if (method === 'POST') headers.set('Content-Type', 'application/json');
  headers.set('Accept', path.endsWith('/draft') ? 'text/plain' : 'application/json');
  const body = method === 'POST' ? await req.text() : undefined;
  if (body && body.length > 16000) return json({}, 413);

  try {
    const response = await fetch(base + '/' + route, {
      method, headers, body, redirect: 'error', cache: 'no-store',
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(60000)]),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return json({}, response.status);
    }
    if (login) {
      const data = await response.json();
      const user = identity(data.accessToken);
      return user ? withCookie(req, data.accessToken, user) : json({}, 502);
    }
    if (path.endsWith('/draft')) {
      if (!response.headers.get('content-type')?.toLowerCase().startsWith('text/plain')) {
        await response.body?.cancel();
        return json({}, 502);
      }
  
      return new Response(response.body, {
        headers: { ...privateHeaders, 'Content-Type': 'text/plain; charset=utf-8', 'X-Accel-Buffering': 'no' },
      });
    }
    if (response.status === 204) return new Response(null, { status: 204, headers: privateHeaders });
    return json(await response.json(), response.status);
  } catch {
    return json({}, 502);
  }
}
