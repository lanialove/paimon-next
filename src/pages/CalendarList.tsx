import { useEffect, useState, type CSSProperties } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  AlertCircleIcon,
  ArrowRight01Icon,
  BirthdayCakeIcon,
  LiveStreamingIcon,
  SparklesIcon,
  Sword02Icon,
  Target02Icon,
  UserGroupIcon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import type { CalendarBannerItem, CalendarEvent, CalendarVersion } from '../data/types';
import { CALENDAR_REFRESH_MS } from '../data/liveCalendar';
import { CalendarDetailDialog } from './CalendarDetailDialog';
import { measureCard } from '../components/measureCard';
import { SmoothImage } from '../components/SmoothImage';
import { GameMark } from './CalendarGameMark';
import { formatCalendarDate, formatCalendarRange } from './calendarLayout';
import { calendarBannerTitle, calendarListSections, calendarTiming, calendarVersionProgress, groupCalendarBanners, calendarActivityGroup, type CalendarSection } from './calendarListLayout';
import './calendar-list.css';

const sectionIcons = {
  character: UserGroupIcon,
  weapon: Sword02Icon,
  other: SparklesIcon,
  event: SparklesIcon,
  challenge: Target02Icon,
  stream: LiveStreamingIcon,
  birthday: BirthdayCakeIcon,
};

export function CalendarVersionTile({ game, date, bannerVersion, events, onShowBanners }: {
  game: string; date: string; bannerVersion?: string; events: CalendarEvent[]; onShowBanners: () => void;
}) {
  const key = `${date}:${bannerVersion ?? ''}`;
  const [state, setState] = useState<{ key: string; data: CalendarVersion | null }>();
  const [brokenCovers, setBrokenCovers] = useState<string[]>([]);
  const [openVersion, setOpenVersion] = useState<string>();
  useEffect(() => {
    let active = true;
    const refresh = () => {
      repository.getCalendarVersion(game, date, bannerVersion).then(data => {
        if (active) setState(current => data || current?.key !== key ? { key, data } : current);
      }).catch(() => undefined);
    };
    refresh();
    const timer = window.setInterval(refresh, CALENDAR_REFRESH_MS);
    return () => { active = false; window.clearInterval(timer); };
  }, [game, date, bannerVersion, key]);

  const version = state?.key === key && state.data ? state.data : bannerVersion ? { version: bannerVersion } : null;
  if (!version) return null;
  const cover = [version.image, version.imageFallback].find((src): src is string => !!src && !brokenCovers.includes(src));
  const remaining = calendarVersionProgress(version, date);
  const percent = remaining === undefined ? undefined : Math.ceil(remaining * 100);
  const banners = events.filter(event => event.game === game && event.kind === 'banner' && event.end >= date && (!event.banner?.version || event.banner.version === version.version));
  const hasOverview = !!version.summary || !!version.sourceUrl || banners.length > 0 || (!!version.start && !!version.end);
  return <section className="calendar-versions" aria-label="Текущая версия">
    <div ref={measureCard} className="calendar-version card-surface" data-has-art={!!cover || undefined}>
      {cover ? <span className="calendar-version-art" aria-hidden="true">
        <SmoothImage key={cover} src={cover} alt="" priority referrerPolicy="no-referrer" skeletonShape="inherit"
          onError={() => setBrokenCovers(previous => [...previous, cover])} />
      </span> : null}
      <span className="calendar-version-content">
        <span className="calendar-version-header">
          <span className="calendar-version-main">
            {version.title ? <span className="calendar-version-number"><span className="sr-only">Версия </span>{version.version}</span> : null}
            <strong className="calendar-version-title">{version.title ?? `Версия ${version.version}`}</strong>
          </span>
          {hasOverview ? <button type="button" className="button button-light calendar-version-more" aria-haspopup="dialog" onClick={() => setOpenVersion(version.version)}><span>Подробнее</span><HugeiconsIcon icon={ArrowRight01Icon} size={17} aria-hidden="true" /></button> : null}
        </span>
        {remaining !== undefined && version.end ? <span className="calendar-version-progress">
          <span className="calendar-version-track" role="progressbar"
            aria-label={`Осталось времени версии ${version.version}`}
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
            aria-valuetext={`До ${formatCalendarDate(version.end, true)}, осталось ${percent}%`}
            style={{ '--remaining': `${remaining * 100}%` } as CSSProperties} />
        </span> : null}
      </span>
    </div>
    {openVersion === version.version && hasOverview ? <CalendarDetailDialog
      title={version.title ?? `Версия ${version.version}`}
      date={version.start && version.end ? formatCalendarRange(version.start, version.end) : undefined}
      images={[cover, version.imageFallback]} onClose={() => setOpenVersion(undefined)}>
      {version.summary && <p className="calendar-detail-description">{version.summary}</p>}
      {(banners.length > 0 || version.sourceUrl) && <div className="calendar-detail-actions">
        {banners.length > 0 && <button type="button" className="button button-light calendar-detail-cta" onClick={() => {
          setOpenVersion(undefined);
          onShowBanners();
        }}>К баннерам <HugeiconsIcon icon={ArrowRight01Icon} size={17} aria-hidden="true" /></button>}
        {version.sourceUrl && <a className="calendar-detail-link calendar-detail-link--source" href={version.sourceUrl} target="_blank" rel="noreferrer" aria-label="Открыть подробности обновления на HoYoLAB">Hoyolab</a>}
      </div>}
    </CalendarDetailDialog> : null}
  </section>;
}

