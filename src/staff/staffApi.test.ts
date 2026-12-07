import { afterEach, expect, it, vi } from 'vitest';
import { getStaffDashboard, StaffApiError, staffRequest } from './staffApi';

function response(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => vi.unstubAllGlobals());

it('loads dashboard with URL filters and same-origin credentials', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ overview: {} }));
  vi.stubGlobal('fetch', fetchMock);
  const controller = new AbortController();

  await getStaffDashboard('?period=week&day=2026-12-01', controller.signal);

  expect(fetchMock).toHaveBeenCalledWith('/api/staff/dashboard?period=week&day=2026-12-01', expect.objectContaining({
    method: 'GET', credentials: 'same-origin', signal: controller.signal,
  }));
});

it('sends mutation CSRF in headers rather than exposing it in URL', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ saved: true }));
  vi.stubGlobal('fetch', fetchMock);

  await staffRequest('/news/1', { method: 'PATCH', csrf: 'secret', body: { title: 'News' } });

  expect(fetchMock).toHaveBeenCalledWith('/api/staff/news/1', expect.objectContaining({
    method: 'PATCH', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'secret' },
    body: JSON.stringify({ title: 'News' }),
  }));
});

it('surfaces authorization status for session expiry handling', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ detail: 'Требуется вход' }, 401)));

  await expect(getStaffDashboard('')).rejects.toEqual(new StaffApiError('Требуется вход', 401));
});
