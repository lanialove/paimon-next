import { afterEach, expect, it, vi } from 'vitest';
import { CALENDAR_REFRESH_MS, convertFeed, getCalendarVersion, listGameBirthdays, listLiveCalendarEvents } from './liveCalendar';

afterEach(() => vi.unstubAllGlobals());
it('converts feeds and skips entries without a usable date', () => {
  const result = convertFeed({ events: [{ id: 1, name: 'Событие', start_time: 1795867200, end_time: 1795953600, image_url: 'https://example.com/art.png', url: 'https://www.hoyolab.com/article/1' }, { id: 2, name: 'Без даты', start_time: null, end_time: null }], banners: [{ id: 3, start_time: 1795867200, end_time: 1795953600, characters: [{ id: 4, name: 'Герой', icon: 'https://example.com/hero.png', rarity: 5 }] }], challenges: [] }, 'genshin', 'Genshin Impact');
  expect(result).toHaveLength(2);
  expect(result[0]).toMatchObject({ title: 'Событие', image: 'https://example.com/art.png', kind: 'event', href: 'https://www.hoyolab.com/article/1' });
  expect(result[1]).toMatchObject({ title: 'Герой', image: 'https://example.com/hero.png', kind: 'banner' });
  expect(result[1].title).not.toContain('·');
});
it('keeps exact times, ids, rarities, kinds and full banner rosters without truncating', () => {
  const dates = { start_time: 1795867200, end_time: 1795953600 };
  const events = convertFeed({
    events: [],
    banners: [
      { id: 1, ...dates, name: 'Прыжок', version: '4.7', characters: [{ id: 101, name: 'Герой', rarity: 5 }, { id: 102, name: 'Соратник', rarity: 4 }] },
      { id: 2, ...dates, light_cones: [{ id: 201, name: 'Конус', rarity: 5 }] },
      {
        id: 3,
        ...dates,
        name: 'Молитва хроник / Молитва света',
        characters: [
          { id: 1, name: 'Г1', rarity: 5 },
          { id: 2, name: 'Г2', rarity: 5 },
          { id: 3, name: 'Г3', rarity: 5 },
          { id: 4, name: 'Г4', rarity: 5 },
        ],
        weapons: [{ id: 5, name: 'О1', rarity: 5 }, { id: 6, name: 'О2', rarity: 5 }],
      },
    ],
    challenges: [],
  }, 'starrail', 'Honkai: Star Rail');
  expect(events.map(event => event.banner?.category)).toEqual(['character', 'weapon', 'other']);
  expect(events[0]).toMatchObject({
    startsAt: dates.start_time * 1000,
    endsAt: dates.end_time * 1000,
    banner: {
      id: '1',
      version: '4.7',
      featured: [{ id: '101', name: 'Герой', kind: 'character', rarity: '5' }],
      items: [
        { id: '101', name: 'Герой', kind: 'character', rarity: '5' },
        { id: '102', name: 'Соратник', kind: 'character', rarity: '4' },
      ],
    },
  });
  expect(events[1].banner?.items[0]).toMatchObject({ id: '201', name: 'Конус', kind: 'light_cone', rarity: '5' });
  expect(events[2].title).toBe('Молитва хроник');
  expect(events[2].banner?.title).toBe('Молитва хроник');
  expect(events[2].banner?.featured).toHaveLength(6);
  expect(events[2].banner?.items).toHaveLength(6);
});

it('classifies Stygian Onslaught into endgame even when sent in events and pins challenge art', () => {
  const result = convertFeed({
    events: [
      { id: 466, name: 'Мрачный натиск', type_name: 'ActTypeHardChallenge', start_time: 1795867200, end_time: 1795953600 },
      { id: 465, name: 'Всеобщая оборона: Отпор', type_name: 'ActTypeOther', start_time: 1795867200, end_time: 1795953600, image_url: null as unknown as string },
    ],
    banners: [],
    challenges: [
      { id: 0, name: 'Театр «Воображариум»', type_name: 'ActTypeRoleCombat', start_time: 1795867200, end_time: 1795953600 },
    ],
  }, 'genshin', 'Genshin Impact');
  expect(result[0]).toMatchObject({ title: 'Мрачный натиск', cycle: true, image: '/assets/calendar/challenge-gi-onslaught.webp' });
  expect(result[1]).toMatchObject({ title: 'Всеобщая оборона: Отпор', cycle: false, image: undefined });
  expect(result[2]).toMatchObject({ title: 'Театр «Воображариум»', cycle: true, image: '/assets/calendar/challenge-gi-theater.webp' });
});

