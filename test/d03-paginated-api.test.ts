import { api } from '../src/services/api';

let mockGeneration = 1;
const mockFetch = jest.fn();
jest.mock('../src/config/env', () => ({ API_URL: 'https://api.example.invalid/api/v1' }));
jest.mock('../src/storage/token-storage', () => ({
  getSessionGeneration: () => mockGeneration,
  getSession: () => ({ accessToken: 'fixture-access', refreshToken: 'fixture-refresh' }),
  clearSession: jest.fn(), rotateSession: jest.fn(),
}));
function response(value: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(value) };
}
function rows(prefix: string, count = 100) {
  return Array.from({ length: count }, (_, i) => ({ id: prefix + i }));
}
beforeEach(() => { mockGeneration = 1; mockFetch.mockReset(); global.fetch = mockFetch as unknown as typeof fetch; });

test.each(['/students', '/financial/charges?status=PENDING', '/financial/subscriptions?studentId=s1'])(
  'D-03 all existing array consumers traverse the bounded canonical collection: %s', async path => {
    mockFetch.mockResolvedValueOnce(response({ items: rows('a'), nextCursor: 'page_2' }))
      .mockResolvedValueOnce(response({ items: rows('b', 2), nextCursor: null }));
    const result = await api(path);
    expect(result).toEqual([...rows('a'), ...rows('b', 2)]);
    const first = new URL(mockFetch.mock.calls[0][0]);
    const second = new URL(mockFetch.mock.calls[1][0]);
    expect(first.searchParams.get('limit')).toBe('100');
    expect(second.searchParams.get('cursor')).toBe('page_2');
    if (path.includes('status=')) expect(second.searchParams.get('status')).toBe('PENDING');
    if (path.includes('studentId=')) expect(second.searchParams.get('studentId')).toBe('s1');
    expect(mockFetch.mock.calls[1][1].headers.Authorization).toBe('Bearer fixture-access');
  },
);
test('D-03 rejects partial, duplicated or repeated-cursor traversal', async () => {
  for (const next of [
    response([], 503), response([]), response({ items: rows('a', 1), nextCursor: null }),
    response({ items: rows('b'), nextCursor: 'page_2' }),
    response({ items: [], nextCursor: 'page_3' }),
  ]) {
    mockFetch.mockReset().mockResolvedValueOnce(response({ items: rows('a'), nextCursor: 'page_2' }))
      .mockResolvedValueOnce(next);
    await expect(api('/students')).rejects.toThrow();
  }
});
test('D-03 tenant/session change fences the entire traversal', async () => {
  mockFetch.mockResolvedValueOnce(response({ items: rows('a'), nextCursor: 'page_2' }))
    .mockImplementationOnce(async () => { mockGeneration++; return response({ items: rows('b', 1), nextCursor: null }); });
  await expect(api('/students')).rejects.toThrow(/Sessão alterada/);
});
test('D-03 legacy deployment remains readable, explicit pages and mutations retain original contracts', async () => {
  mockFetch.mockResolvedValueOnce(response(rows('a', 2)))
    .mockResolvedValueOnce(response({ items: rows('a', 1), nextCursor: null }))
    .mockResolvedValueOnce(response({ id: 'created' }));
  expect(await api('/students')).toEqual(rows('a', 2));
  expect(await api('/students?limit=1')).toEqual({ items: rows('a', 1), nextCursor: null });
  expect(await api('/financial/charges', undefined, { method: 'POST', body: '{}' })).toEqual({ id: 'created' });
  expect(mockFetch.mock.calls[1][0]).toContain('/students?limit=1');
  expect(mockFetch.mock.calls[2][0]).toMatch(/\/financial\/charges$/);
});
