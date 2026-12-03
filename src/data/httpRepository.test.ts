import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearPublicApiCache, createApiRepository } from './httpRepository';
import type { MediaItem } from './types';

const media: MediaItem = {
  id: '1', kind: 'photo', image: 'https://murrlestia.ru/media/files/1', alt: 'Photo',
  width: 1200, height: 800,
  author: undefined, tags: ['tag'], publishedAt: '2026-12-01',
};

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => {
  clearPublicApiCache();
  vi.unstubAllGlobals();
});

describe('createApiRepository', () => {

  it('caches insights by period and reuses requests for the same period', async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: string) => response({ period: new URL(input).searchParams.get('period') }));
    vi.stubGlobal('fetch', fetchMock);
    const api = createApiRepository('https://murrlestia.ru/api/v1');
    await Promise.all([api.getInsights('2026'), api.getInsights('2026')]);
    await api.getInsights('all');
    await api.getInsights('2026');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe('/api/v1/insights');
  });

  it('maps gallery filters and loads every page for the search index', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ items: [{ ...media, author: null }], page: 1, pages: 2, total: 2 }))
      .mockResolvedValueOnce(response({ items: [{ ...media, id: '2' }], page: 2, pages: 2, total: 2 }));
    vi.stubGlobal('fetch', fetchMock);
    const api = createApiRepository('https://murrlestia.ru/api/v1/');

    const result = await api.listMedia({ kind: 'photo', tag: 'Архонт', game: 'genshin', from: '2026-01-01', to: '2026-12-01', sort: 'newest' });

    expect(result).toHaveLength(2);
    expect(result[0].width).toBe(1200);
    expect(result[0].height).toBe(800);
    expect(result[0].author).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/media');
    expect(url.searchParams.get('kind')).toBe('photo');
    expect(url.searchParams.get('tag')).toBe('Архонт');
    expect(url.searchParams.get('game')).toBe('genshin');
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
    await expect(api.getNews('missing')).resolves.toBeNull();
  });

  it('loads full news content, cover and tags, while preserving API errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ id: '4', title: 'Календарь', description: 'События', publishedAt: '2026-11-22', authorSlug: '1', content: '**Календарь**', coverImage: '/cover.png', coverAlt: 'События', tags: ['обновление'] }))
      .mockResolvedValueOnce(response({ detail: 'failed' }, 500));
    vi.stubGlobal('fetch', fetchMock);
    const api = createApiRepository('https://murrlestia.ru/api/v1');

    await expect(api.getNews('4')).resolves.toMatchObject({ content: '**Календарь**', coverImage: '/cover.png', coverAlt: 'События', tags: ['обновление'], authorSlug: '1' });
    await expect(api.getNews('5')).rejects.toThrow('API HTTP 500');
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe('/api/v1/news/4');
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

  it('caches successful responses, joins concurrent calls, and separates pages', async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: string) => {
      const url = new URL(input);
      return response({ items: [{ ...media, id: url.searchParams.get('page') ?? '1' }], page: Number(url.searchParams.get('page') ?? 1), pages: 2, total: 2 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const api = createApiRepository('https://murrlestia.ru/api/v1');

    const first = api.listMediaPage({ sort: 'newest' }, 1);
    const second = api.listMediaPage({ sort: 'newest' }, 1);
    await Promise.all([first, second]);
    await api.listMediaPage({ sort: 'newest' }, 2);
    await api.listMediaPage({ sort: 'newest' }, 1);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not cache no-store responses or errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [], page: 1, pages: 1, total: 0 }), { status: 200, headers: { 'Cache-Control': 'no-store' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [], page: 1, pages: 1, total: 0 }), { status: 200, headers: { 'Cache-Control': 'no-store' } }))
      .mockResolvedValueOnce(response({ detail: 'failed' }, 500))
      .mockResolvedValueOnce(response(media));
    vi.stubGlobal('fetch', fetchMock);
    const api = createApiRepository('https://murrlestia.ru/api/v1');

    await api.listMediaPage({ sort: 'newest' });
    await api.listMediaPage({ sort: 'newest' });
    await expect(api.getMedia('error')).rejects.toThrow('API HTTP 500');
    await expect(api.getMedia('error')).resolves.toEqual(media);

    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('serves stale data while a post-TTL request refreshes the cache', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-02T00:00:00Z'));
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ items: [{ ...media, id: 'old' }], page: 1, pages: 1, total: 1 }))
      .mockResolvedValueOnce(response({ items: [{ ...media, id: 'new' }], page: 1, pages: 1, total: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    const api = createApiRepository('https://murrlestia.ru/api/v1');

    await expect(api.listMediaPage({ sort: 'newest' })).resolves.toMatchObject({ items: [{ id: 'old' }] });
    vi.advanceTimersByTime(60_001);
    await expect(api.listMediaPage({ sort: 'newest' })).resolves.toMatchObject({ items: [{ id: 'old' }] });
    await vi.waitFor(async () => expect((await api.listMediaPage({ sort: 'newest' })).items[0].id).toBe('new'));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('uses the public search endpoint and preserves the backend links', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ query: 'pa', groups: {
      players: [{ kind: 'player', id: '1', title: 'Player', href: '/users/1' }],
      tags: [{ kind: 'tag', id: '2', title: '#tag', href: '/media?tag=tag' }],
    } }));
    vi.stubGlobal('fetch', fetchMock);
    const api = createApiRepository('https://murrlestia.ru/api/v1');

    await expect(api.search('pa')).resolves.toMatchObject({ query: 'pa', groups: { players: [{ href: '/users/1' }] } });
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe('/api/v1/search');
    expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('q')).toBe('pa');
  });

  it('fans out parallel tag requests for multiple characters (OR) and deduplicates sorted results', async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: string) => {
      const url = new URL(input);
      if (url.pathname === '/api/v1/character-catalog') {
        return response([
          { id: 'furina', name: 'Фурина', game: 'genshin', image: '/furina.webp' },
          { id: 'hsr-1408', name: 'Фаенон', game: 'hsr', image: '/phainon.webp' },
          { id: 'zzz-1171', name: 'Бёрнис', game: 'zzz', image: '/burnice.webp' },
        ]);
      }
      if (url.pathname === '/api/v1/tags') {
        return response([
          { id: 1, name: 'фурина', aliases: [], characterIds: ['furina'] },
          { id: 2, name: 'фаенон', aliases: [], characterIds: ['hsr-1408'] },
          { id: 3, name: 'бернис', aliases: [], characterIds: [] },
        ]);
      }
      if (url.pathname === '/api/v1/games') {
        return response([
          { code: 'genshin', name: 'Genshin Impact' },
          { code: 'hsr', name: 'Honkai: Star Rail' },
          { code: 'zzz', name: 'Zenless Zone Zero' },
        ]);
      }
      if (url.pathname === '/api/v1/media') {
        const tag = url.searchParams.get('tag');
        if (tag === 'фурина') {
          return response({
            items: [
              { ...media, id: '10', tags: ['фурина'], publishedAt: '2026-12-01', gameCodes: ['genshin'] },
              { ...media, id: '12', tags: ['фурина', 'фаенон'], publishedAt: '2026-12-02', gameCodes: ['genshin', 'hsr'] },
            ],
            page: 1,
            pages: 1,
            total: 2,
          });
        }
        if (tag === 'фаенон') {
          return response({
            items: [
              { ...media, id: '11', tags: ['фаенон'], publishedAt: '2026-12-02', gameCodes: ['hsr'] },
              { ...media, id: '12', tags: ['фурина', 'фаенон'], publishedAt: '2026-12-02', gameCodes: ['genshin', 'hsr'] },
            ],
            page: 1,
            pages: 1,
            total: 2,
          });
        }
        if (tag === 'бернис') {
          return response({
            items: [{ ...media, id: '15', tags: ['бернис'], publishedAt: '2026-12-03', gameCodes: [] }],
            page: 1,
            pages: 1,
            total: 1,
          });
        }
      }
      return response({ items: [], page: 1, pages: 1, total: 0 });
    });

    vi.stubGlobal('fetch', fetchMock);
    const api = createApiRepository('https://murrlestia.ru/api/v1');

    const result = await api.listMediaPage({
      characters: ['furina', 'hsr-1408', 'zzz-1171'],
      sort: 'newest',
    }, 1);

    expect(result.items.map(item => item.id)).toEqual(['15', '12', '11', '10']);
    expect(result.total).toBe(4);
    const mediaCalls = fetchMock.mock.calls
      .map(call => new URL(call[0]))
      .filter(url => url.pathname === '/api/v1/media');
    expect(mediaCalls.map(url => url.searchParams.get('tag')).sort()).toEqual(['бернис', 'фаенон', 'фурина']);
  });

  it('fans out parallel game requests when multiple games are selected', async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: string) => {
      const url = new URL(input);
      if (url.pathname === '/api/v1/character-catalog') return response([]);
      if (url.pathname === '/api/v1/tags') return response([]);
      if (url.pathname === '/api/v1/games') {
        return response([
          { code: 'genshin', name: 'Genshin Impact' },
          { code: 'hsr', name: 'Honkai: Star Rail' },
        ]);
      }
      if (url.pathname === '/api/v1/media') {
        const game = url.searchParams.get('game');
        if (game === 'genshin') {
          return response({ items: [{ ...media, id: '1', publishedAt: '2026-12-01', gameCodes: ['genshin'] }], page: 1, pages: 1, total: 1 });
        }
        if (game === 'hsr') {
          return response({ items: [{ ...media, id: '2', publishedAt: '2026-12-02', gameCodes: ['hsr'] }], page: 1, pages: 1, total: 1 });
        }
      }
      return response({ items: [], page: 1, pages: 1, total: 0 });
    });

    vi.stubGlobal('fetch', fetchMock);
    const api = createApiRepository('https://murrlestia.ru/api/v1');

    const page = await api.listMediaPage({ games: ['genshin', 'hsr'], sort: 'newest' });
    expect(page.items.map(item => item.id)).toEqual(['2', '1']);
  });
});
