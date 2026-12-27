import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NewsDetails, NewsItem } from '../../data/types';
import {
  findLatestUpdate,
  findUnseenUpdate,
  getLatestUpdate,
  isUpdateTag,
  markUpdateSeen,
  pickCandidates,
  pickCover,
  readSeenUpdateId,
  resetLatestUpdateCache,
  shouldAutoShow,
  UPDATE_SEEN_STORAGE_KEY,
} from './latestUpdate';

function makeItem(id: string, publishedAt: string, source: NewsItem['source'] = 'community'): NewsItem {
  return { id, title: `Новость ${id}`, description: '', publishedAt, source };
}

function makeDetails(id: string, publishedAt: string, tags: string[]): NewsDetails {
  return { ...makeItem(id, publishedAt), content: 'Текст', tags };
}

afterEach(() => {
  resetLatestUpdateCache();
  vi.unstubAllGlobals();
});

describe('isUpdateTag', () => {
  it('matches #обновление regardless of case, whitespace or leading hashes', () => {
    expect(isUpdateTag('обновление')).toBe(true);
    expect(isUpdateTag('#Обновление')).toBe(true);
    expect(isUpdateTag('  ##ОБНОВЛЕНИЕ  ')).toBe(true);
    expect(isUpdateTag('событие')).toBe(false);
    expect(isUpdateTag('обновления')).toBe(false);
  });
});

describe('pickCandidates', () => {
  it('excludes hoyolab items, sorts newest first, and caps at 5', () => {
    const items: NewsItem[] = [
      makeItem('h1', '2026-12-12', 'hoyolab'),
      makeItem('1', '2026-12-01'),
      makeItem('2', '2026-12-10'),
      makeItem('3', '2026-12-05'),
      makeItem('4', '2026-12-11'),
      makeItem('5', '2026-12-08'),
      makeItem('6', '2026-12-09'),
      makeItem('7', '2026-12-03'),
    ];
    expect(pickCandidates(items).map(item => item.id)).toEqual(['4', '2', '6', '5', '3']);
  });
});

describe('findLatestUpdate', () => {
  it('queries at most 5 community candidates sequentially and stops at the first #обновление', async () => {
    const listNews = vi.fn(async () => [
      makeItem('h', '2026-12-13', 'hoyolab'),
      makeItem('10', '2026-12-12'),
      makeItem('9', '2026-12-11'),
      makeItem('8', '2026-12-10'),
      makeItem('7', '2026-12-09'),
      makeItem('6', '2026-12-08'),
      makeItem('5', '2026-12-07'),
    ]);
    const getNews = vi.fn(async (id: string) => {
      if (id === '10') return makeDetails('10', '2026-12-12', ['событие']);
      if (id === '9') return makeDetails('9', '2026-12-11', ['#Обновление']);
      return makeDetails(id, '2026-12-07', ['обновление']);
    });

    const result = await findLatestUpdate({ listNews, getNews });
    expect(result?.id).toBe('9');
    expect(getNews.mock.calls.map(([id]) => id)).toEqual(['10', '9']);
  });

  it('never checks beyond the 5 newest community posts even if an older one is tagged', async () => {
    const listNews = vi.fn(async () => [
      makeItem('6', '2026-12-12'),
      makeItem('5', '2026-12-11'),
      makeItem('4', '2026-12-10'),
      makeItem('3', '2026-12-09'),
      makeItem('2', '2026-12-08'),
      makeItem('1', '2026-12-07'),
    ]);
    const getNews = vi.fn(async (id: string) =>
      makeDetails(id, '2026-12-07', id === '1' ? ['обновление'] : ['новость']),
    );

    const result = await findLatestUpdate({ listNews, getNews });
    expect(result).toBeNull();
    expect(getNews).toHaveBeenCalledTimes(5);
    expect(getNews.mock.calls.map(([id]) => id)).toEqual(['6', '5', '4', '3', '2']);
  });

  it('skips a failing detail request and continues to the remaining candidates', async () => {
    const listNews = vi.fn(async () => [makeItem('2', '2026-12-12'), makeItem('1', '2026-12-11')]);
    const getNews = vi.fn(async (id: string) => {
      if (id === '2') throw new Error('503');
      return makeDetails('1', '2026-12-11', ['обновление']);
    });

    const result = await findLatestUpdate({ listNews, getNews });
    expect(result?.id).toBe('1');
  });

  it('caches a resolved lookup per session and resets cache on failure', async () => {
    let fail = true;
    const listNews = vi.fn(async () => {
      if (fail) throw new Error('offline');
      return [makeItem('1', '2026-12-12')];
    });
    const getNews = vi.fn(async (id: string) => makeDetails(id, '2026-12-12', ['обновление']));

    await expect(getLatestUpdate({ listNews, getNews })).rejects.toThrow('offline');
    fail = false;
    const first = await getLatestUpdate({ listNews, getNews });
    const second = await getLatestUpdate({ listNews, getNews });
    expect(first?.id).toBe('1');
    expect(second?.id).toBe('1');
    expect(listNews).toHaveBeenCalledTimes(2);
  });
});

