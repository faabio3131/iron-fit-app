import { API_URL } from '../config/env';
import { AuthSession, clearSession, getSession, getSessionGeneration, rotateSession } from '../storage/token-storage';

export type ApiOptions = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
  retryOnUnauthorized?: boolean;
};

type RefreshFlight = { generation: number; promise: Promise<AuthSession | null> };
let refreshInFlight: RefreshFlight | null = null;
let sessionInvalidatedHandler: (() => void) | null = null;

export function setSessionInvalidatedHandler(handler: (() => void) | null) {
  sessionInvalidatedHandler = handler;
}

async function parseBody(response: Response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function apiError(status: number, payload: any) {
  const message = typeof payload?.message === 'string'
    ? payload.message
    : typeof payload === 'string' && payload
      ? payload
      : 'Erro inesperado';
  const error = new Error(message) as Error & { status?: number };
  error.status = status;
  return error;
}

function assertCurrentGeneration(generation: number) {
  if (generation !== getSessionGeneration()) {
    throw new Error('Sessão alterada durante a solicitação. Consulte novamente.');
  }
}

async function invalidateSession(generation: number) {
  if (generation !== getSessionGeneration()) return;
  // clearSession fences requests synchronously; storage removal is ordered.
  const cleanup = clearSession();
  const clearedGeneration = getSessionGeneration();
  try {
    await cleanup;
  } finally {
    if (clearedGeneration === getSessionGeneration()) sessionInvalidatedHandler?.();
  }
}

async function refreshSession(generation: number, attempted: AuthSession): Promise<AuthSession | null> {
  if (generation !== getSessionGeneration()) return null;
  const current = getSession();
  if (!current?.refreshToken) return null;
  // A 401 from an earlier access token may arrive after another request has
  // already rotated it. Never replay the consumed refresh token.
  if (current.refreshToken !== attempted.refreshToken) return current;
  if (refreshInFlight?.generation === generation) return refreshInFlight.promise;

  const promise = (async () => {
    let issued: AuthSession | null = null;
    try {
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      const payload = await parseBody(response);
      if (!response.ok
        || typeof payload?.access_token !== 'string' || !payload.access_token
        || typeof payload?.refresh_token !== 'string' || !payload.refresh_token) {
        await invalidateSession(generation);
        return null;
      }
      issued = { accessToken: payload.access_token, refreshToken: payload.refresh_token };
      await rotateSession(generation, current.refreshToken, issued);
      // If logout has already fenced this generation, only that logout may
      // use the issued token for revocation. Requests recheck generation.
      return issued;
    } catch {
      await invalidateSession(generation);
      return issued;
    }
  })();
  const flight = { generation, promise };
  refreshInFlight = flight;
  try {
    return await promise;
  } finally {
    if (refreshInFlight === flight) refreshInFlight = null;
  }
}

async function request(path: string, options: ApiOptions, allowRefresh: boolean, generation: number): Promise<any> {
  const auth = options.auth !== false;
  if (auth) assertCurrentGeneration(generation);
  const current = getSession();
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method,
    body: options.body as BodyInit | null | undefined,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
      ...(auth && current?.accessToken ? { Authorization: `Bearer ${current.accessToken}` } : {}),
    },
  });
  if (auth) assertCurrentGeneration(generation);

  if (response.status === 401
    && auth
    && allowRefresh
    && options.retryOnUnauthorized !== false
    && current?.refreshToken) {
    const refreshed = await refreshSession(generation, current);
    assertCurrentGeneration(generation);
    if (refreshed) return request(path, { ...options, retryOnUnauthorized: false }, false, generation);
  }

  const payload = await parseBody(response);
  if (auth) assertCurrentGeneration(generation);
  if (!response.ok) throw apiError(response.status, payload);
  return payload;
}

export async function api(path: string, _legacyAccessToken?: string, options: ApiOptions = {}) {
  return request(path, options, true, getSessionGeneration());
}

export async function logoutSession(): Promise<void> {
  const generation = getSessionGeneration();
  const previous = getSession();
  const pendingRotation = refreshInFlight?.generation === generation ? refreshInFlight.promise : null;
  let failure: Error | null = null;

  // Fence immediately. A concurrent refresh must not recreate the local
  // identity, and a late logout must not erase a newer login.
  const cleanup = invalidateSession(generation).catch((error: unknown) => {
    failure = error instanceof Error ? error : new Error('Falha na limpeza da sessão.');
  });
  try {
    // The server intentionally rejects stale refresh-token revocation. When
    // rotation was already in flight, revoke the latest issued token instead.
    const current = (pendingRotation ? await pendingRotation : null) ?? previous;
    if (current?.refreshToken) {
      const response = await fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!response.ok) failure = apiError(response.status, await parseBody(response));
    }
  } catch (error: unknown) {
    failure = error instanceof Error ? error : new Error('Falha ao revogar a sessão no servidor.');
  } finally {
    await cleanup;
  }
  if (failure) throw failure;
}
