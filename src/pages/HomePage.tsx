import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDownDoubleIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { MediaGrid, MediaGridSkeleton } from '../components/MediaGrid';
import { measureCard } from '../components/measureCard';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { repository } from '../data/repository';
import type { CalendarEvent, MediaItem, NewsDetails } from '../data/types';
import { listLiveCalendarGameEvents } from '../data/liveCalendar';
import { CalendarEventDialog } from './CalendarDetailDialog';
import { calendarKindLabel, formatCalendarRange, todayISO } from './calendarLayout';
import './news.css';
import './home.css';

function HomeNewsCard({ post }: { post: NewsDetails }) {
  return <Link className="home-news-tile card-surface" ref={measureCard} to={'/news/' + encodeURIComponent(post.id)}>
    {post.coverImage && <><span className="home-news-tile-backdrop" aria-hidden="true" style={{ backgroundImage: `url(${JSON.stringify(post.coverImage)})` }} /><SmoothImage src={post.coverImage} alt="" loading="lazy" /></>}
    <span className="home-news-tile-shade" aria-hidden="true" /><h3>{post.title}</h3>
  </Link>;
}

function HomeNewsSkeleton() {
  return <div className="home-news-tile card-surface" ref={measureCard} aria-hidden="true"><Skeleton fill /><Skeleton width="75%" height="1.5rem" /></div>;
}

const games = ['Genshin Impact', 'Honkai: Star Rail', 'Zenless Zone Zero'] as const;

export function upcomingHomeEvents(events: CalendarEvent[], game: string, now = Date.now()) {
  const today = todayISO(new Date(now));
  return events.filter(event => event.game === game && event.kind === 'event' &&
    (event.endsAt !== undefined ? event.endsAt >= now : event.end >= today))
    .sort((a, b) => {
      const aActive = a.startsAt !== undefined ? a.startsAt <= now : a.start <= today;
      const bActive = b.startsAt !== undefined ? b.startsAt <= now : b.start <= today;
      if (aActive !== bActive) return aActive ? -1 : 1;
      return (aActive ? (a.endsAt ?? Date.parse(a.end)) - (b.endsAt ?? Date.parse(b.end)) :
        (a.startsAt ?? Date.parse(a.start)) - (b.startsAt ?? Date.parse(b.start))) || a.title.localeCompare(b.title, 'ru');
    }).slice(0, 3);
}

