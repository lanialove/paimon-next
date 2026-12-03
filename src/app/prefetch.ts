import { repository } from '../data/repository';

export const loadGalleryPage = () => import('../pages/GalleryPage');
export const loadPlayersPage = () => import('../pages/PlayersPage');
export const loadCalendarPage = () => import('../pages/CalendarPage');
export const loadInsightsPage = () => import('../pages/InsightsPage');
export const loadCommandsPage = () => import('../pages/CommandsPage');
export const loadNewsPage = () => import('../pages/NewsPage');
export const loadHelpPage = () => import('../pages/HelpPage');
export const loadSiteSearch = () => import('./SiteSearch');

type PrefetchTarget = {
  match: (pathname: string) => boolean;
  key: string;
  preload: () => void;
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
    preload: () => {
      void loadPlayersPage().catch(() => undefined);
      void repository.listPlayers().catch(() => undefined);
    },
  },
  {
    key: '/news',
    match: path => path === '/news' || path.startsWith('/news/'),
    preload: () => {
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
  target.preload();
}

export function prefetchSearch() {
  if (isSaveDataEnabled() || prefetched.has('search')) return;
  prefetched.add('search');
  void loadSiteSearch().catch(() => undefined);
}

export function clearPrefetchCache() {
  prefetched.clear();
}
