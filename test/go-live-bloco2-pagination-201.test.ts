import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { api } from '../src/services/api';

/**
 * Go-Live Bloco 2: compatibilidade com o backend que recusa listas legadas
 * acima de 200 registros (409 PAGINATION_REQUIRED, iron-fit-backend
 * src/common/pagination/tenant-keyset.ts). O servidor simulado abaixo segue o
 * mesmo contrato: sem `limit`, mais de 200 linhas → 409; com `limit` (1..200)
 * → `{ items, nextCursor }`.
 */
jest.mock('../src/config/env', () => ({ API_URL: 'https://api.example.invalid/api/v1' }));
jest.mock('../src/storage/token-storage', () => ({
  getSessionGeneration: () => 1,
  getSession: () => ({ accessToken: 'fixture-access', refreshToken: 'fixture-refresh' }),
  clearSession: jest.fn(), rotateSession: jest.fn(),
}));

const MAX_TENANT_PAGE_SIZE = 200;
type Row = { id: string; studentId?: string; status?: string };

function dataset(count: number): Row[] {
  return Array.from({ length: count }, (_, i) => ({
    id: 'r' + String(i).padStart(5, '0'),
    studentId: i % 2 === 0 ? 's1' : 's2',
    status: i % 3 === 0 ? 'PENDING' : 'PAID',
  }));
}

function installBackend(rows: Row[]) {
  const calls: string[] = [];
  const fetchMock = jest.fn(async (input: string) => {
    calls.push(input);
    const url = new URL(input);
    let filtered = rows;
    const studentId = url.searchParams.get('studentId');
    const status = url.searchParams.get('status');
    if (studentId) filtered = filtered.filter((r) => r.studentId === studentId);
    if (status) filtered = filtered.filter((r) => r.status === status);
    const limitRaw = url.searchParams.get('limit');
    if (limitRaw === null) {
      if (filtered.length > MAX_TENANT_PAGE_SIZE) {
        return { ok: false, status: 409, text: async () => JSON.stringify({
          code: 'PAGINATION_REQUIRED', message: 'Consulta excede 200 registros. Use paginação com limit e cursor.',
        }) };
      }
      return { ok: true, status: 200, text: async () => JSON.stringify(filtered) };
    }
    const limit = Number(limitRaw);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_TENANT_PAGE_SIZE) {
      return { ok: false, status: 400, text: async () => JSON.stringify({ message: 'Limite de paginação inválido' }) };
    }
    const cursor = url.searchParams.get('cursor');
    const start = cursor === null ? 0 : filtered.findIndex((r) => r.id === Buffer.from(cursor, 'base64url').toString()) + 1;
    const items = filtered.slice(start, start + limit);
    const hasMore = start + limit < filtered.length;
    const nextCursor = hasMore ? Buffer.from(items[items.length - 1].id).toString('base64url') : null;
    return { ok: true, status: 200, text: async () => JSON.stringify({ items, nextCursor }) };
  });
  global.fetch = fetchMock as unknown as typeof fetch;
  return calls;
}

describe.each(['/students', '/financial/charges', '/financial/subscriptions'])('%s', (path) => {
  test.each([201, 250, 1000])('lista com %i registros chega completa e sem 409 PAGINATION_REQUIRED', async (count) => {
    const rows = dataset(count);
    const calls = installBackend(rows);
    const result = await api(path);
    expect(result).toHaveLength(count);
    expect(result.map((r: Row) => r.id)).toEqual(rows.map((r) => r.id));
    // Nenhuma chamada sem limit: o contrato legado (que daria 409) nunca é usado.
    expect(calls.every((call) => new URL(call).searchParams.get('limit') === '100')).toBe(true);
    expect(calls).toHaveLength(Math.ceil(count / 100));
  });
});

test('filtros originais acompanham todas as páginas acima de 200 registros', async () => {
  const rows = dataset(900);
  const calls = installBackend(rows);
  const expected = rows.filter((r) => r.studentId === 's1' && r.status === 'PENDING');
  expect(expected.length).toBeGreaterThan(MAX_TENANT_PAGE_SIZE / 2);
  const result = await api('/financial/charges?studentId=s1&status=PENDING');
  expect(result.map((r: Row) => r.id)).toEqual(expected.map((r) => r.id));
  for (const call of calls) {
    const query = new URL(call).searchParams;
    expect(query.get('studentId')).toBe('s1');
    expect(query.get('status')).toBe('PENDING');
  }
});

test('o servidor simulado reproduz o 409 para quem ignora a paginação', async () => {
  installBackend(dataset(201));
  // Página explícita fora do auxiliar: o contrato do chamador é preservado.
  await expect(fetch('https://api.example.invalid/api/v1/students').then((r) => r.status)).resolves.toBe(409);
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? sourceFiles(full) : /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

test('nenhuma tela lê as coleções paginadas por fora do cliente central', () => {
  const offenders = sourceFiles(join(__dirname, '..', 'src'))
    .filter((file) => !file.endsWith(join('services', 'api.ts')))
    .filter((file) => {
      const source = readFileSync(file, 'utf8');
      return /fetch\([^)]*\/(students|financial\/charges|financial\/subscriptions)\b/.test(source)
        || /['"`]\/(students|financial\/charges|financial\/subscriptions)\?[^'"`]*\b(limit|cursor)=/.test(source);
    });
  expect(offenders).toEqual([]);
});