function bannerGroupName(game?: string) {
  return game === 'Genshin Impact' ? 'Молитвы'
    : game === 'Honkai: Star Rail' ? 'Прыжки'
    : game === 'Zenless Zone Zero' ? 'Поиск сигнала' : 'Баннеры';
}

export function CalendarGamePicker({ games, selectedGame, onSelect }: {
  games: string[];
  selectedGame: string;
  onSelect: (game: string) => void;
}) {
  if (!games.length) return null;
  return (
    <div className="calendar-game-picker" role="group" aria-label="Выбор игры">
      {games.map(game => (
        <button
          key={game}
          type="button"
          className={'calendar-game-choice' + (selectedGame === game ? ' is-selected' : '')}
          aria-pressed={selectedGame === game}
          onClick={() => onSelect(game)}
        >
          <GameMark name={game} />
          <span>{game}</span>
        </button>
      ))}
    </div>
  );
}

export function CalendarListSections({ sections, openedId, onOpen, portrait }: {
  sections: ReturnType<typeof calendarListSections>;
  openedId?: string;
  onOpen: (event: CalendarEvent, source: HTMLButtonElement) => void;
  portrait: (event: CalendarEvent) => string | undefined;
}) {
  const banners = sections.filter(section => ['character', 'weapon', 'other'].includes(section.id))
    .flatMap(section => section.items.map(item => ({ ...item, section: section.id })));
  const groups = groupCalendarBanners(banners);
  const wishHeading = bannerGroupName(banners[0]?.event.game);
  const activities = sections.filter(section => !['character', 'weapon', 'other'].includes(section.id))
    .flatMap(section => section.items.map(item => ({ ...item, section: section.id })));
  const events = activities.filter(item => calendarActivityGroup(item.event, item.section) === 'event');
  const cardGame = activities.filter(item => calendarActivityGroup(item.event, item.section) === 'card-game');
  const challenges = activities.filter(item => calendarActivityGroup(item.event, item.section) === 'challenge');
  const streams = activities.filter(item => item.section === 'stream');
  const birthdays = activities.filter(item => item.section === 'birthday');
  const render = (item: typeof banners[number]) => (
    <li key={item.event.id}>
      <CalendarCard event={item.event} section={item.section} timing={item.timing}
        open={openedId === item.event.id} onOpen={onOpen} />
    </li>
  );
  return <>
    {banners.length ? <section className="calendar-card-section" data-section="banners" id="calendar-banners" tabIndex={-1}><h2>{wishHeading}</h2>
      {groups.map(group => {
        const heroes = group.filter(item => item.section === 'character');
        const others = group.filter(item => item.section === 'other');
        const weapons = group.filter(item => item.section === 'weapon');
        const heroCards = heroes.flatMap<{ event: CalendarEvent; hero?: CalendarBannerItem }>(({ event }) => {
          const featured = event.banner?.featured.filter(item => item.kind === 'character') ?? [];
          return featured.length > 1 ? featured.map(hero => ({ event, hero })) : [{ event, hero: undefined }];
        });
        const genshin = group[0].event.game === 'Genshin Impact';
        const featuredWeapons = genshin ? weapons.flatMap(({ event }) =>
          (event.banner?.featured ?? []).filter(item => item.kind === 'weapon' && item.rarity !== '4').map(item => ({ event, item }))
        ) : [];
        // The feed does not carry associations; the user chose positional pairing for Genshin.
        const showWeaponCards = !genshin || !heroCards.length || featuredWeapons.length > heroCards.length || !featuredWeapons.length;
        return <div className="calendar-wish-group" key={`${group[0].timing.start}:${group[0].timing.end}`}>
          {heroCards.length ? <div className="calendar-wish-heroes">
            {heroCards.map(({ event, hero }, index) => <CharacterBanner key={`${event.id}:${hero?.id ?? ''}`} event={event} hero={hero}
              weapon={featuredWeapons[index]} open={openedId === event.id} weaponOpen={openedId === featuredWeapons[index]?.event.id} onOpen={onOpen} />)}
          </div> : null}
          {showWeaponCards && weapons.length ? <ul className="calendar-wish-others calendar-wish-equipment">{weapons.map(item =>
            <li key={item.event.id}><CalendarCard event={item.event} section={item.section} timing={item.timing}
              open={openedId === item.event.id} onOpen={onOpen} hideTiming /></li>)}</ul> : null}
          {others.length ? <ul className="calendar-wish-others calendar-wish-equipment">{others.map(item =>
            <li key={item.event.id}><CalendarCard event={item.event} section={item.section} timing={item.timing}
              open={openedId === item.event.id} onOpen={onOpen} hideTiming /></li>)}</ul> : null}
          <div className="calendar-wish-timing"><CardTiming timing={group[0].timing} date={group[0].event.start} end={group[0].event.end} endsAt={group[0].event.endsAt} /></div>
        </div>;
      })}
    </section> : null}
    {events.length ? <section className="calendar-card-section" data-section="activities"><h2>Ивенты</h2><ul className="calendar-card-grid calendar-activity-grid">{events.map(render)}</ul></section> : null}
    {challenges.length ? <section className="calendar-card-section" data-section="challenges"><h2>Эндгейм</h2><ul className="calendar-card-grid calendar-challenge-grid">{challenges.map(render)}</ul></section> : null}
    {cardGame.length ? <section className="calendar-card-section" data-section="card-game"><h2>Священный призыв семерых</h2><ul className="calendar-card-grid calendar-tcg-grid">{cardGame.map(render)}</ul></section> : null}
    {streams.length > 0 && <section className="calendar-card-section"><h2>Стримы</h2><ul className="calendar-card-grid calendar-activity-grid">{streams.map(render)}</ul></section>}
    {birthdays.length > 0 && <section className="calendar-card-section"><h2>Ближайшие дни рождения</h2>
      <ul className="calendar-birthdays">{birthdays.map(({ event }) => {
        const avatar = portrait(event);
        return <li key={event.id}><div className="calendar-birthday-row card-surface" ref={measureCard}>
          {avatar ? <SmoothImage framed frameClassName="calendar-birthday-avatar" skeletonShape="circle" src={avatar} alt="" /> : <HugeiconsIcon icon={BirthdayCakeIcon} size={32} />}
          <strong>{event.title}</strong><time dateTime={event.start}>{formatCalendarDate(event.start)}</time>
        </div></li>;
      })}</ul>
    </section>}
  </>;
}

