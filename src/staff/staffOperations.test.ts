import { afterEach, expect, it, vi } from 'vitest';
import { getStaffCharacterOptions, getStaffCharacters, searchStaffCatalogOptions } from './staffOperations';

function response(payload: unknown) {
  return new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => vi.unstubAllGlobals());

it('preserves character search and pagination in the request', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ characters: [], total: 0, page: 2, pages: 1, pageSize: 10 }));
  vi.stubGlobal('fetch', fetchMock);

  await getStaffCharacters('q=%D0%A4%D1%83%D1%80%D0%B8%D0%BD%D0%B0&page=2&page_size=10');

  expect(fetchMock).toHaveBeenCalledWith('/api/staff/characters?q=%D0%A4%D1%83%D1%80%D0%B8%D0%BD%D0%B0&page=2&page_size=10', expect.objectContaining({
    method: 'GET', credentials: 'same-origin',
  }));
});

it('loads editor options separately from the character page', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ owners: [], catalog: [], positions: [] }));
  vi.stubGlobal('fetch', fetchMock);

  await getStaffCharacterOptions();

  expect(fetchMock).toHaveBeenCalledWith('/api/staff/characters/options', expect.objectContaining({ method: 'GET' }));
});

it('encodes remote catalog search and forwards cancellation', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ options: [] }));
  vi.stubGlobal('fetch', fetchMock);
  const controller = new AbortController();

  await searchStaffCatalogOptions('Фурина & Фокалорс', controller.signal);

  expect(fetchMock).toHaveBeenCalledWith('/api/staff/characters/catalog-options?q=%D0%A4%D1%83%D1%80%D0%B8%D0%BD%D0%B0%20%26%20%D0%A4%D0%BE%D0%BA%D0%B0%D0%BB%D0%BE%D1%80%D1%81', expect.objectContaining({
    method: 'GET', signal: controller.signal,
  }));
});
