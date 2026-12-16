import type {
  CalendarEvent,
  CanonicalCharacter,
  CanonicalCharacterDetails,
  CatalogCharacter,
  GalleryQuery,
  GameInfo,
  MediaItem,
  MediaKind,
  NewsDetails,
  NewsItem,
  Page,
  PaimonRepository,
  PlayerCharacterCard,
  PlayerProfile,
  PlayerSummary,
  SearchResponse,
  TagInfo,
  TierList,
  TierListSummary,
} from './types';
import {
  buildGalleryTaxonomy,
  compareMediaItems,
  GALLERY_PAGE_SIZE,
  isSingleServerMediaQuery,
  mediaItemMatches,
  normalizeGalleryQuery,
  resolveCharacterTagNames,
  type NormalizedGalleryQuery,
} from './galleryCatalog';

export type PublicApiRepository = Pick<PaimonRepository,
  | 'getInsights'
  | 'getLore'
  | 'listMediaPage'
  | 'listMedia'
  | 'getMedia'
  | 'listCharacterCatalog'
  | 'listTags'
  | 'listGames'
  | 'listNews'
  | 'getNews'
  | 'listPlayers'
  | 'getPlayer'
  | 'listCanonicalCharacters'
  | 'getCanonicalCharacter'
  | 'getCharacterCard'
  | 'listTierlists'
  | 'getTierlist'
  | 'search'> & {
  listCalendarBirthdays(): Promise<CalendarEvent[]>;
  listCalendarStreams(): Promise<CalendarEvent[]>;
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

type ApiStream = Pick<CalendarEvent, 'id' | 'title' | 'start' | 'end'> & {
  kind: 'stream';
  gameName?: string | null;
  gameCode?: string | null;
  description?: string | null;
  href?: string | null;
};

const birthdayGames: Record<string, string> = {
  genshin: 'Genshin Impact',
  hsr: 'Honkai: Star Rail',
  starrail: 'Honkai: Star Rail',
  zzz: 'Zenless Zone Zero',
  zenless: 'Zenless Zone Zero',
  petitplanet: 'Petit Planet',
};

function freshFor(path: string) {
  if (['/games', '/tags', '/character-catalog'].includes(path)) return 5 * 60_000;
  if (path.startsWith('/search?')) return 30_000;
  return 60_000;
}
const PUBLIC_API_CACHE_LIMIT = 128;

type CacheEntry = { value: unknown; storedAt: number };
type FetchedResponse<T> = { value: T; cacheable: boolean };

const responseCache = new Map<string, CacheEntry>();
type Pending = { request: Promise<unknown>; controller: AbortController; readers: number };
const pendingRequests = new Map<string, Pending>();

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
  for (const pending of pendingRequests.values()) pending.controller.abort();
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

// Only abort the shared transport when its last consumer leaves.
function startRequest<T>(baseUrl: string, path: string, signal?: AbortSignal): Promise<T> {
  const key = cacheKey(baseUrl, path);
  let pending = pendingRequests.get(key);
  if (!pending) {
    const controller = new AbortController();
    const request = fetchResponse<T>(baseUrl, path, controller.signal).then(({ value, cacheable }) => {
      controller.signal.throwIfAborted();
      if (cacheable) writeCached(key, value);
      else responseCache.delete(key);
      return value;
    }).catch(error => {
      if (error instanceof ApiError && error.status === 404) responseCache.delete(key);
      throw error;
    }).finally(() => {
      if (pendingRequests.get(key)?.controller === controller) pendingRequests.delete(key);
    });
    pending = { request, controller, readers: 0 };
    pendingRequests.set(key, pending);
  }

  const shared = pending;
  shared.readers++;
  if (!signal) return shared.request as Promise<T>;
  return new Promise<T>((resolve, reject) => {
    const abort = () => {
      if (--shared.readers === 0 && pendingRequests.get(key) === shared) {
        pendingRequests.delete(key);
        shared.controller.abort();
      }
      reject(signal.reason);
    };
    signal.addEventListener('abort', abort, { once: true });
    (shared.request as Promise<T>).then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

async function request<T>(baseUrl: string, path: string, signal?: AbortSignal): Promise<T> {
  signal?.throwIfAborted();
  const key = cacheKey(baseUrl, path);
  const cached = readCached(key);
  if (cached) {
    const age = Date.now() - cached.storedAt;
    const ttl = freshFor(path);
    if (age >= 0 && age < ttl) return cached.value as T;
    // Allow a short stale window only for lists. Detail pages, search and
    // calendar updates must see removals and changed results immediately on refresh.
    if (age >= ttl && age < ttl * 2 && (path.startsWith('/media?') || path === '/players')) {
      if (!pendingRequests.has(key)) void startRequest<T>(baseUrl, path).catch(() => undefined);
      return cached.value as T;
    }
  }
  return startRequest<T>(baseUrl, path, signal);
}

function mediaItem(item: MediaItem): MediaItem {
  return {
    ...item,
    author: item.author ?? undefined,
    sourceUrl: item.sourceUrl ?? undefined,
    width: item.width ?? undefined,
    height: item.height ?? undefined,
    gameCodes: item.gameCodes ?? undefined,
  };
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

  interface SingleMediaParams {
    kind?: MediaKind;
    games: readonly string[];
    tags: readonly string[];
    from?: string;
    to?: string;
    sort: 'newest' | 'oldest';
  }

  async function fetchSingleMediaPage(query: SingleMediaParams, page = 1, signal?: AbortSignal): Promise<Page<MediaItem>> {
    const params = new URLSearchParams();
    if (query.kind) params.set('kind', query.kind);
    for (const game of [...query.games].sort()) params.append('game', game);
    for (const tag of [...query.tags].sort()) params.append('tag', tag);
    if (query.from) params.set('date_from', query.from);
    if (query.to) params.set('date_to', query.to);
    params.set('sort', query.sort);
    params.set('page', String(page));
    const result = await request<Page<MediaItem>>(baseUrl, '/media?' + params, signal);
    return { ...result, items: result.items.map(mediaItem) };
  }

  async function fetchAllSinglePages(query: SingleMediaParams, signal?: AbortSignal): Promise<MediaItem[]> {
    const first = await fetchSingleMediaPage(query, 1, signal);
    const pages = [first.items];
    let next = 2;
    async function readPages() {
      while (next <= first.pages) {
        const page = next++;
        pages[page - 1] = (await fetchSingleMediaPage(query, page, signal)).items;
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, first.pages - 1) }, readPages));
    return pages.flat();
  }

  function listCharacterCatalog(): Promise<CatalogCharacter[]> {
    return request<CatalogCharacter[]>(baseUrl, '/character-catalog').then(items =>
      items.map(item => ({
        id: item.id,
        name: item.name,
        game: item.game,
        image: item.image,
      })),
    );
  }

  function listTags(): Promise<TagInfo[]> {
    return request<TagInfo[]>(baseUrl, '/tags').then(items =>
      items.map(item => ({
        id: item.id,
        name: item.name,
        aliases: item.aliases ?? [],
        characterIds: item.characterIds ?? [],
      })),
    );
  }

  function listGames(): Promise<GameInfo[]> {
    return request<GameInfo[]>(baseUrl, '/games').then(items =>
      items.map(item => ({ code: item.code, name: item.name })),
    );
  }

  async function fetchMergedMedia(normalized: NormalizedGalleryQuery, signal?: AbortSignal): Promise<MediaItem[]> {
    signal?.throwIfAborted();
    // Without a character filter the server already applies every tag and game.
    const [catalog, tags, games] = normalized.characters.length ? await Promise.all([
      listCharacterCatalog(),
      listTags(),
      listGames(),
    ]) : [[], [], []];
    const taxonomy = buildGalleryTaxonomy(catalog, tags, games);

    const charTags = normalized.characters.length > 0
      ? resolveCharacterTagNames(normalized.characters, taxonomy)
      : [];
    if (normalized.characters.length > 0 && charTags.length === 0) {
      return [];
    }

    const baseCommon = {
      games: normalized.games,
      from: normalized.from || undefined,
      to: normalized.to || undefined,
      sort: normalized.sort,
    } as const;

    let selectedTags: readonly string[] = [];
    if (normalized.characters.length > 0 && normalized.tags.length > 0) {
      selectedTags = charTags.length <= normalized.tags.length ? charTags : normalized.tags;
    } else if (normalized.characters.length > 0) {
      selectedTags = charTags;
    } else if (normalized.tags.length > 0) {
      selectedTags = normalized.tags;
    }
    const kinds: (MediaKind | undefined)[] = normalized.kinds.length ? normalized.kinds : [undefined];
    const fanout = kinds.map(kind => ({
      ...baseCommon,
      kind,
      tags: selectedTags,
    }));

    const batches = await Promise.all(fanout.map(params => fetchAllSinglePages(params, signal)));
    const byId = new Map<string, MediaItem>();
    for (const batch of batches) {
      for (const item of batch) {
        if (!byId.has(item.id)) byId.set(item.id, item);
      }
    }

    return [...byId.values()]
      .filter(item => !normalized.characters.length || mediaItemMatches(item, normalized, taxonomy))
      .sort((a, b) => compareMediaItems(a, b, normalized.sort));
  }

  async function listMediaPage(query: GalleryQuery, page = 1, signal?: AbortSignal): Promise<Page<MediaItem>> {
    const normalized = normalizeGalleryQuery(query);
    if (normalized.characters.length && !normalized.tags.length && normalized.kinds.length <= 1) {
      const taxonomy = buildGalleryTaxonomy(...await Promise.all([listCharacterCatalog(), listTags(), listGames()]));
      const tags = resolveCharacterTagNames(normalized.characters, taxonomy);
      if (!tags.length) return { items: [], page: 1, pages: 1, total: 0 };
      const result = await fetchSingleMediaPage({ ...normalized, kind: normalized.kinds[0], tags }, page, signal);
      return { ...result, items: result.items.sort((a, b) => compareMediaItems(a, b, normalized.sort)) };
    }
    if (isSingleServerMediaQuery(normalized)) {
      return fetchSingleMediaPage({
        kind: normalized.kinds[0],
        games: normalized.games,
        tags: normalized.tags,
        from: normalized.from || undefined,
        to: normalized.to || undefined,
        sort: normalized.sort,
      }, page, signal);
    }

    const all = await fetchMergedMedia(normalized, signal);
    const pages = Math.max(1, Math.ceil(all.length / GALLERY_PAGE_SIZE));
    const safePage = Math.min(Math.max(1, page), pages);
    const start = (safePage - 1) * GALLERY_PAGE_SIZE;
    return {
      items: all.slice(start, start + GALLERY_PAGE_SIZE),
      page: safePage,
      pages,
      total: all.length,
    };
  }

  return {
    getInsights(period) {
      return request(baseUrl, '/insights?period=' + encodeURIComponent(period));
    },
    getLore(signal) {
      return request(baseUrl, '/lore', signal);
    },
    listMediaPage,
    async listMedia(query) {
      const normalized = normalizeGalleryQuery(query);
      if (!isSingleServerMediaQuery(normalized)) {
        return fetchMergedMedia(normalized);
      }
      return fetchAllSinglePages({
        kind: normalized.kinds[0],
        games: normalized.games,
        tags: normalized.tags,
        from: normalized.from || undefined,
        to: normalized.to || undefined,
        sort: normalized.sort,
      });
    },
    listCharacterCatalog,
    listTags,
    listGames,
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
    async getNews(id, signal) {
      try {
        const item = await request<NewsDetails>(baseUrl, '/news/' + encodeURIComponent(id), signal);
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
    async search(query, signal) {
      const result = await request<SearchResponse>(baseUrl, '/search?q=' + encodeURIComponent(query), signal);
      return { query: result.query ?? query, groups: result.groups ?? {} };
    },
    async listCalendarStreams() {
      const items = await request<ApiStream[]>(
        baseUrl,
        '/calendar/events?type=stream&date_from=2000-01-01&date_to=2100-12-31',
        AbortSignal.timeout(4500),
      );
      return items.filter(item => item.kind === 'stream').map(item => ({
        id: item.id,
        kind: 'stream' as const,
        title: item.title,
        start: item.start,
        end: item.end,
        game: (item.gameCode ? birthdayGames[item.gameCode] : undefined) ?? item.gameName ?? undefined,
        description: item.description ?? undefined,
        href: item.href ?? undefined,
      }));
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
          avatar: item.kind === 'character_birthday' ? item.image ?? undefined : undefined,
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
