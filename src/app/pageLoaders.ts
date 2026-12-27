// Dynamic imports only: the entry script uses them before the app shell has loaded.
// The staff build also reads this file through the entry script. Without the condition it would
// emit about 600 KB of home page images, which it never shows.
export const loadHomePage = () => import.meta.env.MODE === 'staff'
  ? Promise.reject(new Error('Public page'))
  : import('../pages/HomePage');
export const loadHomeHero = () => import.meta.env.MODE === 'staff'
  ? Promise.reject(new Error('Public page'))
  : import('../pages/homeHero');
export const loadGalleryPage = () => import('../pages/GalleryPage');
export const loadPlayersPage = () => import('../pages/PlayersPage');
export const loadCharactersPage = () => import('../pages/CharactersPage');
export const loadTierListsPage = () => import('../pages/TierListsPage');
export const loadCalendarPage = () => import('../pages/CalendarPage');
export const loadLorePage = () => import('../pages/LorePage');
export const loadInsightsPage = () => import('../pages/InsightsPage');
export const loadCommandsPage = () => import('../pages/CommandsPage');
export const loadNewsPage = () => import('../pages/NewsPage');
export const loadNewsArticlePage = () => import('../pages/NewsArticlePage');
export const loadHelpPage = () => import('../pages/HelpPage');
export const loadWishesPage = () => import('../pages/WishesPage');
export const loadAccountPage = () => import('../pages/AccountPage');
