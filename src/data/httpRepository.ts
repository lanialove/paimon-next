import type { GalleryQuery, MediaItem, NewsItem, Page, PaimonRepository, PlayerProfile } from './types';

export type PublicApiRepository = Pick<PaimonRepository,
  'listMediaPage' | 'listMedia' | 'getMedia' | 'listNews' | 'listPlayers' | 'getPlayer'>;

class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API HTTP ${status}`);
  }
}

async function request<T>(baseUrl: string, path: string): Promise<T> {
  const response = await fetch(baseUrl + path, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new ApiError(response.status);
  return await response.json() as T;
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
    if (query.from) params.set('date_from', query.from);
    if (query.to) params.set('date_to', query.to);
    params.set('sort', query.sort);
    params.set('page', String(page));
    const result = await request<Page<MediaItem>>(baseUrl, '/media?' + params);
    return { ...result, items: result.items.map(mediaItem) };
  }

  return {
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
    listPlayers() {
      return request(baseUrl, '/players');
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
