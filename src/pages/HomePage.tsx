import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { hasNewsReturn, useNewsReturn } from './newsReturn';
import { Link, useLocation } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDownDoubleIcon, ArrowRight01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { InlineState } from '../components/InlineState';
import { MediaGridSkeleton } from '../components/MediaGridSkeleton';
import { measureCard } from '../components/measureCard';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import {
  CARD_SPRING,
  CONTROL_SPRING,
  MEDIA_SPRING,
  SITE_EASE,
  cardHoverVariants,
  mediaZoomVariants,
  tapMotion,
  useHoverNudge,
} from '../components/siteMotion';
import { repository } from '../data/repository';
import type { CalendarEvent, MediaItem, NewsItem } from '../data/types';
import hero1280 from '../assets/hero-1280.webp';
import hero1920 from '../assets/hero-1920.webp';
import hero2560 from '../assets/hero-2560.webp';
import hero3840 from '../assets/hero-3840.webp';
import avatar from '../assets/paimon-avatar.webp';
import { prefetchRoute, prefetchSearch } from '../app/prefetch';
import { calendarKindLabel, formatCalendarRange, todayISO } from './calendarLayout';
import { NewsCard, NewsCardSkeleton } from './NewsCard';
import './home.css';

const MediaGrid = lazy(() => import('../components/MediaGrid').then(m => ({ default: m.MediaGrid })));
const CalendarEventDialog = lazy(() => import('./CalendarDetailDialog').then(m => ({ default: m.CalendarEventDialog })));

const MotionLink = motion.create(Link);
const homeEventVariants = cardHoverVariants(-3);
const homeEventMediaVariants = mediaZoomVariants(1.04);
const heroButtonVariants = {
  rest: { y: 0, scale: 1 },
  hover: { y: -4, scale: 1 },
  tap: { y: 1, scale: 0.955 },
};

const heroSources = [`${hero1280} 1280w`, `${hero1920} 1920w`, `${hero2560} 2560w`, `${hero3840} 3840w`].join(', ');
const titleReveal = { opacity: 1, y: 0, filter: 'blur(0px)' };
const contentViewport = { once: true, amount: .14, margin: '0px 0px -24px 0px' } as const;

function revealOnScroll(reduced: boolean | null, delay = 0, blur = false) {
  return {
    initial: reduced ? false as const : { opacity: 0, y: 18, ...(blur && { filter: 'blur(5px)' }) },
    whileInView: reduced ? undefined : { opacity: 1, y: 0, ...(blur && { filter: 'blur(0px)' }) },
    transition: reduced ? { duration: 0 } : { type: 'tween' as const, duration: .62, delay, ease: SITE_EASE },
    viewport: contentViewport,
  };
}

function ShootingStar({ side, delay }: { side: 'left' | 'right'; delay: number }) {
  return <div className={`hero-comet hero-comet--${side}`} aria-hidden="true">
    <motion.span initial={{ x: '-55%', opacity: 0 }} animate={{ x: '135%', opacity: [0, 1, .9, 0] }}
      transition={{ type: 'tween', duration: 1, delay, repeat: Infinity, repeatDelay: 11, ease: 'linear' }} />
  </div>;
}

