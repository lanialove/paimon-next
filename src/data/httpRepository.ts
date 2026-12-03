import type { CalendarEvent, GalleryQuery, MediaItem, NewsDetails, NewsItem, Page, PaimonRepository, PlayerProfile, SearchResponse } from './types';

export type PublicApiRepository = Pick<PaimonRepository,
  'getInsights' | 'listMediaPage' | 'listMedia' | 'getMedia' | 'listNews' | 'getNews' | 'listPlayers' | 'getPlayer' | 'search'> & {
  listCalendarBirthdays(): Promise<CalendarEvent[]>;
};

type BirthdayKind = 'player_birthday' | 'character_birthday';
type ApiBirthday = Pick<CalendarEvent, 'id' | 'title' | 'start' | 'end'> & {
  kind: BirthdayKind;
  gameName?: string | null;
  gameCode?: string | null;
  playerSlug?: string | null;
  href?: string | null;
  image?: string | null;
};

const birthdayGames: Record<string, string> = {
  genshin: 'Genshin Impact',
  hsr: 'Honkai: Star Rail',
  starrail: 'Honkai: Star Rail',
  zzz: 'Zenless Zone Zero',
  zenless: 'Zenless Zone Zero',
};

const PUBLIC_API_CACHE_TTL = 60_000;
const PUBLIC_API_CACHE_LIMIT = 128;

type CacheEntry = { value: unknown; storedAt: number };
type FetchedResponse<T> = { value: T; cacheable: boolean };

const responseCache = new Map<string, CacheEntry>();
const pendingRequests = new Map<string, Promise<unknown>>();

function cacheKey(baseUrl: string, path: string) {
  return baseUrl + path;
}

function readCached(key: string) {
  const entry = responseCache.get(key);
  if (!entry) return undefined;
  responseCache.delete(key);
  responseCache.set(key, entry);
  return entry;
}

function writeCached(key: string, value: unknown) {
  responseCache.delete(key);
  responseCache.set(key, { value, storedAt: Date.now() });
  while (responseCache.size > PUBLIC_API_CACHE_LIMIT) {
    responseCache.delete(responseCache.keys().next().value as string);
  }
}

function hasNoStore(response: Response) {
  return (response.headers.get('cache-control') ?? '').split(',')
    .some(directive => directive.trim().split('=', 1)[0].toLocaleLowerCase() === 'no-store');
}

export function clearPublicApiCache() {
  responseCache.clear();
  pendingRequests.clear();
}

class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API HTTP ${status}`);
  }
}

async function fetchResponse<T>(baseUrl: string, path: string, signal?: AbortSignal): Promise<FetchedResponse<T>> {
  const response = await fetch(baseUrl + path, { headers: { Accept: 'application/json' }, ...(signal ? { signal } : {}) });
  if (!response.ok) throw new ApiError(response.status);
  return { value: await response.json() as T, cacheable: !hasNoStore(response) };
}

function startRequest<T>(baseUrl: string, path: string, signal?: AbortSignal): Promise<T> {
  const key = cacheKey(baseUrl, path);
  const pending = pendingRequests.get(key);
  if (pending) return pending as Promise<T>;

  const request = fetchResponse<T>(baseUrl, path, signal).then(({ value, cacheable }) => {
    if (cacheable) writeCached(key, value);
    return value;
  });
  pendingRequests.set(key, request);
  request.then(() => {
    if (pendingRequests.get(key) === request) pendingRequests.delete(key);
  }, () => {
    if (pendingRequests.get(key) === request) pendingRequests.delete(key);
  });
  return request;
}

async function request<T>(baseUrl: string, path: string, signal?: AbortSignal): Promise<T> {
  const key = cacheKey(baseUrl, path);
  const cached = readCached(key);
  if (cached) {
    if (Date.now() - cached.storedAt < PUBLIC_API_CACHE_TTL) return cached.value as T;
    if (!pendingRequests.has(key)) void startRequest<T>(baseUrl, path, signal).catch(() => undefined);
    return cached.value as T;
  }
  return startRequest<T>(baseUrl, path, signal);
}

function mediaItem(item: MediaItem): MediaItem {
  return { ...item, author: item.author ?? undefined, sourceUrl: item.sourceUrl ?? undefined };
}

function newsItem(item: NewsItem): NewsItem {
  return { ...item, href: item.href ?? undefined, authorSlug: item.authorSlug ?? undefined };
}

function profileItem(profile: PlayerProfile): PlayerProfile {
  return {
    ...profile,
    media: profile.media.map(mediaItem),
    news: profile.news.map(newsItem),
  };
}

export function createApiRepository(origin: string): PublicApiRepository {
  const baseUrl = origin.replace(/\/$/, '');

  async function listMediaPage(query: GalleryQuery, page = 1): Promise<Page<MediaItem>> {
    const params = new URLSearchParams();
    if (query.kind) params.set('kind', query.kind);
    if (query.tag) params.set('tag', query.tag);
    if (query.game) params.set('game', query.game);
    if (query.from) params.set('date_from', query.from);
    if (query.to) params.set('date_to', query.to);
    params.set('sort', query.sort);
    params.set('page', String(page));
    const result = await request<Page<MediaItem>>(baseUrl, '/media?' + params);
    return { ...result, items: result.items.map(mediaItem) };
  }

  return {
    getInsights(period) {
      return request(baseUrl, '/insights?period=' + encodeURIComponent(period));
    },
    listMediaPage,
    async listMedia(query) {
      const first = await listMediaPage(query);
      const items = [...first.items];
      for (let page = 2; page <= first.pages; page += 1) {
        items.push(...(await listMediaPage(query, page)).items);
      }
      return items;
    },
    async getMedia(id) {
      try {
        return mediaItem(await request<MediaItem>(baseUrl, '/media/' + encodeURIComponent(id)));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    async listNews() {
      return (await request<NewsItem[]>(baseUrl, '/news')).map(newsItem);
    },
    async getNews(id) {
      try {
        const item = await request<NewsDetails>(baseUrl, '/news/' + encodeURIComponent(id));
        return { ...newsItem(item), content: item.content, coverImage: item.coverImage, coverAlt: item.coverAlt, tags: item.tags ?? [] };
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    listPlayers() {
      return request(baseUrl, '/players');
    },
    async search(query) {
      const result = await request<SearchResponse>(baseUrl, '/search?q=' + encodeURIComponent(query));
      return { query: result.query ?? query, groups: result.groups ?? {} };
    },
    async listCalendarBirthdays() {
      const kinds: BirthdayKind[] = ['player_birthday', 'character_birthday'];
      const results = await Promise.allSettled(kinds.map(kind =>
        request<ApiBirthday[]>(baseUrl, '/calendar/events?type=' + kind, AbortSignal.timeout(4500))
          .then(items => items.filter(item => item.kind === kind))));
      return results.flatMap(result => result.status === 'fulfilled' ? result.value.map(item => ({
        id: item.id, kind: item.kind, title: item.title, start: item.start, end: item.end,
        game: (item.gameCode ? birthdayGames[item.gameCode] : undefined) ?? item.gameName ?? undefined,
        image: item.image ?? undefined,
        href: item.href ?? undefined,
        playerSlug: item.playerSlug ?? undefined,
      })) : []);
    },
    async getPlayer(slug) {
      try {
        return profileItem(await request<PlayerProfile>(baseUrl, '/players/' + encodeURIComponent(slug)));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
  };
}