describe('findUnseenUpdate', () => {
  const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
  const tagged = () => vi.fn(async (id: string) => makeDetails(id, day(1), id === 'update' ? ['обновление'] : ['новость']));

  it('loads no post details when every community post is older than 14 days', async () => {
    const listNews = vi.fn(async () => [makeItem('old', day(20)), makeItem('update', day(30))]);
    const getNews = tagged();

    await expect(findUnseenUpdate({ listNews, getNews })).resolves.toBeNull();
    expect(getNews).not.toHaveBeenCalled();
    // The footer button still opens an old update.
    await expect(getLatestUpdate({ listNews, getNews })).resolves.toMatchObject({ id: 'update' });
  });

  it('stops at the update already seen and only checks newer posts', async () => {
    vi.stubGlobal('localStorage', { getItem: () => 'update', setItem: () => {} });
    const listNews = vi.fn(async () => [makeItem('new', day(1)), makeItem('update', day(2)), makeItem('older', day(3))]);
    const getNews = tagged();

    await expect(findUnseenUpdate({ listNews, getNews })).resolves.toBeNull();
    expect(getNews.mock.calls.map(([id]) => id)).toEqual(['new']);
  });

  it('returns a fresh update and hands it to the footer button without new requests', async () => {
    const listNews = vi.fn(async () => [makeItem('new', day(1)), makeItem('update', day(2))]);
    const getNews = tagged();

    await expect(findUnseenUpdate({ listNews, getNews })).resolves.toMatchObject({ id: 'update' });
    await expect(getLatestUpdate({ listNews, getNews })).resolves.toMatchObject({ id: 'update' });
    expect(listNews).toHaveBeenCalledTimes(1);
    expect(getNews).toHaveBeenCalledTimes(2);
  });
});

describe('shouldAutoShow & seen storage', () => {
  it('enforces the 14-day age limit and seen id check', () => {
    const now = Date.parse('2026-12-15T00:00:00Z');
    expect(shouldAutoShow({ id: 'a', publishedAt: '2026-12-01' }, null, now)).toBe(true);
    expect(shouldAutoShow({ id: 'a', publishedAt: '2026-11-30T23:59:59Z' }, null, now)).toBe(false);
    expect(shouldAutoShow({ id: 'a', publishedAt: '2026-12-14' }, 'a', now)).toBe(false);
    expect(shouldAutoShow({ id: 'b', publishedAt: '2026-12-14' }, 'a', now)).toBe(true);
    expect(shouldAutoShow({ id: 'b', publishedAt: 'invalid' }, null, now)).toBe(false);
  });

  it('reads and writes seen id safely in localStorage', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });

    expect(readSeenUpdateId()).toBeNull();
    markUpdateSeen('42');
    expect(store.get(UPDATE_SEEN_STORAGE_KEY)).toBe('42');
    expect(readSeenUpdateId()).toBe('42');
  });
});

describe('pickCover', () => {
  it('returns null when cover list is empty and is deterministic otherwise', () => {
    expect(pickCover('42', [])).toBeNull();
    const covers = ['/a.webp', '/b.webp', '/c.webp', '/d.webp'];
    const first = pickCover('42', covers);
    const second = pickCover('42', covers);
    expect(first).toBe(second);
    expect(covers).toContain(first);
  });
});