function HomeHero({ openSearch }: { openSearch: () => void }) {
  const reduced = useReducedMotion();
  const [searchHovered, setSearchHovered] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const visible = useInView(heroRef, { amount: .2 });
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const artY = useTransform(scrollYProgress, [0, 1], ['0%', '10%']);
  const artScale = useTransform(scrollYProgress, [0, 1], [1, 1.22]);

  return <section ref={heroRef} className="hero" aria-labelledby="hero-title">
    <motion.div className="hero-art" aria-hidden="true" style={reduced ? undefined : { y: artY, scale: artScale }}>
      <SmoothImage src={hero1920} srcSet={heroSources} sizes="max(112vw, 177.78dvh)" alt="" width={3840} height={2160} priority />
    </motion.div>
    {visible && !reduced && <><ShootingStar side="right" delay={1.9} /><ShootingStar side="left" delay={7.9} /></>}
    <div className="hero-copy">
      <h1 id="hero-title">
        <motion.span className="hero-title-line" initial={reduced ? false : { opacity: .72, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'tween', duration: .6, ease: SITE_EASE }}>Летопись нашего</motion.span>{' '}
        <motion.em initial={reduced ? false : { opacity: 0, y: 14, filter: 'blur(10px)' }} animate={titleReveal}
          transition={{ type: 'tween', duration: .94, delay: .49, ease: SITE_EASE }}>
          Тейвата
          <motion.span className="hero-underline" aria-hidden="true"
            initial={reduced ? false : { clipPath: 'inset(-6px 100% -6px -6px)', filter: 'blur(5px)' }}
            animate={{ clipPath: 'inset(-6px -6px -6px -6px)', filter: 'blur(0px)' }}
            transition={{ type: 'tween', duration: .95, delay: .84, ease: 'easeInOut' }} />
        </motion.em>
      </h1>
      <motion.div className="hero-actions" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'tween', duration: .58, delay: .64, ease: SITE_EASE }}>
        <span className="hero-action">
          <MotionLink to="/media" className="button button-light" data-motion-control=""
            initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
            variants={heroButtonVariants} transition={CARD_SPRING}
            onPointerEnter={() => prefetchRoute('/media')} onFocus={() => prefetchRoute('/media')}>Галерея</MotionLink>
        </span>
        <span className="hero-action">
          <MotionLink to="/users" className="button button-light" data-motion-control=""
            initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
            variants={heroButtonVariants} transition={CARD_SPRING}
            onPointerEnter={() => prefetchRoute('/users')} onFocus={() => prefetchRoute('/users')}>Игроки</MotionLink>
        </span>
        <span className="hero-action">
          <motion.button type="button" className="button button-glass icon-button" aria-label="Поиск" data-motion-control=""
            initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
            variants={heroButtonVariants} transition={CARD_SPRING}
            onHoverStart={() => !reduced && setSearchHovered(true)} onHoverEnd={() => setSearchHovered(false)}
            onPointerEnter={prefetchSearch} onFocus={prefetchSearch} onClick={openSearch}>
            <motion.span style={{ display: 'inline-flex' }}
              animate={{ rotate: searchHovered && !reduced ? -12 : 0, scale: searchHovered && !reduced ? 1.12 : 1 }}
              transition={CONTROL_SPRING} aria-hidden="true">
              <HugeiconsIcon icon={Search01Icon} size={20} />
            </motion.span>
          </motion.button>
        </span>
      </motion.div>
    </div>
    <a className="hero-scroll" href="#hello">
      <span>Внизу ещё есть</span>
      <motion.span className="hero-scroll-glyph" aria-hidden="true"
        animate={visible && !reduced ? { y: [0, 7, 0, 4, 0], opacity: [.7, 1, .7, 1, .7] } : { y: 0, opacity: 1 }}
        transition={visible && !reduced ? { type: 'tween', duration: .9, delay: 2.1, repeat: Infinity, repeatDelay: 3.8, ease: 'easeInOut' } : { duration: 0 }}>
        <HugeiconsIcon icon={ArrowDownDoubleIcon} size={24} />
      </motion.span>
    </a>
  </section>;
}

function HomeSectionLink({ to, children }: { to: string; children: string }) {
  const reduced = useReducedMotion();
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced, 3);
  return <MotionLink className="text-link home-section-link" to={to} {...hoverProps}>
    {children}
    <motion.span style={{ display: 'inline-flex' }} animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
      <HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden="true" />
    </motion.span>
  </MotionLink>;
}

const games = ['Genshin Impact', 'Honkai: Star Rail', 'Zenless Zone Zero', 'Petit Planet'] as const;
const homeGameOrder = ['genshin', 'hsr', 'zzz', 'hi3', 'petitplanet'] as const;

