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

// Bound session lifecycle I/O, including reading the response body. A timeout
// is an ambiguous remote outcome: do not retry refresh or recreate local identity.
const AUTH_SESSION_IO_TIMEOUT_MS = 15_000;

async function sessionRequest(url: string, options: RequestInit) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Tempo limite na comunicação da sessão.'));
      controller.abort();
    }, AUTH_SESSION_IO_TIMEOUT_MS);
  });
  try {
    return await Promise.race([
      (async () => {
        const response = await fetch(url, { ...options, signal: controller.signal });
        return { response, payload: await parseBody(response) };
      })(),
      deadline,
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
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
      const { response, payload } = await sessionRequest(`${API_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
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

const PAGINATED_COLLECTIONS = new Set(['/students', '/financial/charges', '/financial/subscriptions']);
const COLLECTION_PAGE_SIZE = 100;
const COLLECTION_MAX_PAGES = 100;
const COLLECTION_MAX_ROWS = 10_000;

function collectionQuery(path: string, options: ApiOptions): string | null {
  if ((options.method ?? 'GET').toUpperCase() !== 'GET' || options.auth === false || options.body !== undefined) return null;
  const question = path.indexOf('?');
  const pathname = question < 0 ? path : path.slice(0, question);
  if (!PAGINATED_COLLECTIONS.has(pathname) || path.includes('#')) return null;
  const query = new URLSearchParams(question < 0 ? '' : path.slice(question + 1));
  // Explicit page consumers own their cursor; do not alter their contract.
  if (query.has('limit') || query.has('cursor')) return null;
  query.set('limit', String(COLLECTION_PAGE_SIZE));
  return pathname + '?' + query.toString();
}

/**
 * Compatibility for the existing Web/mobile array consumers, not a global
 * cache. Every server query is bounded and carries the original filters.
 * Preserve the same identity generation for the ENTIRE traversal. An
 * incomplete or invalid traversal never becomes an apparently empty list.
 */
async function readCollection(path: string, options: ApiOptions, generation: number): Promise<any[]> {
  const rows: any[] = [];
  const seen = new Set<string>();
  const cursors = new Set<string>();
  let cursor: string | null = null;
  for (let pageIndex = 0; pageIndex < COLLECTION_MAX_PAGES; pageIndex++) {
    assertCurrentGeneration(generation);
    const payload: unknown = await request(
      path + (cursor === null ? '' : '&cursor=' + encodeURIComponent(cursor)),
      options, true, generation,
    );
    assertCurrentGeneration(generation);
    // Rollout compatibility: an old server may ignore limit and cursor.
    // Accept only its complete first array response, not a midstream downgrade.
    if (Array.isArray(payload)) {
      if (pageIndex !== 0 || payload.length > COLLECTION_MAX_ROWS) {
        throw new Error('Lista incompleta ou acima do limite seguro. Refine a consulta.');
      }
      return payload;
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('Resposta de paginação inválida.');
    }
    const page = payload as { items?: unknown; nextCursor?: unknown };
    const next = page.nextCursor;
    if (!Array.isArray(page.items) || page.items.length > COLLECTION_PAGE_SIZE ||
        !(next === null || typeof next === 'string' && /^[A-Za-z0-9_-]{1,512}$/.test(next)) ||
        (next !== null && page.items.length !== COLLECTION_PAGE_SIZE)) {
      throw new Error('Resposta de paginação inválida.');
    }
    for (const row of page.items) {
      if (!row || typeof row !== 'object' || Array.isArray(row) ||
          typeof row.id !== 'string' || !row.id || seen.has(row.id)) {
        throw new Error('Registros de paginação inconsistentes. Atualize a consulta.');
      }
      seen.add(row.id);
      rows.push(row);
    }
    if (rows.length > COLLECTION_MAX_ROWS) throw new Error('Lista acima do limite seguro. Refine a consulta.');
    if (next === null) return rows;
    if (cursors.has(next)) throw new Error('Cursor de paginação repetido. Atualize a consulta.');
    cursors.add(next);
    cursor = next;
  }
  throw new Error('Lista acima do limite seguro. Refine a consulta.');
}

export async function api(path: string, _legacyAccessToken?: string, options: ApiOptions = {}) {
  const generation = getSessionGeneration();
  const paginated = collectionQuery(path, options);
  return paginated === null
    ? request(path, options, true, generation)
    : readCollection(paginated, options, generation);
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
      const { response, payload } = await sessionRequest(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      if (!response.ok) failure = apiError(response.status, payload);
    }
  } catch (error: unknown) {
    failure = error instanceof Error ? error : new Error('Falha ao revogar a sessão no servidor.');
  } finally {
    await cleanup;
  }
  if (failure) throw failure;
}
