import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight02Icon, Calendar03Icon, SparklesIcon } from '@hugeicons/core-free-icons';
import { InlineState } from '../components/InlineState';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { measureCard } from '../components/measureCard';
import { MEDIA_SPRING, tapMotion } from '../components/siteMotion';
import { listLiveCalendarGameEvents, liveCalendarGames } from '../data/liveCalendar';
import type { CalendarBannerItem, CalendarEvent } from '../data/types';
import { CalendarBannerImage } from './CalendarBannerImage';
import { CalendarEventDialog } from './CalendarDetailDialog';
import { CalendarGamePicker } from './CalendarGamePicker';
import { bannerGroupName, calendarBannerTitle } from './calendarListLayout';
import { scheduleCalendarRefresh } from './calendarRefresh';
import { homeCalendar, remainingTime } from './homeCalendar';
import './home-games.css';

type Active = ReturnType<typeof homeCalendar>['banners'][number];
type OpenDetails = (event: CalendarEvent, itemId?: string) => void;
const exactEnd = new Intl.DateTimeFormat('ru', { dateStyle: 'long', timeStyle: 'short' });

function Deadline({ end, now }: { end: number; now: number }) {
  return <time dateTime={new Date(end).toISOString()} title={exactEnd.format(end)}>{remainingTime(end - now)}</time>;
}

function BannerHero({ event, hero, open }: {
  event: CalendarEvent; hero?: CalendarBannerItem; open: OpenDetails;
}) {
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState<string[]>([]);
  const single = (event.banner?.featured.length ?? 0) <= 1;
  const poster = single ? event.banner?.artwork : undefined;
  const art = [hero?.illustration, hero?.illustrationFallback, poster]
    .find(src => src && !failed.includes(src));
  const name = hero?.name ?? calendarBannerTitle(event);
  return <motion.button type="button" className="game-hero" aria-haspopup="dialog"
    initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
    onClick={() => open(event, single ? undefined : hero?.id)}>
    <motion.span className="game-hero-art" ref={measureCard} data-poster={art && art === poster || undefined}
      variants={{ rest: { scale: 1 }, hover: { scale: 1.04 }, tap: { scale: .98 } }} transition={MEDIA_SPRING}>
      {art ? <>
        <span className="game-hero-light" aria-hidden="true" style={{ backgroundImage: 'url(' + JSON.stringify(art) + ')' }} />
        <SmoothImage src={art} key={art} alt="" referrerPolicy="no-referrer" loading="eager"
          onError={() => setFailed(list => [...list, art])} />
      </> : <span className="game-hero-fallback">
        <HugeiconsIcon icon={SparklesIcon} size={28} aria-hidden="true" />
        <CalendarBannerImage sources={[hero?.image, hero?.imageFallback]} alt="" />
      </span>}
    </motion.span>
    <span className="game-hero-name">{name}</span>
  </motion.button>;
}

function CurrentBanners({ banners, now, open }: { banners: Active[]; now: number; open: OpenDetails }) {
  const reduced = useReducedMotion();
  const game = banners[0].event.game;
  const ends = [...new Set(banners.map(item => item.timing.end))];
  const until = game === 'Genshin Impact' ? 'До конца молитв'
    : game === 'Honkai: Star Rail' ? 'До конца прыжков'
    : game === 'Zenless Zone Zero' ? 'До конца поиска сигнала' : 'До конца баннеров';
  return <div className="game-banners" role="group" aria-label={bannerGroupName(game)}>
    {ends.map(end => {
      const current = banners.filter(item => item.timing.end === end);
      const heroes = current.filter(({ event }) => event.banner?.category === 'character')
        .flatMap<{ event: CalendarEvent; hero?: CalendarBannerItem }>(({ event }) => {
          const cast = event.banner?.featured.filter(item => item.kind === 'character');
          return cast?.length ? cast.map(hero => ({ event, hero })) : [{ event }];
        });
      const others = current.filter(({ event }) => event.banner?.category !== 'character');
      return <div className="game-phase" key={end}>
        {heroes.length > 0 && <div className="game-cast" data-count={heroes.length}>
          {heroes.map(({ event, hero }) => <BannerHero key={event.id + '/' + hero?.id} event={event} hero={hero} open={open} />)}
        </div>}
        {others.length > 0 && <div className="game-extras">
          {others.map(({ event }) => {
            const featured = event.banner?.featured ?? [];
            const cast = featured.some(item => item.kind === 'character') ? featured.filter(item => item.kind === 'character') : featured;
            const title = calendarBannerTitle(event);
            const label = title === 'Световые конусы' && cast.length === 1 ? 'Световой конус' : title;
            return <motion.button className="game-extra" key={event.id} type="button" aria-haspopup="dialog"
              onClick={() => open(event)} {...tapMotion(reduced)}>
              <span className="game-extra-icons" aria-hidden="true">
                {cast.slice(0, 3).map(item => <CalendarBannerImage key={item.kind + item.id}
                  sources={[item.image, item.imageFallback]} alt="" framed skeletonShape="circle" />)}
              </span>
              {label}
              {!!cast.length && <span className="sr-only">{cast.map(item => item.name).join(', ')}</span>}
            </motion.button>;
          })}
        </div>}
        <div className="game-deadline">{until} <Deadline end={end} now={now} /></div>
      </div>;
    })}
  </div>;
}

