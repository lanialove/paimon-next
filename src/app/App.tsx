import { useEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router';
import { MotionConfig } from 'motion/react';
import { Header } from './Header';
import { SiteFooter } from './SiteFooter';
import { HomePage } from '../pages/HomePage';
import { GalleryPage } from '../pages/GalleryPage';
import { PlayerRoute, PlayersPage } from '../pages/PlayersPage';
import { CalendarPage } from '../pages/CalendarPage';
import { InsightsPage } from '../pages/InsightsPage';
import { CommandsPage } from '../pages/CommandsPage';
import { NewsPage, NewsArticlePage } from '../pages/NewsPage';
import { HelpPage } from '../pages/HelpPage';
import { CanonicalCharacterRoute, CharacterCardRoute, CharactersPage } from '../pages/CharactersPage';
import { TierListRoute, TierListsPage } from '../pages/TierListsPage';

export function App() {
  const [search, setSearch] = useState(false);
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
  return <MotionConfig reducedMotion="user" transition={{ type:'spring', stiffness:380, damping:36 }}>
    <a className="skip-link" href="#main">К содержимому</a>
    <Header search={search} openSearch={openSearch} closeSearch={closeSearch} />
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
      <Route path="/calendar" element={<CalendarPage />} />
      <Route path="/help" element={<HelpPage openSiteSearch={openSearch} />} />
      <Route path="/commands" element={<CommandsPage />} />
      <Route path="/news" element={<NewsPage />} />
      <Route path="/news/:id" element={<NewsArticlePage />} />
      <Route path="*" element={<main id="main" className="inner-page"><h1>Страница не найдена</h1><Link to="/">На главную</Link></main>} />
    </Routes>
    {!gallery && !calendar && !insights && <SiteFooter />}
  </MotionConfig>;
}