function CharacterBanner({ event, hero, weapon, open, weaponOpen, onOpen }: {
  event: CalendarEvent; hero?: CalendarBannerItem; weapon?: { event: CalendarEvent; item: CalendarBannerItem }; open: boolean; weaponOpen: boolean; onOpen: (event: CalendarEvent, source: HTMLButtonElement) => void;
}) {
  const [brokenCover, setBrokenCover] = useState<string>();
  const heroes = event.banner?.featured.filter(item => item.kind === 'character') ?? [];
  const art = hero ? undefined : event.banner?.artwork;
  const showArt = art && art !== brokenCover;
  return <div ref={measureCard} className="calendar-wish-hero card-surface" data-game={event.game} data-weapon={!!weapon || undefined}>
    <button type="button" className="calendar-wish-character" data-banner-art={!!showArt || undefined}
      aria-haspopup="dialog" aria-expanded={open} onClick={e => onOpen(event, e.currentTarget)}>
      {showArt ? <SmoothImage src={art} alt="" className="calendar-wish-official" priority referrerPolicy="no-referrer" skeletonShape="inherit" onError={() => setBrokenCover(art)} />
        : <WishArtwork items={hero ? [hero] : heroes} />}
      <span className="calendar-wish-character-name">{hero?.name ?? calendarBannerTitle(event)}</span>
    </button>
    {weapon && <button type="button" className="calendar-wish-weapon" aria-label={`${weapon.item.name}, открыть молитву оружия`}
      aria-haspopup="dialog" aria-expanded={weaponOpen} onClick={e => onOpen(weapon.event, e.currentTarget)}>
      {weapon.item.image && <SmoothImage framed frameClassName="calendar-wish-weapon-image" skeletonShape="circle" src={weapon.item.image} alt="" referrerPolicy="no-referrer" />}
      <span>{weapon.item.name}</span>
    </button>}
  </div>;
}

