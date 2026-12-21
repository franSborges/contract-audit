import type { Identity } from './types';

export class ApiError extends Error {
  constructor(public status: number) {
    super('HTTP ' + status);
  }
}

export function message(error: unknown) {
  const status = error instanceof ApiError ? error.status : 0;
  switch (status) {
    case 400: return 'Confira os dados e tente novamente.';
    case 401: return 'Sua sessão expirou. Entre novamente.';
    case 403: return 'Seu perfil não tem permissão para essa ação.';
    case 404: return 'O registro não existe ou está fora da sua regional.';
    case 409: return 'Este alerta já recebeu uma decisão. Atualize para consultar o registro.';
    case 429: return 'Muitas solicitações. Tente de novo em instantes.';
    default: return 'Não foi possível consultar o serviço. Verifique a conexão e tente novamente.';
  }
}

export async function sessionRequest(path: 'session' | 'login' | 'logout', options?: {
  body?: object; sessionId?: string; signal?: AbortSignal;
}) {
  const response = await fetch('/api/auth/' + path, {
    method: path === 'session' ? 'GET' : 'POST',
    body: path === 'session' ? undefined : JSON.stringify(options?.body ?? {}),
    headers: { 'Content-Type': 'application/json', 'x-session-id': options?.sessionId ?? '' },
    cache: 'no-store', signal: options?.signal,
  });
  if (!response.ok) throw new ApiError(response.status);
  return (await response.json() as { user: Identity | null }).user;
}

export function createClient(user: Identity, onExpired: () => void) {
  async function send(path: string, signal: AbortSignal, body?: object) {
    const res = await fetch('/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-session-id': user.sessionId, 'Content-Type': 'application/json' },
      cache: 'no-store', signal, body: body && JSON.stringify(body),
    });
    if (res.status === 401 && !signal.aborted) onExpired();
    if (!res.ok) throw new ApiError(res.status);
    return res;
  }
  return {
    user,
    async request<T>(path: string, signal: AbortSignal, body?: object): Promise<T> {
      const response = await send(path, signal, body);
      return response.status === 204 ? undefined as T : response.json();
    },
    async draft(id: string, signal: AbortSignal, update: (text: string) => void) {
      const res = await send('exceptions/' + encodeURIComponent(id) + '/draft', signal);
      if (!res.body) throw new Error('Minuta vazia');
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = '';
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          text += chunk.value;
          if (!signal.aborted) update(text);
        }
      } finally {
        reader.releaseLock();
      }
      if (!text.trim()) throw new Error('Minuta vazia');
    },
  };
}