it('preserves unnamed W-Engine IDs and icons without inventing their names', () => {
  const result = convertFeed({
    events: [],
    banners: [{
      banner_type: 'GACHA_TYPE_WEAPON_UP',
      version: '3.4',
      start_time: 1796173200,
      end_time: 1799737199,
      w_engines: [
        { id: 14160, name: '', rarity: 'S', icon: 'https://example.com/w1.png' },
        { id: 14166, name: '', rarity: 'S', icon: 'https://example.com/w2.png' },
      ],
    }],
    challenges: [],
  }, 'zenless', 'Zenless Zone Zero');
  expect(result[0].banner?.featured).toMatchObject([
    { id: '14160', name: 'Амплификатор', kind: 'w_engine', rarity: 'S', image: 'https://example.com/w1.png' },
    { id: '14166', name: 'Амплификатор', kind: 'w_engine', rarity: 'S', image: 'https://example.com/w2.png' },
  ]);
});

it('uses the Zenless catalog to resolve named agents, signatures and alternate artwork filenames', async () => {
  vi.resetModules();
  const { listLiveCalendarGameEvents } = await import('./liveCalendar');
  const dates = { start_time: 1800000000, end_time: 1800100000 };
  const feed = { events: [], challenges: [], banners: [
    { ...dates, agents: [{ id: 1651, name: '', rarity: 'S' }] },
    { ...dates, agents: [{ id: 1401, name: 'Элис', rarity: 'S' }] },
    { ...dates, w_engines: [{ id: 14165, name: 'Пряха судеб', rarity: 'S', icon: 'https://example.com/engine.png' }] },
  ] };
  vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, json: async () => {
    if (url.endsWith('/calendar/zenless-catalog/avatars')) return {
      1651: { Name: 'Avatar_Kafka', Image: '/ui/zzz/IconRole1651.png', WeaponId: 14165 },
      1401: { Image: '/ui/zzz/IconRole46.png', WeaponId: 14140 },
    };
    if (url.endsWith('/calendar/zenless-catalog/locs')) return { ru: { Avatar_Kafka: 'Кафка' } };
    if (url.endsWith('/calendar/zenless-catalog/weapons')) return { 14165: { ImagePath: '/ui/zzz/Weapon_S_1651.png' } };
    return url.endsWith('/calendar/feeds/zenless') ? feed : [];
  } })));

  const [kafka, alice, engine] = await listLiveCalendarGameEvents('Zenless Zone Zero');
  expect(kafka.title).toBe('Кафка');
  expect(kafka.banner?.featured[0]).toMatchObject({ name: 'Кафка', signatureId: '14165', illustration: '/assets/calendar/characters/zzz-1651.webp' });
  expect(alice.banner?.featured[0]).toMatchObject({ signatureId: '14140', illustrationFallback: 'https://static.nanoka.cc/assets/zzz/IconRole46.webp' });
  expect(engine.banner?.items[0]).toMatchObject({ image: 'https://static.nanoka.cc/assets/zzz/Weapon_S_1651.webp', imageFallback: 'https://example.com/engine.png' });
});

it('rolls over to an unpublished-in-Paimon version without borrowing dates or art from other versions', async () => {
  let schedule = {
    version: '9.8', startTime: '2028-04-04T00:00:00', endTime: '2028-05-16T00:00:00',
    versionName: 'Old Version', cover: 'https://example.com/old.png',
  };
  const fetcher = vi.fn(async (url: string) => ({
    ok: true, json: async () => url.endsWith('/calendar/versions/sr') ? schedule : [
      { title: 'Описание обновления версии 9.90 «Другая версия»', url: 'https://www.hoyolab.com/article/1', banner: 'https://example.com/wrong.png' },
      { title: 'Прыжок события версии 9.9', url: 'https://www.hoyolab.com/article/2', banner: 'https://example.com/banner.png' },
      { title: 'Описание обновления версии 9.8 «Старая версия»', url: 'https://www.hoyolab.com/article/3' },
      { title: 'Описание обновления версии 9.9 «Новая версия»', url: 'https://www.hoyolab.com/article/4', banner: 'https://example.com/new.png', description: 'В игре появится новая глава.' },
    ],
  }));
  vi.stubGlobal('fetch', fetcher);
  await expect(getCalendarVersion('Honkai: Star Rail', '2028-05-15', '9.8')).resolves.toMatchObject({
    version: '9.8', title: 'Старая версия', start: '2028-04-04', end: '2028-05-16', image: 'https://example.com/old.png',
  });
  const release = { sourceUrl: 'https://www.hoyolab.com/article/4', version: '9.9', title: 'Новая версия', image: 'https://example.com/new.png', summary: 'В игре появится новая глава.' };
  await expect(getCalendarVersion('Honkai: Star Rail', '2028-05-16', '9.9')).resolves.toEqual(release);
  schedule = { ...schedule, version: '9.9', cover: 'https://example.com/poster99.png', startTime: '2028-05-16T00:00:00', endTime: '2028-06-27T00:00:00' };
  await expect(getCalendarVersion('Honkai: Star Rail', '2028-05-16')).resolves.toEqual({
    ...release, start: '2028-05-16', end: '2028-06-27', image: schedule.cover, imageFallback: release.image,
  });
  expect(fetcher).toHaveBeenCalledWith(
    'https://murrlestia.ru/api/v1/calendar/news/starrail/notices', expect.anything(),
  );
});