function WishArtwork({ items }: { items: CalendarBannerItem[] }) {
  const cast = items.filter(item => item.illustration);
  if (!cast.length) return null;
  return <span className="calendar-wish-artwork" aria-hidden="true" data-ensemble={cast.length > 1 || undefined}>
    {cast.map(item => <WishCharacterArt key={item.id} item={item} />)}
  </span>;
}

function WishCharacterArt({ item }: { item: CalendarBannerItem }) {
  const [failed, setFailed] = useState<string>();
  const src = item.illustration;
  if (!src || src === failed) return null;
  return <SmoothImage key={src} className="calendar-wish-render" data-illustration
    src={src} alt="" priority referrerPolicy="no-referrer" skeletonShape="inherit" onError={() => setFailed(src)} />;
}

function CalendarCard({ event, section, timing, open, onOpen, hideTiming = false }: {
  event: CalendarEvent; section: CalendarSection; timing: ReturnType<typeof calendarTiming>;
  open: boolean; onOpen: (event: CalendarEvent, source: HTMLButtonElement) => void; hideTiming?: boolean;
}) {
  const [brokenCover, setBrokenCover] = useState<string>();
  const banner = event.banner;
  const title = calendarBannerTitle(event);
  if (banner && (section === 'other' || section === 'weapon')) {
    const heroes = banner.items.filter(item => item.kind === 'character');
    const illustrated = new Map(banner.featured.map(item => [item.id, item]));
    const cast = section === 'weapon'
      ? banner.items.filter(item => item.rarity !== '4' && item.rarity !== 'A')
      : (heroes.length ? heroes : banner.featured);
    return <button type="button" className="calendar-lineup card-surface" data-lineup={section} ref={measureCard}
      aria-haspopup="dialog" aria-expanded={open} onClick={e => onOpen(event, e.currentTarget)}>
      <strong>{title}</strong>
      <span className="calendar-lineup-cast">{cast.map(item => <span className="calendar-lineup-member" key={item.kind + item.id}>
        <LineupArtwork item={illustrated.get(item.id) ?? item} />
        <span>{item.name}</span>
      </span>)}</span>
    </button>;
  }
  const cover = event.image;
  const showCover = !!cover && cover !== brokenCover;
  return <div ref={measureCard} className="calendar-card card-surface" data-section={section} data-layout={showCover ? 'showcase' : 'compact'}>
    <button className="calendar-card-main" type="button" aria-haspopup="dialog" aria-expanded={open} onClick={e => onOpen(event, e.currentTarget)}>
      <span className="calendar-card-art" aria-hidden="true">
        {showCover ? <SmoothImage className="calendar-card-cover" src={cover} alt="" loading="lazy" referrerPolicy="no-referrer" skeletonShape="inherit" onError={() => setBrokenCover(cover)} />
          : <HugeiconsIcon className="calendar-card-placeholder" icon={sectionIcons[section]} size={24} />}
      </span>
      <span className="calendar-card-copy"><span className="calendar-card-bottom"><strong>{title}</strong>
        {hideTiming ? null : <CardTiming timing={timing} date={event.start} end={event.end} endsAt={event.endsAt} />}
      </span></span>
    </button>
  </div>;
}

function LineupArtwork({ item }: { item: CalendarBannerItem }) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = [item.illustration, item.image].find((value): value is string => !!value && !failed.includes(value));
  if (!src) return null;
  return <SmoothImage key={src} framed frameClassName="calendar-lineup-avatar" skeletonShape="rect" src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(previous => [...previous, src])} />;
}

function CardTiming({ timing, date, end, endsAt }: {
  timing: ReturnType<typeof calendarTiming>;
  date: string;
  end: string;
  endsAt?: number;
}) {
  if (timing.state === 'upcoming') {
    return <span className="calendar-card-date">Старт <time dateTime={date}>{formatCalendarDate(date)}</time></span>;
  }
  if (timing.state === 'ended') return <span className="calendar-card-date">Завершилось</span>;
  const percent = Math.ceil(timing.remaining * 100);
  return (
    <span className="calendar-card-progress" data-urgent={timing.urgent || undefined}>
      <span className="sr-only">Окончание: {endsAt !== undefined ? new Intl.DateTimeFormat('ru', { dateStyle: 'long', timeStyle: 'short' }).format(endsAt) : formatCalendarDate(end, true)}</span>
      <span className="sr-only">Осталось {percent}% времени{timing.urgent ? ', меньше трёх дней' : ''}</span>
      <span className="calendar-card-track" aria-hidden="true" style={{ '--remaining': `${timing.remaining * 100}%` } as CSSProperties} />
      {timing.urgent ? <HugeiconsIcon icon={AlertCircleIcon} size={13} aria-hidden="true" /> : null}
    </span>
  );
}
