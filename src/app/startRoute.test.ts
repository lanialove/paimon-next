import { beforeEach, describe, expect, it, vi } from 'vitest';

const repository = {
  listMediaPage: vi.fn().mockResolvedValue(undefined),
  listNews: vi.fn().mockResolvedValue([]),
  getNews: vi.fn().mockResolvedValue(null),
  getPlayer: vi.fn().mockResolvedValue(null),
};
const loaders = vi.hoisted(() => ({
  loadHomePage: vi.fn(async () => ({})),
  loadHomeHero: vi.fn(async () => ({ preloadHero: vi.fn() })),
  loadGalleryPage: vi.fn(async () => ({})),
  loadNewsPage: vi.fn(async () => ({})),
  loadNewsArticlePage: vi.fn(async () => ({})),
  loadPlayersPage: vi.fn(async () => ({})),
}));

vi.mock('../data/repository', () => ({ repository }));
vi.mock('./pageLoaders', () => ({
  ...loaders,
  loadAccountPage: vi.fn(),
  loadCalendarPage: vi.fn(),
  loadCharactersPage: vi.fn(),
  loadCommandsPage: vi.fn(),
  loadHelpPage: vi.fn(),
  loadInsightsPage: vi.fn(),
  loadLorePage: vi.fn(),
  loadTierListsPage: vi.fn(),
  loadWishesPage: vi.fn(),
}));

import { preloadStartRoute } from './startRoute';

describe('preloadStartRoute', () => {
  beforeEach(() => vi.clearAllMocks());

  it('starts the page code and its first request together', async () => {
    preloadStartRoute('/news/', '');
    expect(loaders.loadNewsPage).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(repository.listNews).toHaveBeenCalledTimes(1));
  });

  it('passes the decoded address part to the detail request', async () => {
    preloadStartRoute('/users/%D0%B8%D0%BC%D1%8F', '');
    await vi.waitFor(() => expect(repository.getPlayer).toHaveBeenCalledWith('имя'));
    expect(loaders.loadPlayersPage).toHaveBeenCalledTimes(1);
  });

  it('asks for the plain gallery feed only when the link carries no filters', async () => {
    preloadStartRoute('/media', '?tag=art');
    preloadStartRoute('/media/42', '');
    expect(loaders.loadGalleryPage).toHaveBeenCalledTimes(2);
    await vi.waitFor(() => expect(repository.listMediaPage).toHaveBeenCalledTimes(1));
    expect(repository.listMediaPage).toHaveBeenCalledWith({ sort: 'newest' });
  });

  it('loads code and the main picture on the home page, and nothing for an unknown address', async () => {
    preloadStartRoute('/', '');
    preloadStartRoute('/nowhere', '');
    expect(loaders.loadHomePage).toHaveBeenCalledTimes(1);
    expect(loaders.loadHomeHero).toHaveBeenCalledTimes(1);
    await new Promise(resolve => setTimeout(resolve, 0));
    for (const request of Object.values(repository)) expect(request).not.toHaveBeenCalled();
  });
});
