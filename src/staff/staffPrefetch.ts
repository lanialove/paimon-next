export const loadStaffDashboardPage = () => import('./DashboardPage');
export const loadStaffAccountsPage = () => import('./AccountsPage');
export const loadStaffNewsPage = () => import('./NewsAdminPage');
export const loadStaffMediaPage = () => import('./MediaAdminPage');
export const loadStaffTierlistsPage = () => import('./TierlistsAdminPage');
export const loadStaffTierlistCatalogPage = () => import('./TierlistCatalogAdminPage');
export const loadStaffStreamsPage = () => import('./StreamsAdminPage');
export const loadStaffPlayersPage = () => import('./PlayersAdminPage');
export const loadStaffCharactersPage = () => import('./CharactersAdminPage');
export const loadStaffTaxonomyPage = () => import('./TaxonomyAdminPage');
export const loadStaffAssistancePage = () => import('./AssistanceAdminPage');
export const loadStaffWishesPage = () => import('./WishesAdminPage');
export const loadStaffSettingsPage = () => import('./SettingsAdminPage');
export const loadStaffAuditPage = () => import('./AuditPage');

const TARGETS: [string, string, () => Promise<unknown>][] = [
  ['/accounts', 'accounts', loadStaffAccountsPage],
  ['/news', 'news', loadStaffNewsPage],
  ['/media', 'media', loadStaffMediaPage],
  ['/tierlist-catalog', 'tierlist-catalog', loadStaffTierlistCatalogPage],
  ['/tierlists', 'tierlists', loadStaffTierlistsPage],
  ['/calendar', 'calendar', loadStaffStreamsPage],
  ['/players', 'players', loadStaffPlayersPage],
  ['/characters', 'characters', loadStaffCharactersPage],
  ['/positions', 'characters', loadStaffCharactersPage],
  ['/tags', 'taxonomy', loadStaffTaxonomyPage],
  ['/affiliations', 'taxonomy', loadStaffTaxonomyPage],
  ['/assistance', 'assistance', loadStaffAssistancePage],
  ['/wishes', 'wishes', loadStaffWishesPage],
  ['/settings', 'settings', loadStaffSettingsPage],
  ['/audit', 'audit', loadStaffAuditPage],
  ['/', 'dashboard', loadStaffDashboardPage],
];

const prefetched = new Set<string>();

function isSaveDataEnabled() {
  if (typeof navigator === 'undefined') return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(connection?.saveData);
}

function staffRouteTarget(pathname: string) {
  const normalized = pathname.split(/[?#]/, 1)[0];
  return TARGETS.find(([prefix]) => normalized === prefix || (prefix !== '/' && normalized.startsWith(`${prefix}/`)));
}

export function staffRouteKey(pathname: string) {
  return staffRouteTarget(pathname)?.[1];
}

export function prefetchStaffRoute(href: string) {
  if (!href || isSaveDataEnabled()) return;
  const target = staffRouteTarget(href);
  if (!target || prefetched.has(target[1])) return;
  prefetched.add(target[1]);
  void target[2]().catch(() => undefined);
}

export function clearStaffPrefetchCache() {
  prefetched.clear();
}