export function selectHomeNews(posts: NewsItem[]): NewsItem[] {
  const sorted = [...posts].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const selected = sorted.filter(post => post.source !== 'hoyolab').slice(0, 3);
  for (const game of homeGameOrder) {
    selected.push(...sorted.filter(post => post.source === 'hoyolab' && post.gameCode === game).slice(0, 2));
  }
  const gameCount = selected.filter(post => post.source === 'hoyolab').length;
  if (gameCount < 10) {
    const selectedIds = new Set(selected.map(post => post.id));
    selected.push(...sorted.filter(post => post.source === 'hoyolab' && !selectedIds.has(post.id)).slice(0, 10 - gameCount));
  }
  return selected;
}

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
    import('../data/liveCalendar').then(module => module.listLiveCalendarGameEvents(game))
      .then(items => { if (active) setEvents(items); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [game, near, retry]);
  const visible = upcomingHomeEvents(events ?? [], game);
  return <section ref={root} className="content-section section home-events" aria-labelledby="events-title" aria-busy={near && !failed && events === null}>
    <motion.div className="section-heading home-reveal" {...revealOnScroll(reduced)}><div><p className="section-kicker">Игровой календарь</p><h2 id="events-title">События</h2></div><HomeSectionLink to={'/calendar?view=list&game=' + encodeURIComponent(game)}>В календарь</HomeSectionLink></motion.div>
    <motion.div className="home-game-picker home-reveal" role="group" aria-label="Выбрать игру" {...revealOnScroll(reduced, .08)}>{games.map(name => <motion.button key={name} type="button" aria-pressed={game === name} onClick={() => setGame(name)} {...tapMotion(reduced)}>{name}</motion.button>)}</motion.div>
    {failed ? <InlineState kind="error" title="Не удалось загрузить события" description="Проверьте подключение и попробуйте ещё раз." onRetry={() => setRetry(value => value + 1)} /> :
      events === null ? <div className="home-event-grid" aria-label="Загружаем события">{games.map(name => <div className="home-event-card" key={name}><Skeleton fill /></div>)}</div> :
      visible.length ? <div className="home-event-grid">{visible.map((event, index) => <motion.div key={event.id} className="home-reveal" {...revealOnScroll(reduced, (index % 3) * .07)}>
        <motion.button type="button" className="home-event-card card-surface" ref={measureCard} onClick={() => setDetail(event)}
          initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
          variants={homeEventVariants} transition={CARD_SPRING}>
          {event.image && <motion.span className="home-event-media" variants={homeEventMediaVariants} transition={MEDIA_SPRING} aria-hidden="true"><SmoothImage src={event.image} alt="" loading="lazy" /></motion.span>}
          <span className="home-event-shade" /><span className="home-event-copy"><small>{calendarKindLabel[event.kind]}　{formatCalendarRange(event.start, event.end)}</small><strong>{event.title}</strong></span>
        </motion.button>
      </motion.div>)}</div> : <InlineState kind="empty" title="Пока нет активных и ближайших событий" />}
    <AnimatePresence>{detail && <Suspense fallback={null}><CalendarEventDialog event={detail} profile={null} onClose={() => setDetail(undefined)} /></Suspense>}</AnimatePresence>
  </section>;
}

