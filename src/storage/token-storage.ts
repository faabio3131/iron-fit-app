import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
}

const SESSION_STORAGE_KEY = 'iron-fit.auth.session.v1';
const LEGACY_SESSION_STORAGE_KEY = `iron${'cloud'}.auth.session.v1`;
let currentSession: AuthSession | null = null;
// Identity generation changes on login, restore or logout, NOT on ordinary
// token rotation. All authenticated requests are fenced to this generation.
let sessionGeneration = 0;
let storageTail: Promise<void> = Promise.resolve();

function orderedStorage<T>(operation: () => Promise<T>): Promise<T> {
  const result = storageTail.then(operation);
  // The next operation must run after completion, even after a failed write.
  storageTail = result.then(() => undefined, () => undefined);
  return result;
}

type BrowserSessionStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

function browserSessionStorage(): BrowserSessionStorage | null {
  if (Platform.OS !== 'web') return null;
  try {
    return (globalThis as typeof globalThis & { sessionStorage?: BrowserSessionStorage }).sessionStorage ?? null;
  } catch {
    return null;
  }
}

function isSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== 'object') return false;
  const session = value as Partial<AuthSession>;
  return typeof session.accessToken === 'string' && session.accessToken.length > 0
    && typeof session.refreshToken === 'string' && session.refreshToken.length > 0;
}

function parseStoredSession(raw: string | null): AuthSession | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function readStoredSession(key: string): Promise<AuthSession | null> {
  const webStorage = browserSessionStorage();
  if (webStorage) return parseStoredSession(webStorage.getItem(key));
  return parseStoredSession(await SecureStore.getItemAsync(key));
}

async function persistStoredSession(key: string, session: AuthSession): Promise<void> {
  const serialized = JSON.stringify(session);
  const webStorage = browserSessionStorage();
  if (webStorage) {
    webStorage.setItem(key, serialized);
    return;
  }
  await SecureStore.setItemAsync(key, serialized);
}

async function removeStoredSession(key: string): Promise<void> {
  const webStorage = browserSessionStorage();
  if (webStorage) {
    webStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export function getSession(): AuthSession | null {
  return currentSession;
}

export function getSessionGeneration(): number {
  return sessionGeneration;
}

async function removeStoredSessions(): Promise<void> {
  // Await BOTH deletions before letting a newer login persist its session.
  const results = await Promise.allSettled([
    removeStoredSession(SESSION_STORAGE_KEY),
    removeStoredSession(LEGACY_SESSION_STORAGE_KEY),
  ]);
  if (results.some(result => result.status === 'rejected')) {
    throw new Error('Não foi possível limpar o armazenamento da sessão.');
  }
}

export async function restoreSession(): Promise<AuthSession | null> {
  const generation = sessionGeneration;
  return orderedStorage(async () => {
    if (generation !== sessionGeneration) return null;
    if (currentSession) return currentSession;
    try {
      const primary = await readStoredSession(SESSION_STORAGE_KEY);
      if (generation !== sessionGeneration) return null;
      if (primary) {
        sessionGeneration += 1;
        currentSession = primary;
        return currentSession;
      }

      const legacy = await readStoredSession(LEGACY_SESSION_STORAGE_KEY);
      if (generation !== sessionGeneration) return null;
      if (legacy) {
        await persistStoredSession(SESSION_STORAGE_KEY, legacy);
        await removeStoredSession(LEGACY_SESSION_STORAGE_KEY);
        if (generation !== sessionGeneration) return null;
        sessionGeneration += 1;
        currentSession = legacy;
        return currentSession;
      }

      await removeStoredSession(SESSION_STORAGE_KEY);
      return null;
    } catch {
      if (generation === sessionGeneration) currentSession = null;
      return null;
    }
  });
}

export async function saveSession(session: AuthSession): Promise<void> {
  if (!isSession(session)) throw new Error('Sessão de autenticação inválida.');
  const next = { ...session };
  const generation = ++sessionGeneration;
  currentSession = null;
  await orderedStorage(async () => {
    if (generation !== sessionGeneration) return;
    try {
      await persistStoredSession(SESSION_STORAGE_KEY, next);
      await removeStoredSession(LEGACY_SESSION_STORAGE_KEY);
    } catch (error) {
      // Do not retain an older persisted identity after a failed new login.
      await removeStoredSessions();
      throw error;
    }
    if (generation === sessionGeneration) currentSession = next;
  });
}

export async function rotateSession(
  generation: number, previousRefreshToken: string, session: AuthSession,
): Promise<boolean> {
  if (!isSession(session)) throw new Error('Sessão de autenticação inválida.');
  const next = { ...session };
  return orderedStorage(async () => {
    if (generation !== sessionGeneration ||
        currentSession?.refreshToken !== previousRefreshToken) return false;
    await persistStoredSession(SESSION_STORAGE_KEY, next);
    if (generation !== sessionGeneration ||
        currentSession?.refreshToken !== previousRefreshToken) return false;
    currentSession = next;
    return true;
  });
}

export async function clearSession(): Promise<void> {
  sessionGeneration += 1;
  currentSession = null;
  await orderedStorage(removeStoredSessions);
}