it('shares a schedule by day, clears failed reads and expires after 15 minutes', async () => {
  vi.useFakeTimers();
  try {
    let count = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (!url.endsWith('/versions/ys')) return { ok: true, json: async () => [] };
      count++;
      return { ok: count !== 1, json: async () => ({
        version: '8.1', startTime: '2028-04-04T00:00:00', endTime: '2028-05-16T00:00:00',
      }) };
    }));
    const load = () => getCalendarVersion('Genshin Impact', '2028-04-10');
    expect(await load()).toBeNull();
    await Promise.all([load(), load()]);
    await expect(load()).resolves.toMatchObject({ version: '8.1' });
    expect(count).toBe(2);
    vi.advanceTimersByTime(CALENDAR_REFRESH_MS);
    await load();
    expect(count).toBe(3);
  } finally { vi.useRealTimers(); }
});

it('extracts version overview for Zenless Zone Zero announcements and overview posts', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/calendar/versions/zzz')) {
      return {
        ok: true,
        json: async () => ({
          version: '3.4',
          startTime: '2026-12-02T06:00:00',
          endTime: '2027-01-13T06:00:00',
          versionName: 'The Finality of the Day',
          cover: 'https://example.com/zzz34.jpg',
        }),
      };
    }
    if (url.includes('/calendar/news/zenless/notices')) {
      return {
        ok: true,
        json: async () => [{
          title: 'Объявление о версии 3.4 «За рассветом закат»',
          url: 'https://www.hoyolab.com/article/47627486',
          banner: 'https://example.com/zzz-notice.jpg',
          description: 'Привет, прокси! Ниже вы найдёте информацию о новом контенте версии 3.4.',
        }],
      };
    }
    if (url.includes('/calendar/news/zenless/info')) {
      return {
        ok: true,
        json: async () => [{
          title: 'За рассветом закат | Обзор версии 3.4 (первая половина)',
          url: 'https://www.hoyolab.com/article/47628931',
          banner: 'https://example.com/zzz-overview.jpg',
          description: 'Здравствуйте, прокси! Версия 3.4 уже стартовала! Вас ждут новые агенты и события.',
        }],
      };
    }
    return { ok: true, json: async () => [] };
  }));

  await expect(getCalendarVersion('Zenless Zone Zero', '2026-12-02', '3.4')).resolves.toMatchObject({
    version: '3.4',
    title: 'За рассветом закат',
    image: 'https://example.com/zzz34.jpg',
    imageFallback: 'https://example.com/zzz-notice.jpg',
    summary: 'Здравствуйте, прокси! Версия 3.4 уже стартовала! Вас ждут новые агенты и события.',
    sourceUrl: 'https://www.hoyolab.com/article/47628931',
  });
});
it('refreshes feeds, invalidates older schemas and preserves recent data during a temporary outage', async () => {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) });
  const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ events: [], banners: [], challenges: [] }) });
  vi.stubGlobal('fetch', fetcher);
  await listLiveCalendarEvents();
  await listLiveCalendarEvents();
  expect(fetcher).toHaveBeenCalledTimes(4);
  const key = 'paimon-calendar-v1';
  const cache = JSON.parse(storage.get(key)!);
  expect(cache.genshin.schema).toBeGreaterThan(0);
  cache.genshin.schema -= 1;
  storage.set(key, JSON.stringify(cache));
  await listLiveCalendarEvents();
  expect(fetcher).toHaveBeenCalledTimes(5);
  const freshCache = JSON.parse(storage.get(key)!);
  for (const item of Object.values(freshCache) as Array<{ fetchedAt: number }>) item.fetchedAt = Date.now() - CALENDAR_REFRESH_MS - 1000;
  storage.set(key, JSON.stringify(freshCache));
  fetcher.mockRejectedValue(new Error('offline'));
  await expect(listLiveCalendarEvents()).resolves.toBeDefined();
  expect(fetcher).toHaveBeenCalledTimes(9);
  for (const item of Object.values(freshCache) as Array<{ fetchedAt: number }>) item.fetchedAt = Date.now() - 49 * 60 * 60 * 1000;
  storage.set(key, JSON.stringify(freshCache));
  await expect(listLiveCalendarEvents()).rejects.toThrow('All calendar feeds unavailable');
  expect(fetcher).toHaveBeenCalledTimes(13);
});