export function HomePage({ openSearch }: { openSearch: () => void }) {
  const [media, setMedia] = useState<MediaItem[] | null>(null);
  const [news, setNews] = useState<NewsItem[] | null>(null);
  const location = useLocation();
  useNewsReturn(news !== null, location.key);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [newsFailed, setNewsFailed] = useState(false);
  const [mediaRetry, setMediaRetry] = useState(0);
  const [newsRetry, setNewsRetry] = useState(0);
  const gallerySection = useRef<HTMLElement>(null);
  const newsSection = useRef<HTMLElement>(null);
  const galleryNear = useInView(gallerySection, { once: true, margin: '500px' });
  const newsNear = useInView(newsSection, { once: true, margin: '500px' }) || hasNewsReturn(location.key);
  const reduced = useReducedMotion();
  useEffect(() => {
    document.title = 'Paimon — летопись сообщества';
  }, []);
  useEffect(() => {
    if (!galleryNear) return;
    let active = true;
    setMediaFailed(false); setMedia(null);
    repository.listMediaPage({ sort: 'newest' })
      .then(result => { if (active) setMedia(result.items.slice(0, 6)); })
      .catch(() => { if (active) setMediaFailed(true); });
    return () => { active = false; };
  }, [galleryNear, mediaRetry]);
  useEffect(() => {
    if (!newsNear) return;
    let active = true;
    setNewsFailed(false); setNews(null);
    repository.listNews()
      .then(posts => {
        if (active) setNews(selectHomeNews(posts));
      }).catch(() => { if (active) setNewsFailed(true); });
    return () => { active = false; };
  }, [newsNear, newsRetry]);
  const adminNews = news?.filter(post => post.source !== 'hoyolab') ?? [];
  const gameNews = news?.filter(post => post.source === 'hoyolab') ?? [];
  return <main id="main">
    <HomeHero openSearch={openSearch} />
    <section className="intro section" id="hello">
      <div className="intro-content">
        <motion.img className="intro-avatar" src={avatar} alt="" width="72" height="72" loading="lazy" {...revealOnScroll(reduced, 0, true)} />
        <div><motion.h2 {...revealOnScroll(reduced, .05, true)}>Паймон на связи!</motion.h2>
          <motion.p {...revealOnScroll(reduced, .1, true)}>Для меня сделали самый настоящий сайт!</motion.p>
          <motion.p {...revealOnScroll(reduced, .15, true)}>Тут есть всё-всё! Рисунки, видео, лор и мемы. Даже помолиться можно! А ещё мы записали персонажей и участников. Вы тут все вместе прямо как в одном домике!</motion.p>
          <motion.p {...revealOnScroll(reduced, .2, true)}>В общем это очень удобное место, чтобы следить за событиями и смотреть разные забавные картинки. Вот так вот!</motion.p>
        </div>
      </div>
      <motion.div className="sparkles" aria-hidden="true" initial={reduced ? false : 'idle'} whileInView={reduced ? undefined : 'shine'} viewport={contentViewport}>
        {[0, 1, 2].map(index => <motion.span key={index} variants={{
          idle: { opacity: .35 },
          shine: { opacity: [.35, 1, .8], scale: [1, 1.45, 1], y: [0, -4, 0], transition: { type: 'tween', duration: .55, delay: index * .09, ease: 'easeOut' } },
        }}>✧</motion.span>)}
      </motion.div>
    </section>
    <section ref={newsSection} className="content-section section" aria-labelledby="news-title" aria-busy={newsNear && !newsFailed && news === null}>
      <motion.div className="section-heading home-reveal" {...revealOnScroll(reduced)}><h2 id="news-title">Новости</h2><HomeSectionLink to="/news">Все новости</HomeSectionLink></motion.div>
      {newsFailed ? <InlineState kind="error" title="Не удалось загрузить новости" description="Проверьте подключение и попробуйте ещё раз." onRetry={() => setNewsRetry(value => value + 1)} /> : news === null ? <div className="home-news-grid home-admin-news-grid">
        <span className="sr-only">Загружаем новости</span><NewsCardSkeleton /><NewsCardSkeleton /><NewsCardSkeleton />
      </div> : <>
        {adminNews.length > 0 && <div className="home-news-grid home-admin-news-grid">{adminNews.map((post, index) => <motion.div key={post.id} className="home-reveal" {...revealOnScroll(reduced, (index % 3) * .07)}><NewsCard post={post} index={index} heading="h3" /></motion.div>)}</div>}
        {gameNews.length > 0 && <div className="home-news-grid home-game-news-grid">{gameNews.map((post, index) => <motion.div key={post.id} className="home-reveal" {...revealOnScroll(reduced, (index % 5) * .06)}><NewsCard post={post} index={index + 10} heading="h3" /></motion.div>)}</div>}
        {!news.length && <InlineState kind="empty" title="Пока нет новостей" />}
      </>}
    </section>
    <HomeEvents />
    <section ref={gallerySection} className="content-section section home-gallery" aria-labelledby="gallery-title" aria-busy={galleryNear && !mediaFailed && media === null}>
      <motion.div className="section-heading home-reveal" {...revealOnScroll(reduced)}><div><p className="section-kicker">Коллекция сообщества</p><h2 id="gallery-title">Недавно в галерее</h2></div><HomeSectionLink to="/media">Вся галерея</HomeSectionLink></motion.div>
      {mediaFailed ? <InlineState kind="error" title="Не удалось загрузить материалы галереи" description="Проверьте подключение и попробуйте ещё раз." onRetry={() => setMediaRetry(value => value + 1)} /> : media === null ? <MediaGridSkeleton count={6} /> : media.length ? <motion.div className="home-reveal" {...revealOnScroll(reduced)}><Suspense fallback={<MediaGridSkeleton count={6} />}><MediaGrid items={media} eagerCount={6} /></Suspense></motion.div> : <InlineState kind="empty" title="Пока в галерее нет работ" />}
    </section>
  </main>;
}
