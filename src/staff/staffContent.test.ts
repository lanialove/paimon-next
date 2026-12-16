import { afterEach, expect, it, vi } from 'vitest';
import {
  createStaffNews, getStaffNews, listStaffMedia, setStaffMediaVisibility, syncStaffNews,
} from './staffContent';

function response(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => vi.unstubAllGlobals());

it('sends multipart news without overriding the browser boundary', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ id: 1 }, 201));
  vi.stubGlobal('fetch', fetchMock);
  const form = new FormData();
  form.set('title', 'News');
  form.set('content', 'Text');

  await createStaffNews('csrf', form);

  expect(fetchMock).toHaveBeenCalledWith('/api/staff/news', expect.objectContaining({
    method: 'POST', credentials: 'same-origin', body: form,
    headers: { 'X-CSRF-Token': 'csrf' },
  }));
  expect(fetchMock.mock.calls[0][1].headers['Content-Type']).toBeUndefined();
});

it('preserves media filters and pagination in the request', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ items: [], page: 2 }));
  vi.stubGlobal('fetch', fetchMock);

  await listStaffMedia('?kind=photo&visibility=hidden&page=2');

  expect(fetchMock).toHaveBeenCalledWith('/api/staff/media?kind=photo&visibility=hidden&page=2', expect.objectContaining({
    method: 'GET', credentials: 'same-origin',
  }));
});

it('sends visibility and sync operations with staff CSRF', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({}));
  vi.stubGlobal('fetch', fetchMock);

  await setStaffMediaVisibility('csrf', 42, false);
  await syncStaffNews('csrf');

  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ is_public: false });
  expect(fetchMock.mock.calls[0][0]).toBe('/api/staff/media/42/visibility');
  expect(fetchMock.mock.calls[1][0]).toBe('/api/staff/news/sync');
});

it('URL-encodes newsId in getStaffNews', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ id: 1 }));
  vi.stubGlobal('fetch', fetchMock);

  await getStaffNews('42/extra');

  expect(fetchMock.mock.calls[0][0]).toBe('/api/staff/news/42%2Fextra');
});