it('does not request a version schedule for Petit Planet', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  await expect(getCalendarVersion('Petit Planet', '2026-12-05')).resolves.toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

it('projects catalog birthdays across the new year and skips invalid dates', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true, json: async () => [
      { id: 1, name: 'Первый', birthdaymmdd: '12/31' },
      { id: 2, name: 'Второй', birthdaymmdd: '1/1' },
      { id: 3, name: 'Неизвестный', birthdaymmdd: '' },
      { id: 4, name: 'Неверная дата', birthdaymmdd: '11/31' },
    ],
  }));
  const birthdays = await listGameBirthdays(new Date(2028, 11, 1));
  expect(birthdays.map(({ start, game }) => [start, game])).toEqual([
    ['2028-12-31', 'Genshin Impact'], ['2029-01-01', 'Genshin Impact'],
  ]);
});

it('retains existing splash art during catalog outages and retries incomplete data', async () => {
  vi.resetModules();
  const { listLiveCalendarEvents: load } = await import('./liveCalendar');
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) });
  let now = 1800000000000;
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
  let catalogOnline = true;
  const feed = { events: [], challenges: [], banners: [{ id: 1, start_time: 1800000000, end_time: 1800100000, characters: [{ id: 100, name: 'Герой', rarity: 5, icon: 'https://example.com/icon.png' }] }] };
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/calendar/genshin-characters')) return catalogOnline
      ? { ok: true, json: async () => [{ id: 100, images: { filename_gachaSplash: 'UI_Gacha_AvatarImg_Hero' } }] }
      : { ok: false };
    if (url.endsWith('/calendar/feeds/genshin')) return { ok: true, json: async () => feed };
    if (url.includes('/calendar/feeds/')) return { ok: true, json: async () => ({ events: [], banners: [], challenges: [] }) };
    return { ok: true, json: async () => [] };
  }));
  try {
    const splash = 'https://enka.network/ui/UI_Gacha_AvatarImg_Hero.webp';
    expect((await load())[0].banner?.featured[0].illustration).toBe(splash);
    now += CALENDAR_REFRESH_MS + 1000;
    catalogOnline = false;
    expect((await load())[0].banner?.featured[0].illustration).toBe(splash);
    const failedCache = JSON.parse(storage.get('paimon-calendar-v1')!);
    expect(failedCache.genshin.retryArtwork).toBe(true);
    delete failedCache.genshin.events[0].banner.featured[0].illustration;
    storage.set('paimon-calendar-v1', JSON.stringify(failedCache));
    catalogOnline = true;
    now += 31_000;
    expect((await load())[0].banner?.featured[0].illustration).toBe(splash);
    expect(JSON.parse(storage.get('paimon-calendar-v1')!).genshin.retryArtwork).toBe(false);
  } finally {
    clock.mockRestore();
  }
});

it('loads one game independently and retries a failed feed without losing another game cache', async () => {
  const { listLiveCalendarGameEvents: load } = await import('./liveCalendar');
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) });
  let failing = true;
  const fetcher = vi.fn(async (url: string) => {
    if (url.endsWith('/calendar/feeds/starrail') && failing) throw new Error('offline');
    return { ok: true, json: async () => ({ events: [], banners: [], challenges: [] }) };
  });
  vi.stubGlobal('fetch', fetcher);
  await expect(load('Honkai: Star Rail')).rejects.toThrow('offline');
  await expect(load('Zenless Zone Zero')).resolves.toEqual([]);
  failing = false;
  await expect(load('Honkai: Star Rail')).resolves.toEqual([]);
  await expect(load('Zenless Zone Zero')).resolves.toEqual([]);
  expect(fetcher).toHaveBeenCalledTimes(3);
  const cached = JSON.parse(storage.get('paimon-calendar-v1')!);
  expect(Object.keys(cached).sort()).toEqual(['starrail', 'zenless']);
});

