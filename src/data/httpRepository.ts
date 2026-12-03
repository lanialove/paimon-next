import type { CalendarEvent, CanonicalCharacter, CanonicalCharacterDetails, GalleryQuery, MediaItem, NewsDetails, NewsItem, Page, PaimonRepository, PlayerCharacterCard, PlayerProfile, PlayerSummary, SearchResponse, TierList, TierListSummary } from './types';

export type PublicApiRepository = Pick<PaimonRepository,
  'getInsights' | 'listMediaPage' | 'listMedia' | 'getMedia' | 'listNews' | 'getNews' | 'listPlayers' | 'getPlayer' |
  'listCanonicalCharacters' | 'getCanonicalCharacter' | 'getCharacterCard' | 'listTierlists' | 'getTierlist' | 'search'> & {
  listCalendarBirthdays(): Promise<CalendarEvent[]>;
};

type BirthdayKind = 'player_birthday' | 'character_birthday';
type ApiBirthday = Pick<CalendarEvent, 'id' | 'title' | 'start' | 'end'> & {
  kind: BirthdayKind;
  gameName?: string | null;
  gameCode?: string | null;
  playerSlug?: string | null;
  characterSlug?: string | null;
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

function localPath(href?: string) {
  if (!href) return undefined;
  if (href.startsWith('/')) return href;
  try {
    const url = new URL(href);
    return url.pathname + url.search + url.hash;
  } catch {
    return href;
  }
}

function playerSummaryItem(player: PlayerSummary): PlayerSummary {
  return {
    ...player,
    characters: player.characters.map(character => {
      const href = localPath(character.href);
      return {
        ...character,
        href: href?.startsWith('/characters/') ? href.replace('/characters/', '/character-cards/') : href,
      };
    }),
  };
}

function profileItem(profile: PlayerProfile): PlayerProfile {
  return {
    ...playerSummaryItem(profile),
    tierlists: profile.tierlists.map(tierlist => ({ ...tierlist, href: localPath(tierlist.href) })),
    media: profile.media.map(mediaItem),
    news: profile.news.map(newsItem),
  };
}

function canonicalCharacterDetails(item: CanonicalCharacterDetails): CanonicalCharacterDetails {
  return { ...item, media: (item.media ?? []).map(mediaItem) };
}

function characterCard(item: PlayerCharacterCard): PlayerCharacterCard {
  return { ...item, media: item.media?.map(mediaItem) };
}

function tierList(item: TierList): TierList {
  return { ...item, href: localPath(item.href) ?? `/tierlists/${item.id}` };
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
    async listPlayers() {
      return (await request<PlayerSummary[]>(baseUrl, '/players')).map(playerSummaryItem);
    },
    listCanonicalCharacters() {
      return request<CanonicalCharacter[]>(baseUrl, '/character-catalog');
    },
    async getCanonicalCharacter(id) {
      try {
        return canonicalCharacterDetails(await request<CanonicalCharacterDetails>(
          baseUrl, '/character-catalog/' + encodeURIComponent(id),
        ));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    async getCharacterCard(id) {
      try {
        return characterCard(await request<PlayerCharacterCard>(
          baseUrl, '/characters/' + encodeURIComponent(id),
        ));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    async listTierlists() {
      return (await request<TierListSummary[]>(baseUrl, '/tierlists')).map(tierListSummary => ({
        ...tierListSummary,
        href: localPath(tierListSummary.href) ?? `/tierlists/${tierListSummary.id}`,
      }));
    },
    async getTierlist(id) {
      try {
        return tierList(await request<TierList>(baseUrl, '/tierlists/' + encodeURIComponent(id)));
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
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
      return results.flatMap(result => result.status === 'fulfilled' ? result.value.map(item => {
        const originalHref = localPath(item.href ?? undefined);
        const roleHref = originalHref?.startsWith('/characters/')
          ? originalHref.replace('/characters/', '/character-cards/') : originalHref;
        return {
          id: item.id, kind: item.kind, title: item.title, start: item.start, end: item.end,
          game: (item.gameCode ? birthdayGames[item.gameCode] : undefined) ?? item.gameName ?? undefined,
          image: item.image ?? undefined,
          href: item.kind === 'character_birthday' && item.gameCode && item.characterSlug
            ? '/characters/' + encodeURIComponent(item.characterSlug) : roleHref,
          playerSlug: item.playerSlug ?? undefined,
        };
      }) : []);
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
