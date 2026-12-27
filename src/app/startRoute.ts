import type { PaimonRepository } from '../data/types';
import {
  loadAccountPage,
  loadCalendarPage,
  loadCharactersPage,
  loadCommandsPage,
  loadGalleryPage,
  loadHelpPage,
  loadHomeHero,
  loadHomePage,
  loadInsightsPage,
  loadLorePage,
  loadNewsArticlePage,
  loadNewsPage,
  loadPlayersPage,
  loadTierListsPage,
  loadWishesPage,
} from './pageLoaders';

interface StartRoute {
  path: RegExp;
  load: () => Promise<unknown>;
  /** The request the page makes on mount. The repository hands the same answer to the page. */
  request?: (repository: PaimonRepository, id: string, search: string) => Promise<unknown> | undefined;
}

const ROUTES: StartRoute[] = [
  {
    path: /^\/$/,
    load: () => Promise.all([loadHomePage(), loadHomeHero().then(({ preloadHero }) => preloadHero())]),
  },
  {
    path: /^\/media(?:\/[^/]+)?$/,
    load: loadGalleryPage,
    // Filtered links build their own query, so only the plain feed is requested here.
    request: (repository, _, search) => search ? undefined : repository.listMediaPage({ sort: 'newest' }),
  },
  { path: /^\/news$/, load: loadNewsPage, request: repository => repository.listNews() },
  { path: /^\/news\/([^/]+)$/, load: loadNewsArticlePage, request: (repository, id) => repository.getNews(id) },
  { path: /^\/users$/, load: loadPlayersPage, request: repository => repository.listPlayers() },
  { path: /^\/users\/([^/]+)$/, load: loadPlayersPage, request: (repository, slug) => repository.getPlayer(slug) },
  { path: /^\/characters$/, load: loadCharactersPage, request: repository => repository.listCanonicalCharacters() },
  {
    path: /^\/characters\/([^/]+)$/,
    load: loadCharactersPage,
    request: (repository, id) => repository.getCanonicalCharacter(id),
  },
  {
    path: /^\/character-cards\/([^/]+)$/,
    load: loadCharactersPage,
    request: (repository, id) => repository.getCharacterCard(id),
  },
  { path: /^\/tierlists$/, load: loadTierListsPage, request: repository => repository.listTierlists() },
  { path: /^\/tierlists\/([^/]+)$/, load: loadTierListsPage, request: (repository, id) => repository.getTierlist(id) },
  { path: /^\/lore$/, load: loadLorePage, request: repository => repository.getLore() },
  {
    path: /^\/calendar$/,
    load: loadCalendarPage,
    // The schedule of the game on screen; the page joins the same request.
    request: (_, __, search) => import('../data/liveCalendar').then(module => module.listLiveCalendarGameEvents(
      module.calendarStartGame(new URLSearchParams(search).get('game')))),
  },
  { path: /^\/insights$/, load: loadInsightsPage },
  { path: /^\/commands$/, load: loadCommandsPage },
  { path: /^\/help$/, load: loadHelpPage },
  { path: /^\/wishes$/, load: loadWishesPage },
  { path: /^\/account(?:\/recovery\/reset)?$/, load: loadAccountPage },
];

/** Starts the code and the first request of the opened page next to the app shell, not after it. */
export function preloadStartRoute(pathname: string, search: string): void {
  const path = pathname.replace(/(.)\/+$/, '$1');
  for (const route of ROUTES) {
    const match = route.path.exec(path);
    if (!match) continue;
    void route.load().catch(() => undefined);
    const { request } = route;
    // A failure stays silent here: the page repeats the request and shows its own error.
    if (request) {
      void import('../data/repository')
        .then(({ repository }) => request(repository, decodeURIComponent(match[1] ?? ''), search))
        .catch(() => undefined);
    }
    return;
  }
}
