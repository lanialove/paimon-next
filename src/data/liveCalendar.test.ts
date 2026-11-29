import { afterEach, expect, it, vi } from 'vitest';
import { convertFeed, listLiveCalendarEvents } from './liveCalendar';

afterEach(() => vi.unstubAllGlobals());
it('converts feeds and skips entries without a usable date', () => {
  const result = convertFeed({ events: [{ id: 1, name: 'Событие', start_time: 1795867200, end_time: 1795953600, image_url: 'https://example.com/art.png' }, { id: 2, name: 'Без даты', start_time: null, end_time: null }], banners: [{ id: 3, start_time: 1795867200, end_time: 1795953600, characters: [{ id: 4, name: 'Герой', icon: 'https://example.com/hero.png' }] }], challenges: [] }, 'genshin', 'Genshin Impact');
  expect(result).toHaveLength(2);
  expect(result[0]).toMatchObject({ title: 'Событие', image: 'https://example.com/art.png', kind: 'event' });
  expect(result[1]).toMatchObject({ title: 'Баннер · Герой', image: 'https://example.com/hero.png', kind: 'banner' });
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