const emptyFeed = { events: [], banners: [], challenges: [] };
const heroFeed = { ...emptyFeed, banners: [{ id: 1, start_time: 1800000000, end_time: 1800100000,
  characters: [{ id: 100, name: 'Герой', rarity: 5, icon: 'https://example.com/icon.png' }] }] };
const ok = (value: unknown) => ({ ok: true, json: async () => value });

it('publishes the schedule before the artwork, with a place kept for the picture', async () => {
  vi.resetModules();
  const { listLiveCalendarGameEvents: load } = await import('./liveCalendar');
  let finishCatalog = () => {};
  const catalog = new Promise<void>(resolve => { finishCatalog = resolve; });
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/calendar/genshin-characters')) {
      await catalog;
      return ok([{ id: 100, images: { filename_gachaSplash: 'UI_Gacha_AvatarImg_Hero' } }]);
    }
    return ok(url.endsWith('/calendar/feeds/genshin') ? heroFeed : []);
  }));
  const onDraft = vi.fn();
  const result = load('Genshin Impact', onDraft);

  await vi.waitFor(() => expect(onDraft).toHaveBeenCalledTimes(1));
  expect(onDraft.mock.calls[0][0][0]).toMatchObject({ artPending: true, banner: { featured: [{ name: 'Герой' }] } });
  expect(onDraft.mock.calls[0][0][0].banner.featured[0].illustration).toBeUndefined();

  finishCatalog();
  const [event] = await result;
  expect(event.artPending).toBeUndefined();
  expect(event.banner?.featured[0].illustration).toBe('https://enka.network/ui/UI_Gacha_AvatarImg_Hero.webp');
});

it('offers the previous schedule at once while a new one is loading', async () => {
  vi.resetModules();
  const { listLiveCalendarGameEvents: load } = await import('./liveCalendar');
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) });
  let now = 1800000000000;
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
  const fetcher = vi.fn(async (url: string) => ok(url.endsWith('/calendar/feeds/starrail') ? heroFeed : []));
  vi.stubGlobal('fetch', fetcher);
  try {
    const onFresh = vi.fn();
    const first = await load('Honkai: Star Rail', onFresh);
    onFresh.mockClear();
    await load('Honkai: Star Rail', onFresh);
    expect(onFresh).not.toHaveBeenCalled();

    now += CALENDAR_REFRESH_MS + 1000;
    fetcher.mockImplementation(() => new Promise<never>(() => {}));
    const onDraft = vi.fn();
    void load('Honkai: Star Rail', onDraft);
    await vi.waitFor(() => expect(onDraft).toHaveBeenCalledWith(first));
  } finally {
    clock.mockRestore();
  }
});

it('asks for the game on screen first and reports each schedule as it arrives', async () => {
  vi.resetModules();
  const { listLiveCalendarEvents: load } = await import('./liveCalendar');
  let finishLead = () => {};
  const lead = new Promise<void>(resolve => { finishLead = resolve; });
  const feeds: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const slug = url.match(/\/calendar\/feeds\/(\w+)$/)?.[1];
    if (!slug) return ok([]);
    feeds.push(slug);
    if (slug === 'starrail') await lead;
    if (slug === 'zenless') throw new Error('offline');
    return ok(emptyFeed);
  }));
  const onProgress = vi.fn();
  const result = load({ firstGame: 'Honkai: Star Rail', onProgress });

  await new Promise(resolve => setTimeout(resolve, 0));
  expect(feeds).toEqual(['starrail']);
  finishLead();
  await expect(result).resolves.toEqual([]);
  expect(feeds.sort()).toEqual(['genshin', 'petitplanet', 'starrail', 'zenless']);
  expect(onProgress.mock.calls[0][0].pendingGames).toEqual(['Genshin Impact', 'Zenless Zone Zero', 'Petit Planet']);
  // The failed feed never counts as an empty schedule.
  expect(onProgress.mock.lastCall?.[0].pendingGames).toEqual(['Zenless Zone Zero']);
});
