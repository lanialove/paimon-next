import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiRepository } from './httpRepository';
import type { MediaItem } from './types';

const media: MediaItem = {
  id: '1', kind: 'photo', image: 'https://murrlestia.ru/media/files/1', alt: 'Photo',
  author: undefined, tags: ['tag'], publishedAt: '2026-12-01',
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => vi.unstubAllGlobals());

describe('createApiRepository', () => {
  it('maps gallery filters and loads every page for the search index', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ items: [{ ...media, author: null }], page: 1, pages: 2, total: 2 }))
      .mockResolvedValueOnce(response({ items: [{ ...media, id: '2' }], page: 2, pages: 2, total: 2 }));
    vi.stubGlobal('fetch', fetchMock);
    const api = createApiRepository('https://murrlestia.ru/api/v1/');

    const result = await api.listMedia({ kind: 'photo', tag: 'Архонт', from: '2026-01-01', to: '2026-12-01', sort: 'newest' });

    expect(result).toHaveLength(2);
    expect(result[0].author).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/media');
    expect(url.searchParams.get('kind')).toBe('photo');
    expect(url.searchParams.get('tag')).toBe('Архонт');
    expect(url.searchParams.get('date_from')).toBe('2026-01-01');
    expect(url.searchParams.get('date_to')).toBe('2026-12-01');
    expect(url.searchParams.get('page')).toBe('1');
    expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get('page')).toBe('2');
  });

  it('returns null for missing media and players', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ detail: 'Not found' }, 404)));
    const api = createApiRepository('https://murrlestia.ru/api/v1');

    await expect(api.getMedia('missing')).resolves.toBeNull();
    await expect(api.getPlayer('missing')).resolves.toBeNull();
  });

  it('normalizes nullable fields in player profiles', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({
      slug: '1', name: 'Player', characters: [], tierlists: [],
      media: [{ ...media, sourceUrl: null }], news: [],
    })));
    const api = createApiRepository('https://murrlestia.ru/api/v1');

    const profile = await api.getPlayer('1');

    expect(profile?.media[0].sourceUrl).toBeUndefined();
  });
});
