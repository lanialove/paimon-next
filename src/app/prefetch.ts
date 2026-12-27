import { repository } from '../data/repository';
import {
  loadCalendarPage,
  loadCharactersPage,
  loadCommandsPage,
  loadGalleryPage,
  loadHelpPage,
  loadInsightsPage,
  loadLorePage,
  loadNewsArticlePage,
  loadNewsPage,
  loadPlayersPage,
  loadTierListsPage,
  loadWishesPage,
} from './pageLoaders';

export const loadSiteSearch = () => import('./SiteSearch');

type PrefetchTarget = {
  match: (pathname: string) => boolean;
  key: string;
  preload: (pathname: string) => void;
};

const TARGETS: PrefetchTarget[] = [
  {
    key: '/media',
    match: path => path === '/media' || path.startsWith('/media/'),
    preload: () => {
      void loadGalleryPage().catch(() => undefined);
      void repository.listMediaPage({ sort: 'newest' }).catch(() => undefined);
    },
  },
  {
    key: '/users',
    match: path => path === '/users' || path.startsWith('/users/'),
    preload: path => {
      void loadPlayersPage().catch(() => undefined);
      if (path === '/users') void repository.listPlayers().catch(() => undefined);
    },
  },
  {
    key: '/characters',
    match: path => path === '/characters' || path.startsWith('/characters/'),
    preload: path => {
      void loadCharactersPage().catch(() => undefined);
      if (path === '/characters') void repository.listCanonicalCharacters().catch(() => undefined);
    },
  },
  {
    key: '/character-cards',
    match: path => path.startsWith('/character-cards/'),
    preload: () => {
      void loadCharactersPage().catch(() => undefined);
    },
  },
  {
    key: '/tierlists',
    match: path => path === '/tierlists' || path.startsWith('/tierlists/'),
    preload: path => {
      void loadTierListsPage().catch(() => undefined);
      const id = path.startsWith('/tierlists/') ? path.slice('/tierlists/'.length) : '';
      if (id) void repository.getTierlist(decodeURIComponent(id)).catch(() => undefined);
      else void repository.listTierlists().catch(() => undefined);
    },
  },
  {
    key: '/news',
    match: path => path === '/news' || path.startsWith('/news/'),
    preload: path => {
      if (path.startsWith('/news/')) {
        void loadNewsArticlePage().catch(() => undefined);
        return;
      }
      void loadNewsPage().catch(() => undefined);
      void repository.listNews().catch(() => undefined);
    },
  },
  {
    key: '/calendar',
    match: path => path === '/calendar' || path.startsWith('/calendar/'),
    preload: () => {
      void loadCalendarPage().catch(() => undefined);
    },
  },
  {
    key: '/lore',
    match: path => path === '/lore',
    preload: () => {
      void loadLorePage().catch(() => undefined);
      void repository.getLore().catch(() => undefined);
    },
  },
  {
    key: '/insights',
    match: path => path === '/insights',
    preload: () => {
      void loadInsightsPage().catch(() => undefined);
    },
  },
  {
    key: '/commands',
    match: path => path === '/commands',
    preload: () => {
      void loadCommandsPage().catch(() => undefined);
    },
  },
  {
    key: '/help',
    match: path => path === '/help',
    preload: () => {
      void loadHelpPage().catch(() => undefined);
    },
  },
  {
    key: '/wishes',
    match: path => path === '/wishes',
    preload: () => {
      void loadWishesPage().catch(() => undefined);
    },
  },
];

const prefetched = new Set<string>();

function isSaveDataEnabled() {
  if (typeof navigator === 'undefined') return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(connection?.saveData);
}

export function prefetchRoute(href: string) {
  if (!href || isSaveDataEnabled()) return;
  const pathname = href.split(/[?#]/, 1)[0];
  const target = TARGETS.find(entry => entry.match(pathname));
  if (!target || prefetched.has(target.key)) return;
  prefetched.add(target.key);
  target.preload(pathname);
}

export function prefetchSearch() {
  if (isSaveDataEnabled() || prefetched.has('search')) return;
  prefetched.add('search');
  void loadSiteSearch().catch(() => undefined);
}

export function clearPrefetchCache() {
  prefetched.clear();
}
