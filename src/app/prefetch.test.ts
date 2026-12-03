import { afterEach, describe, expect, it, vi } from 'vitest';

const listMediaPage = vi.fn().mockResolvedValue({ items: [], page: 1, pages: 1, total: 0 });
const listPlayers = vi.fn().mockResolvedValue([]);
const listNews = vi.fn().mockResolvedValue([]);
const listCanonicalCharacters = vi.fn().mockResolvedValue([]);
const listTierlists = vi.fn().mockResolvedValue([]);
const getTierlist = vi.fn().mockResolvedValue(null);

vi.mock('../data/repository', () => ({
  repository: { listMediaPage, listPlayers, listNews, listCanonicalCharacters, listTierlists, getTierlist },
}));
vi.mock('../pages/GalleryPage', () => ({ GalleryPage: () => null }));
vi.mock('../pages/PlayersPage', () => ({ PlayersPage: () => null, PlayerRoute: () => null }));
vi.mock('../pages/NewsPage', () => ({ NewsPage: () => null, NewsArticlePage: () => null }));
vi.mock('../pages/CharactersPage', () => ({ CharactersPage: () => null, CanonicalCharacterRoute: () => null, CharacterCardRoute: () => null }));
vi.mock('../pages/TierListsPage', () => ({ TierListsPage: () => null, TierListRoute: () => null }));

describe('prefetchRoute', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it('deduplicates route prefetches and warms repository cache', async () => {
    const { clearPrefetchCache, prefetchRoute } = await import('./prefetch');
    clearPrefetchCache();

    prefetchRoute('/users');
    prefetchRoute('/users/alice');
    prefetchRoute('/users?sort=role');

    expect(listPlayers).toHaveBeenCalledTimes(1);

    prefetchRoute('/media?tag=art');
    prefetchRoute('/media/42');
    expect(listMediaPage).toHaveBeenCalledTimes(1);
    expect(listMediaPage).toHaveBeenCalledWith({ sort: 'newest' });

    prefetchRoute('/news?tag=update');
    expect(listNews).toHaveBeenCalledTimes(1);

    prefetchRoute('/characters');
    prefetchRoute('/characters/furina');
    expect(listCanonicalCharacters).toHaveBeenCalledTimes(1);

    prefetchRoute('/tierlists');
    expect(listTierlists).toHaveBeenCalledTimes(1);
    clearPrefetchCache();
    prefetchRoute('/tierlists/3');
    expect(getTierlist).toHaveBeenCalledWith('3');
    expect(listTierlists).toHaveBeenCalledTimes(1);
  });

  it('skips prefetching when Save-Data is enabled', async () => {
    vi.stubGlobal('navigator', { connection: { saveData: true } });
    const { clearPrefetchCache, prefetchRoute } = await import('./prefetch');
    clearPrefetchCache();

    prefetchRoute('/users');
    prefetchRoute('/media');
    prefetchRoute('/news');
    prefetchRoute('/characters');
    prefetchRoute('/tierlists');

    expect(listPlayers).not.toHaveBeenCalled();
    expect(listMediaPage).not.toHaveBeenCalled();
    expect(listNews).not.toHaveBeenCalled();
    expect(listCanonicalCharacters).not.toHaveBeenCalled();
    expect(listTierlists).not.toHaveBeenCalled();
  });
});
