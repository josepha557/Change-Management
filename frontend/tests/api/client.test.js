/**
 * Tests — API Client
 *
 * Tests the fetch wrapper including JWT injection, error handling,
 * and all endpoint methods.
 */

import { api } from '../../src/api/client';

function mockFetchResponse(body, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

describe('API Client', () => {
  // ── Auth Endpoints ─────────────────────────────────────────────────────

  describe('auth', () => {
    test('login sends POST with credentials', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ token: 'abc', user: { id: '1' } }));

      const result = await api.login({ email: 'test@test.com', password: 'pass' });

      expect(global.fetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'test@test.com', password: 'pass' }),
      }));
      expect(result.token).toBe('abc');
    });

    test('register sends POST with user fields', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ token: 'xyz', user: { id: '2' } }));

      const result = await api.register({ name: 'Test', email: 'test@test.com', password: 'pass', team: 'QA' });

      expect(global.fetch).toHaveBeenCalledWith('/api/auth/register', expect.objectContaining({
        method: 'POST',
      }));
      expect(result.token).toBe('xyz');
    });

    test('getMe sends GET with auth header', async () => {
      localStorage.setItem('token', 'my-jwt-token');
      global.fetch = vi.fn(() => mockFetchResponse({ user: { id: '1', name: 'Me' } }));

      await api.getMe();

      const [, options] = global.fetch.mock.calls[0];
      expect(options.headers.Authorization).toBe('Bearer my-jwt-token');
    });
  });

  // ── JWT Header Injection ───────────────────────────────────────────────

  describe('authorization header', () => {
    test('includes Bearer token when present in localStorage', async () => {
      localStorage.setItem('token', 'stored-token');
      global.fetch = vi.fn(() => mockFetchResponse([]));

      await api.getSystems();

      const [, options] = global.fetch.mock.calls[0];
      expect(options.headers.Authorization).toBe('Bearer stored-token');
    });

    test('omits Authorization header when no token stored', async () => {
      global.fetch = vi.fn(() => mockFetchResponse([]));

      await api.getSystems();

      const [, options] = global.fetch.mock.calls[0];
      expect(options.headers.Authorization).toBeUndefined();
    });
  });

  // ── Error Handling ─────────────────────────────────────────────────────

  describe('error handling', () => {
    test('throws on non-ok response with server error message', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ error: 'Not found' }, 404));

      await expect(api.getChange('bad-id')).rejects.toThrow('Not found');
    });

    test('throws generic message when server provides no error field', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({}, 500));

      await expect(api.getChange('bad-id')).rejects.toThrow('Request failed');
    });
  });

  // ── Changes Endpoints ─────────────────────────────────────────────────

  describe('changes', () => {
    test('createChange sends POST', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ id: 'c-1', title: 'Test' }));

      await api.createChange({ title: 'Test', changeType: 'software' });

      expect(global.fetch).toHaveBeenCalledWith('/api/changes', expect.objectContaining({
        method: 'POST',
      }));
    });

    test('getChanges sends GET with optional params', async () => {
      global.fetch = vi.fn(() => mockFetchResponse([]));

      await api.getChanges({ status: 'draft' });

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/changes?status=draft'),
        expect.any(Object)
      );
    });

    test('getChanges without params sends plain URL', async () => {
      global.fetch = vi.fn(() => mockFetchResponse([]));

      await api.getChanges();

      expect(global.fetch).toHaveBeenCalledWith('/api/changes', expect.any(Object));
    });

    test('evaluate sends POST to /:id/evaluate', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ riskRating: 'low' }));

      await api.evaluate('c-1');

      expect(global.fetch).toHaveBeenCalledWith('/api/changes/c-1/evaluate', expect.objectContaining({
        method: 'POST',
      }));
    });

    test('submitFollowUp sends answers array', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ riskRating: 'medium' }));

      await api.submitFollowUp('c-1', ['Answer 1', 'Answer 2']);

      const [, options] = global.fetch.mock.calls[0];
      const body = JSON.parse(options.body);
      expect(body.answers).toEqual(['Answer 1', 'Answer 2']);
    });

    test('deleteChange sends DELETE', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ message: 'deleted' }));

      await api.deleteChange('c-1');

      expect(global.fetch).toHaveBeenCalledWith('/api/changes/c-1', expect.objectContaining({
        method: 'DELETE',
      }));
    });

    test('bulkDeleteChanges sends POST with ids', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ deletedCount: 2 }));

      await api.bulkDeleteChanges(['c-1', 'c-2']);

      const [, options] = global.fetch.mock.calls[0];
      const body = JSON.parse(options.body);
      expect(body.ids).toEqual(['c-1', 'c-2']);
    });

    test('purgeChanges sends days parameter', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ purgedCount: 5 }));

      await api.purgeChanges(30);

      const [, options] = global.fetch.mock.calls[0];
      const body = JSON.parse(options.body);
      expect(body.days).toBe(30);
    });
  });

  // ── Systems Endpoints ─────────────────────────────────────────────────

  describe('systems', () => {
    test('getSystems sends GET', async () => {
      global.fetch = vi.fn(() => mockFetchResponse([]));

      await api.getSystems();

      expect(global.fetch).toHaveBeenCalledWith('/api/systems', expect.any(Object));
    });

    test('createSystem sends POST', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ id: 's-1' }));

      await api.createSystem({ name: 'New Sys' });

      expect(global.fetch).toHaveBeenCalledWith('/api/systems', expect.objectContaining({
        method: 'POST',
      }));
    });

    test('deleteSystem sends DELETE', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ message: 'deleted' }));

      await api.deleteSystem('s-1');

      expect(global.fetch).toHaveBeenCalledWith('/api/systems/s-1', expect.objectContaining({
        method: 'DELETE',
      }));
    });
  });

  // ── Dashboard ──────────────────────────────────────────────────────────

  describe('dashboard', () => {
    test('getDashboard sends GET', async () => {
      global.fetch = vi.fn(() => mockFetchResponse({ activeChanges: [], stats: {} }));

      await api.getDashboard();

      expect(global.fetch).toHaveBeenCalledWith('/api/dashboard', expect.any(Object));
    });
  });
});
