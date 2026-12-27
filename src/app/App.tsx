import { PageState } from '../components/PageState';
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import { MotionConfig } from 'motion/react';
import { CONTROL_SPRING } from '../components/siteMotion';
import { Header } from './Header';
import { SiteFooter } from './SiteFooter';
import { Skeleton } from '../components/Skeleton';
import { AccountSessionProvider } from '../data/accountSession';
import { ScrollToTopButton } from '../components/ScrollToTopButton';
import { UpdatePopoverHost } from '../components/updatePopover/UpdatePopoverHost';
import {
  loadAccountPage,
  loadCalendarPage,
  loadCharactersPage,
  loadCommandsPage,
  loadGalleryPage,
  loadHelpPage,
  loadHomePage,
  loadInsightsPage,
  loadLorePage,
  loadNewsArticlePage,
  loadNewsPage,
  loadPlayersPage,
  loadTierListsPage,
  loadWishesPage,
} from './pageLoaders';

const HomePage = lazy(() => loadHomePage().then(m => ({ default: m.HomePage })));
const GalleryPage = lazy(() => loadGalleryPage().then(m => ({ default: m.GalleryPage })));
const PlayersPage = lazy(() => loadPlayersPage().then(m => ({ default: m.PlayersPage })));
const PlayerRoute = lazy(() => loadPlayersPage().then(m => ({ default: m.PlayerRoute })));
const CharactersPage = lazy(() => loadCharactersPage().then(m => ({ default: m.CharactersPage })));
const CanonicalCharacterRoute = lazy(() => loadCharactersPage().then(m => ({ default: m.CanonicalCharacterRoute })));
const CharacterCardRoute = lazy(() => loadCharactersPage().then(m => ({ default: m.CharacterCardRoute })));
const TierListsPage = lazy(() => loadTierListsPage().then(m => ({ default: m.TierListsPage })));
const TierListRoute = lazy(() => loadTierListsPage().then(m => ({ default: m.TierListRoute })));
const CalendarPage = lazy(() => loadCalendarPage().then(m => ({ default: m.CalendarPage })));
const LorePage = lazy(() => loadLorePage().then(m => ({ default: m.LorePage })));
const InsightsPage = lazy(() => loadInsightsPage().then(m => ({ default: m.InsightsPage })));
const CommandsPage = lazy(() => loadCommandsPage().then(m => ({ default: m.CommandsPage })));
const NewsPage = lazy(() => loadNewsPage().then(m => ({ default: m.NewsPage })));
const NewsArticlePage = lazy(() => loadNewsArticlePage().then(m => ({ default: m.NewsArticlePage })));
const HelpPage = lazy(() => loadHelpPage().then(m => ({ default: m.HelpPage })));
const AccountPage = lazy(() => loadAccountPage().then(m => ({ default: m.AccountPage })));
const WishesPage = lazy(() => loadWishesPage().then(m => ({ default: m.WishesPage })));

class PageBoundary extends Component<{ children: ReactNode; pathname: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(previous: Readonly<{ pathname: string }>) {
    if (this.state.failed && previous.pathname !== this.props.pathname) this.setState({ failed: false });
  }
  render() {
    if (this.state.failed) return <RoutePageState kind="error" />;
    return <Suspense fallback={<main id="main" className="inner-page" aria-busy="true" aria-label="Загружаем раздел">
      <Skeleton width="min(24rem, 70%)" height="3rem" />
    </main>}>{this.props.children}</Suspense>;
  }
}

function RoutePageState({ kind }: { kind: 'error' | 'missing' }) {
  useEffect(() => {
    document.title = kind === 'missing' ? 'Страница не найдена — Paimon' : 'Ошибка — Paimon';
  }, [kind]);
  return <main id="main" className="page-state-main"><PageState kind={kind} /></main>;
}

export function App() {
  const [search, setSearch] = useState(false);
  const [updateOpenSignal, setUpdateOpenSignal] = useState(0);
  const searchOrigin = useRef<HTMLElement | null>(null);
  function openSearch() {
    if (!search) searchOrigin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSearch(true);
  }
  function closeSearch(restoreFocus = true) {
    setSearch(false);
    if (!restoreFocus) return;
    requestAnimationFrame(() => {
      const origin = searchOrigin.current;
      if (origin?.isConnected && origin !== document.body) origin.focus({ preventScroll: true });
    });
  }
  const { pathname, hash } = useLocation();
  const gallery = pathname === '/media' || pathname.startsWith('/media/');
  const calendar = pathname.startsWith('/calendar');
  const lore = pathname === '/lore';
  const insights = pathname === '/insights';
  const page = gallery ? '/media' : pathname;
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openSearch(); }
    };
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, [search]);
  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [page, hash]);
  return <MotionConfig reducedMotion="user" transition={CONTROL_SPRING}><AccountSessionProvider>
    <a className="skip-link" href="#main">К содержимому</a>
    <Header search={search} openSearch={openSearch} closeSearch={closeSearch} />
    <PageBoundary pathname={pathname}>
      <Routes>
        <Route path="/" element={<HomePage openSearch={openSearch} />} />
        <Route path="/media/:id?" element={<GalleryPage />} />
        <Route path="/users" element={<PlayersPage />} />
        <Route path="/users/:slug" element={<PlayerRoute />} />
        <Route path="/characters" element={<CharactersPage />} />
        <Route path="/characters/:id" element={<CanonicalCharacterRoute />} />
        <Route path="/character-cards/:id" element={<CharacterCardRoute />} />
        <Route path="/tierlists" element={<TierListsPage />} />
        <Route path="/tierlists/:id" element={<TierListRoute />} />
        <Route path="/insights" element={<InsightsPage />} />
        <Route path="/lore" element={<LorePage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/help" element={<HelpPage openSiteSearch={openSearch} />} />
        <Route path="/wishes" element={<WishesPage />} />
        <Route path="/commands" element={<CommandsPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/account/recovery/reset" element={<AccountPage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/news/:id" element={<NewsArticlePage />} />
        <Route path="*" element={<RoutePageState kind="missing" />} />
      </Routes>
    </PageBoundary>
    {!gallery && !calendar && !insights && !lore && (
      <SiteFooter onOpenUpdate={() => setUpdateOpenSignal(n => n + 1)} />
    )}
    <UpdatePopoverHost searchOpen={search} openSignal={updateOpenSignal} />
    <ScrollToTopButton />
  </AccountSessionProvider></MotionConfig>;
}