function HomeEvents() {
  const root = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const near = useInView(root, { once: true, margin: '500px' });
  const [game, setGame] = useState<string>(games[0]);
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [detail, setDetail] = useState<CalendarEvent>();
  useEffect(() => {
    if (!near) return;
    let active = true;
    setEvents(null); setFailed(false);
    listLiveCalendarGameEvents(game).then(items => { if (active) setEvents(items); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [game, near, retry]);
  const visible = upcomingHomeEvents(events ?? [], game);
  return <motion.section ref={root} initial={reduced ? false : { opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .1 }} transition={{ duration: .6 }} className="content-section section home-events" aria-labelledby="events-title" aria-busy={near && !failed && events === null}>
    <div className="section-heading"><div><p className="section-kicker">Игровой календарь</p><h2 id="events-title">События</h2></div><Link className="text-link" to={'/calendar?view=list&game=' + encodeURIComponent(game)}>В календарь</Link></div>
    <div className="home-game-picker" role="group" aria-label="Выбрать игру">{games.map(name => <button key={name} type="button" aria-pressed={game === name} onClick={() => setGame(name)}>{name}</button>)}</div>
    {failed ? <p className="load-error" role="status">Не удалось загрузить события. <button onClick={() => setRetry(value => value + 1)}>Попробовать снова</button></p> :
      events === null ? <div className="home-event-grid" aria-label="Загружаем события">{games.map(name => <div className="home-event-card" key={name}><Skeleton fill /></div>)}</div> :
      visible.length ? <div className="home-event-grid">{visible.map(event => <button type="button" className="home-event-card card-surface" ref={measureCard} key={event.id} onClick={() => setDetail(event)}>
        {event.image && <SmoothImage src={event.image} alt="" loading="lazy" />}
        <span className="home-event-shade" /><span className="home-event-copy"><small>{calendarKindLabel[event.kind]}　{formatCalendarRange(event.start, event.end)}</small><strong>{event.title}</strong></span>
      </button>)}</div> : <p className="home-empty">Пока нет активных и ближайших событий.</p>}
    <AnimatePresence>{detail && <CalendarEventDialog event={detail} profile={null} onClose={() => setDetail(undefined)} />}</AnimatePresence>
  </motion.section>;
}

export function HomePage({ openSearch }: { openSearch: () => void }) {
  const [media, setMedia] = useState<MediaItem[] | null>(null);
  const [news, setNews] = useState<NewsDetails[] | null>(null);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [newsFailed, setNewsFailed] = useState(false);
  const [mediaRetry, setMediaRetry] = useState(0);
  const [newsRetry, setNewsRetry] = useState(0);
  const reduced = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);
  const heroVisible = useInView(heroRef);
  useEffect(() => {
    document.title = 'Paimon — летопись сообщества';
    let active = true;
    setMediaFailed(false); setMedia(null);
    repository.listMediaPage({ sort: 'newest' })
      .then(result => { if (active) setMedia(result.items.slice(0, 6)); })
      .catch(() => { if (active) setMediaFailed(true); });
    return () => { active = false; };
  }, [mediaRetry]);
  useEffect(() => {
    let active = true;
    setNewsFailed(false); setNews(null);
    repository.listNews()
      .then(async posts => {
        const details = await Promise.all([...posts].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 2).map(post => repository.getNews(post.id)));
        if (active) setNews(details.filter((post): post is NewsDetails => post !== null));
      }).catch(() => { if (active) setNewsFailed(true); });
    return () => { active = false; };
  }, [newsRetry]);
  return <main id="main">
    <section ref={heroRef} className="hero" aria-labelledby="hero-title">
      <motion.div className="hero-copy" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <h1 id="hero-title">Летопись нашего <em>Тейвата<span className="hero-underline" aria-hidden="true" /></em></h1>
        <div className="hero-actions">
          <Link to="/media" className="button button-light squircle">Галерея</Link>
          <Link to="/users" className="button button-light squircle">Игроки</Link>
          <button className="button button-glass icon-button squircle" aria-label="Поиск" onClick={openSearch}><HugeiconsIcon icon={Search01Icon} size={20} /></button>
        </div>
      </motion.div>
      <motion.a className="hero-scroll" href="#hello" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 1, duration: .45 }}><span>Внизу ещё есть</span><span className="hero-scroll-arrow" data-moving={heroVisible && !reduced || undefined}><HugeiconsIcon icon={ArrowDownDoubleIcon} size={24} /></span></motion.a>
    </section>
    <motion.section className="intro section" id="hello" initial={reduced ? false : { opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .15 }} transition={{ duration: .65 }}>
      <div className="intro-content">
        <img className="intro-avatar" src="/assets/paimon-avatar.png" alt="" width="72" height="72" />
        <div><h2>Паймон на связи!</h2>
          <p>Для меня сделали самый настоящий сайт!</p>
          <p>Тут есть всё-всё! Рисунки, видео, лор и мемы. Даже помолиться можно! А ещё мы записали персонажей и участников. Вы тут все вместе прямо как в одном домике!</p>
          <p>В общем это очень удобное место, чтобы следить за событиями и смотреть разные забавные картинки. Вот так вот!</p>
        </div>
      </div>
      <div className="sparkles" aria-hidden="true">✧ &nbsp; ✧ &nbsp; ✧</div>
    </motion.section>
    <motion.section className="content-section section" initial={reduced ? false : { opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .1 }} transition={{ duration: .6 }} aria-labelledby="news-title" aria-busy={!newsFailed && news === null}>
      <div className="section-heading"><h2 id="news-title">Новости</h2><Link className="text-link" to="/news">Все новости</Link></div>
      {newsFailed ? <p className="load-error" role="status">Не удалось загрузить новости. <button onClick={() => setNewsRetry(value => value + 1)}>Попробовать снова</button></p> : <div className="home-news-grid">
        {news === null ? <><span className="sr-only">Загружаем новости</span><HomeNewsSkeleton /><HomeNewsSkeleton /></> : news.length ? news.map(post => <HomeNewsCard key={post.id} post={post} />) : <p className="home-empty">Пока нет новостей.</p>}
      </div>}
    </motion.section>
    <HomeEvents />
    <motion.section initial={reduced ? false : { opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .1 }} transition={{ duration: .6 }} className="content-section section home-gallery" aria-labelledby="gallery-title" aria-busy={!mediaFailed && media === null}>
      <div className="section-heading"><div><p className="section-kicker">Коллекция сообщества</p><h2 id="gallery-title">Недавно в галерее</h2></div><Link className="text-link" to="/media">Вся галерея</Link></div>
      {mediaFailed ? <p className="load-error" role="status">Не удалось загрузить материалы галереи. <button onClick={() => setMediaRetry(value => value + 1)}>Попробовать снова</button></p> : media === null ? <MediaGridSkeleton count={6} /> : media.length ? <MediaGrid items={media} eagerCount={6} /> : <p className="home-empty">Пока в галерее нет работ.</p>}
    </motion.section>
  </main>;
}
