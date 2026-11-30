import { useEffect, useState } from 'react';
import { BrandLink } from '../components/BrandLink';
import { Link, Route, Routes, useLocation } from 'react-router';
import { MotionConfig } from 'motion/react';
import { Destination, Header } from './Header';
import { allEntries, utilityEntries } from './navigation';
import { HomePage } from '../pages/HomePage';
import { GalleryPage } from '../pages/GalleryPage';
import { PlayerRoute, PlayersPage } from '../pages/PlayersPage';
import { CalendarPage } from '../pages/CalendarPage';

function HelpPage() {
  useEffect(() => { document.title = 'Центр помощи — Paimon'; }, []);
  return <main id="main" className="inner-page"><h1>Центр помощи</h1><dl>{allEntries.filter(entry=>entry.href !== '/help').map(entry =>
    <div key={entry.href}><dt><Destination entry={entry}>{entry.label}</Destination></dt><dd>{entry.description}</dd></div>)}</dl></main>;
}

export function App() {
  const [search, setSearch] = useState(false);
  const { pathname } = useLocation();
  const gallery = pathname === '/media' || pathname.startsWith('/media/');
  const calendar = pathname.startsWith('/calendar');
  const page = gallery ? '/media' : pathname;
  useEffect(() => { window.scrollTo({ top:0, behavior:'instant' }); }, [page]);
  return <MotionConfig reducedMotion="user" transition={{ type:'spring', stiffness:380, damping:36 }}>
    <a className="skip-link" href="#main">К содержимому</a>
    <Header search={search} openSearch={()=>setSearch(true)} closeSearch={()=>setSearch(false)} />
    <Routes>
      <Route path="/" element={<HomePage openSearch={()=>setSearch(true)} />} />
      <Route path="/media/:id?" element={<GalleryPage />} />
      <Route path="/users" element={<PlayersPage />} />
      <Route path="/users/:slug" element={<PlayerRoute />} />
      <Route path="/calendar" element={<CalendarPage />} />
      <Route path="/help" element={<HelpPage />} />
      <Route path="*" element={<main id="main" className="inner-page"><h1>Страница не найдена</h1><Link to="/">На главную</Link></main>} />
    </Routes>
    {!gallery && !calendar && <footer className="footer"><BrandLink />
      <nav>{utilityEntries.map(entry=><Destination entry={entry} key={entry.href}>{entry.label}</Destination>)}</nav><em>Берегите воспоминания и друг друга</em></footer>}
  </MotionConfig>;
}

