import { afterEach, expect, it, vi } from 'vitest';
import { convertFeed, getCalendarVersionNote, listLiveCalendarEvents } from './liveCalendar';

afterEach(() => vi.unstubAllGlobals());
it('converts feeds and skips entries without a usable date', () => {
  const result = convertFeed({ events: [{ id: 1, name: 'Событие', start_time: 1795867200, end_time: 1795953600, image_url: 'https://example.com/art.png' }, { id: 2, name: 'Без даты', start_time: null, end_time: null }], banners: [{ id: 3, start_time: 1795867200, end_time: 1795953600, characters: [{ id: 4, name: 'Герой', icon: 'https://example.com/hero.png' }] }], challenges: [] }, 'genshin', 'Genshin Impact');
  expect(result).toHaveLength(2);
  expect(result[0]).toMatchObject({ title: 'Событие', image: 'https://example.com/art.png', kind: 'event' });
  expect(result[1]).toMatchObject({ title: 'Баннер · Герой', image: 'https://example.com/hero.png', kind: 'banner' });
});
it('keeps exact times and separates weapons, characters and mixed banners', () => {
  const dates = { start_time: 1795867200, end_time: 1795953600 };
  const events = convertFeed({
    events: [],
    banners: [
      { id: 1, ...dates, version: '4.7', characters: [{ name: 'Герой', rarity: 5 }, { name: 'Соратник', rarity: 4 }] },
      { id: 2, ...dates, light_cones: [{ name: 'Конус', rarity: 5 }] },
      { id: 3, ...dates, characters: [{ name: 'Герой' }], weapons: [{ name: 'Меч' }] },
    ],
    challenges: [],
  }, 'starrail', 'Honkai: Star Rail');
  expect(events.map(event => event.banner?.category)).toEqual(['character', 'weapon', 'other']);
  expect(events[0]).toMatchObject({
    startsAt: dates.start_time * 1000,
    endsAt: dates.end_time * 1000,
    banner: { version: '4.7', featured: [{ name: 'Герой' }] },
  });
});

it('links to an official overview only when its full version matches', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true, json: async () => [
      { title: 'Описание обновления версии 4.70', url: 'https://www.hoyolab.com/article/1' },
      { title: 'Прыжок события версии 4.7', url: 'https://www.hoyolab.com/article/2' },
      { title: 'Описание обновления версии 4.7 «Название»', url: 'https://www.hoyolab.com/article/3' },
    ],
  }));
  await expect(getCalendarVersionNote('Honkai: Star Rail', '4.7')).resolves.toEqual({
    title: 'Название', href: 'https://www.hoyolab.com/article/3',
  });
});
it('reuses each game cache for 24 hours and keeps it when the source fails', async () => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) });
  const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ events: [], banners: [], challenges: [] }) });
  vi.stubGlobal('fetch', fetcher);
  await listLiveCalendarEvents();
  await listLiveCalendarEvents();
  expect(fetcher).toHaveBeenCalledTimes(3);
  const key = 'paimon-calendar-v1';
  const cache = JSON.parse(storage.get(key)!);
  for (const item of Object.values(cache) as Array<{ fetchedAt: number }>) item.fetchedAt = 1;
  storage.set(key, JSON.stringify(cache));
  fetcher.mockRejectedValue(new Error('offline'));
  await expect(listLiveCalendarEvents()).resolves.toBeDefined();
  expect(fetcher).toHaveBeenCalledTimes(6);
});
