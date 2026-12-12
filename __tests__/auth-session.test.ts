import * as SecureStore from 'expo-secure-store';
import { api, logoutSession, setSessionInvalidatedHandler } from '../src/services/api';
import { clearSession, getSession, restoreSession, saveSession } from '../src/storage/token-storage';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const oldSession = { accessToken: 'access-old', refreshToken: 'refresh-old' };
const newSession = { accessToken: 'access-other', refreshToken: 'refresh-other' };
const rotatedSession = { accessToken: 'access-new', refreshToken: 'refresh-new' };
const storageKey = 'iron-fit.auth.session.v1';
const stored = new Map<string, string>();
const getStored = SecureStore.getItemAsync as jest.Mock;
const setStored = SecureStore.setItemAsync as jest.Mock;
const deleteStored = SecureStore.deleteItemAsync as jest.Mock;

function response(status: number, payload: unknown) {
  return {
    status,
    ok: status >= 200 && status < 300,
    text: jest.fn(async () => payload == null ? '' : JSON.stringify(payload)),
  } as unknown as Response;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(yes => { resolve = yes; });
  return { promise, resolve };
}
const rotatedResponse = () => response(200, {
  access_token: rotatedSession.accessToken, refresh_token: rotatedSession.refreshToken,
});

describe('auth session lifecycle', () => {
  beforeEach(async () => {
    stored.clear();
    getStored.mockReset().mockImplementation(async (key: string) => stored.get(key) ?? null);
    setStored.mockReset().mockImplementation(async (key: string, value: string) => { stored.set(key, value); });
    deleteStored.mockReset().mockImplementation(async (key: string) => { stored.delete(key); });
    setSessionInvalidatedHandler(null);
    await clearSession();
    await saveSession(oldSession);
    global.fetch = jest.fn();
  });

  test('renews through /auth/refresh on 401 and retries the original request', async () => {
    const fetchMock = global.fetch as jest.Mock;
    fetchMock
      .mockResolvedValueOnce(response(401, { message: 'Unauthorized' }))
      .mockResolvedValueOnce(rotatedResponse())
      .mockResolvedValueOnce(response(200, { id: 'profile-1' }));

    await expect(api('/me/profile')).resolves.toEqual({ id: 'profile-1' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toContain('/auth/refresh');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ refreshToken: 'refresh-old' });
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer access-new');
    expect(JSON.parse(stored.get(storageKey)!)).toEqual(rotatedSession);
  });

  test('logout revokes the refresh token and clears local session', async () => {
    const fetchMock = global.fetch as jest.Mock;
    fetchMock.mockResolvedValueOnce(response(200, { revoked: true }));

    await logoutSession();
    expect(fetchMock.mock.calls[0][0]).toContain('/auth/logout');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ refreshToken: 'refresh-old' });
    expect(getSession()).toBeNull();
    expect(stored.has(storageKey)).toBe(false);
  });

  test.each([200, 401])('a delayed authenticated response (%i) cannot cross a new login', async status => {
    const fetchMock = global.fetch as jest.Mock;
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    const request = api('/financial/charges', undefined, { method: 'POST', body: '{}' });
    const denied = expect(request).rejects.toThrow('Sessão alterada');
    await saveSession(newSession);
    pending.resolve(response(status, { id: 'old-tenant-result' }));
    await denied;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getSession()).toEqual(newSession);
  });

  test.each([200, 401])('a late refresh result (%i) cannot overwrite or invalidate a newer login', async status => {
    const fetchMock = global.fetch as jest.Mock;
    const pending = deferred<Response>();
    const started = deferred<void>();
    const invalidated = jest.fn();
    setSessionInvalidatedHandler(invalidated);
    fetchMock.mockResolvedValueOnce(response(401, {})).mockImplementationOnce(() => {
      started.resolve(undefined);
      return pending.promise;
    });
    const request = api('/me/profile');
    const denied = expect(request).rejects.toThrow('Sessão alterada');
    await started.promise;
    await saveSession(newSession);
    pending.resolve(status === 200 ? rotatedResponse() : response(401, {}));
    await denied;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getSession()).toEqual(newSession);
    expect(JSON.parse(stored.get(storageKey)!)).toEqual(newSession);
    expect(invalidated).not.toHaveBeenCalled();
  });

  test('a delayed 401 from a consumed token reuses the current same-generation rotation', async () => {
    const fetchMock = global.fetch as jest.Mock;
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(response(401, {}))
      .mockResolvedValueOnce(rotatedResponse())
      .mockResolvedValueOnce(response(200, { current: true }))
      .mockResolvedValueOnce(response(200, { delayed: true }));
    const first = api('/first');
    await expect(api('/second')).resolves.toEqual({ current: true });
    pending.resolve(response(401, {}));
    await expect(first).resolves.toEqual({ delayed: true });
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1);
    expect(fetchMock.mock.calls[4][1].headers.Authorization).toBe('Bearer access-new');
  });

  test('logout fences requests before waiting for rotation and revokes the latest issued token', async () => {
    const fetchMock = global.fetch as jest.Mock;
    const pending = deferred<Response>();
    const started = deferred<void>();
    fetchMock.mockResolvedValueOnce(response(401, {})).mockImplementationOnce(() => {
      started.resolve(undefined);
      return pending.promise;
    }).mockResolvedValueOnce(response(200, { revoked: true }));
    const request = api('/me/profile');
    const denied = expect(request).rejects.toThrow('Sessão alterada');
    await started.promise;
    const logout = logoutSession();
    expect(getSession()).toBeNull();
    pending.resolve(rotatedResponse());
    await Promise.all([denied, logout]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2][0]).toContain('/auth/logout');
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ refreshToken: 'refresh-new' });
    expect(getSession()).toBeNull();
    expect(stored.has(storageKey)).toBe(false);
  });

  test('late logout completion cannot invalidate a newer login', async () => {
    const fetchMock = global.fetch as jest.Mock;
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);
    const logout = logoutSession();
    await saveSession(newSession);
    pending.resolve(response(200, { revoked: true }));
    await logout;
    expect(getSession()).toEqual(newSession);
    expect(JSON.parse(stored.get(storageKey)!)).toEqual(newSession);
  });

  test('storage writes and deletions are serialized across logout and subsequent login', async () => {
    const pending = deferred<void>();
    const started = deferred<void>();
    setStored.mockImplementationOnce(async (key: string, value: string) => {
      started.resolve(undefined);
      await pending.promise;
      stored.set(key, value);
    });
    const oldWrite = saveSession(oldSession);
    await started.promise;
    const clear = clearSession();
    const nextWrite = saveSession(newSession);
    pending.resolve(undefined);
    await Promise.all([oldWrite, clear, nextWrite]);
    expect(getSession()).toEqual(newSession);
    expect(JSON.parse(stored.get(storageKey)!)).toEqual(newSession);
  });

  test('a delayed restore cannot revive a session after logout', async () => {
    await clearSession();
    const pending = deferred<string>();
    const started = deferred<void>();
    getStored.mockImplementationOnce(() => {
      started.resolve(undefined);
      return pending.promise;
    });
    const restore = restoreSession();
    await started.promise;
    const clear = clearSession();
    pending.resolve(JSON.stringify(oldSession));
    await expect(restore).resolves.toBeNull();
    await clear;
    expect(getSession()).toBeNull();
    expect(stored.has(storageKey)).toBe(false);
  });
});