function Activity({ item, now, open }: { item: Active; now: number; open: OpenDetails }) {
  const { event, timing } = item;
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState<string[]>([]);
  const reward = event.rewards?.find(item => item.image)?.image;
  const image = [event.image, reward].find(src => src && !failed.includes(src));
  return <li>
    <motion.button type="button" className="game-activity" aria-haspopup="dialog"
      onClick={() => open(event)} {...tapMotion(reduced)}>
      <span className="game-activity-art card-surface" ref={measureCard}>
        {image ? <SmoothImage key={image} alt="" loading="lazy" src={image} referrerPolicy="no-referrer"
          data-reward={image === reward || undefined} onError={() => setFailed(items => [...items, image])} />
          : <HugeiconsIcon icon={SparklesIcon} size={24} aria-hidden="true" />}
      </span>
      <span className="game-activity-copy">
        <span>{event.title}</span>
        <Deadline end={timing.end} now={now} />
        <span className="game-activity-track" data-urgent={timing.urgent} aria-hidden="true">
          <span style={{ width: timing.remaining * 100 + '%' }} />
        </span>
      </span>
    </motion.button>
  </li>;
}

function GameSchedule({ game }: { game: string }) {
  const [events, setEvents] = useState<CalendarEvent[]>();
  const [now, setNow] = useState(Date.now);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [detail, setDetail] = useState<{ event: CalendarEvent; itemId?: string }>();

  useEffect(() => {
    let active = true;
    const tick = () => { if (!document.hidden) setNow(Date.now()); };
    const timer = window.setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    const stop = scheduleCalendarRefresh(() => {
      listLiveCalendarGameEvents(game).then(items => {
        if (active) { setEvents(items); setFailed(false); tick(); }
      }, () => { if (active) setFailed(true); });
    });
    return () => {
      active = false;
      stop();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [game, attempt]);

  if (failed) return <InlineState kind="error" title="Не удалось загрузить расписание"
    onRetry={() => { setFailed(false); setAttempt(n => n + 1); }} />;
  if (!events) return <div className="home-games-loading" aria-busy="true">
    <span className="sr-only">Загружаем расписание {game}</span>
    <div><Skeleton shape="card" /><Skeleton shape="card" /></div>
    <Skeleton width="min(100%, 24rem)" height={40} shape="pill" />
    <Skeleton width="min(100%, 42rem)" height={80} />
  </div>;
  const { banners, ending, next } = homeCalendar(events, now);
  const open: OpenDetails = (event, itemId) => setDetail({ event, itemId });
  return <>
    {!!banners.length && <CurrentBanners banners={banners} now={now} open={open} />}
    {ending.length || next ? <div className="game-activities">
      <h3>{next ? 'Текущее событие' : ending.length === 1 ? 'Скоро закончится' : 'Скоро закончатся'}</h3>
      <ul>{(next ? [next] : ending).map(item => <Activity key={item.event.id} item={item} now={now} open={open} />)}</ul>
    </div> : !banners.length && <InlineState kind="empty" title="Сейчас нет активных баннеров и событий" />}
    <AnimatePresence>{detail && <CalendarEventDialog {...detail} profile={null} onClose={() => setDetail(undefined)} />}</AnimatePresence>
  </>;
}

export function HomeGames({ previous }: { previous?: string }) {
  const [game, setGame] = useState<string>(() => liveCalendarGames.find(name => name === previous) ?? liveCalendarGames[0]);
  return <div className="game-schedule" data-item={game} data-game={game}>
    <CalendarGamePicker games={liveCalendarGames} selectedGame={game} onSelect={setGame} />
    <GameSchedule key={game} game={game} />
    <Link className="game-calendar-link button" to={'/calendar?view=list&game=' + encodeURIComponent(game)}>
      <HugeiconsIcon icon={Calendar03Icon} size={19} aria-hidden="true" />
      Открыть календарь
      <HugeiconsIcon icon={ArrowRight02Icon} size={18} aria-hidden="true" />
    </Link>
  </div>;
}
