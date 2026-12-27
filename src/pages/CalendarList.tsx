import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
import {
  CARD_SPRING,
  CARD_VIEWPORT,
  CONTROL_SPRING,
  MEDIA_SPRING,
  cardHoverVariants,
  cardReveal,
  detailPortraitReveal,
  mediaZoomVariants,
  sectionReveal,
  tapMotion,
  useHoverNudge,
} from '../components/siteMotion';
import { repository } from '../data/repository';
import type { CalendarBannerItem, CalendarEvent, CalendarVersion } from '../data/types';
import { scheduleCalendarRefresh } from './calendarRefresh';
import { CalendarBannerImage } from './CalendarBannerImage';
import { CalendarDetailDialog } from './CalendarDetailDialog';
import { measureCard } from '../components/measureCard';
import { PublicAvatar } from '../components/PublicAvatar';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { formatCalendarDate, formatCalendarRange } from './calendarLayout';
import { bannerGroupName, calendarBannerTitle, calendarListSections, calendarTiming, calendarVersionProgress, groupCalendarBanners, calendarActivityGroup, type CalendarSection } from './calendarListLayout';
import './calendar-list.css';

const MotionLink = motion.create(Link);
const calendarCardVariants = cardHoverVariants(-3);
const birthdayCardVariants = cardHoverVariants(-2);
const coverZoomVariants = mediaZoomVariants(1.04);

const endDateTime = new Intl.DateTimeFormat('ru', { dateStyle: 'long', timeStyle: 'short' });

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
  const reduced = useReducedMotion();
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced, 3);
  const key = `${date}:${bannerVersion ?? ''}`;
  const [state, setState] = useState<{ key: string; data: CalendarVersion | null }>();
  const [brokenCovers, setBrokenCovers] = useState<string[]>([]);
  const [openVersion, setOpenVersion] = useState<string>();
  useEffect(() => {
    let active = true;
    const refresh = () => {
      repository.getCalendarVersion(game, date, bannerVersion).then(data => {
        if (active) setState(current => data || current?.key !== key ? { key, data } : current);
      }).catch(() => {
        if (active) setState(current => current?.key !== key ? { key, data: null } : current);
      });
    };
    const stop = scheduleCalendarRefresh(refresh);
    return () => { active = false; stop(); };
  }, [game, date, bannerVersion, key]);

  const version = state?.key === key && state.data ? state.data : bannerVersion ? { version: bannerVersion } : null;
  if (!version) return null;
  // Until the answer arrives the tile already takes the room its cover will need.
  const loading = state?.key !== key;
  const cover = [version.image, version.imageFallback].find((src): src is string => !!src && !brokenCovers.includes(src));
  const remaining = calendarVersionProgress(version, date);
  const percent = remaining === undefined ? undefined : Math.ceil(remaining * 100);
  const banners = events.filter(event => event.game === game && event.kind === 'banner' && event.end >= date && (!event.banner?.version || event.banner.version === version.version));
  const hasOverview = !!version.summary || !!version.sourceUrl || banners.length > 0 || (!!version.start && !!version.end);
  return <motion.section className="calendar-versions" aria-label="Текущая версия" {...detailPortraitReveal(reduced)}>
    <div ref={measureCard} className="calendar-version card-surface" data-has-art={!!cover || loading || undefined}>
      {cover ? <span className="calendar-version-art" aria-hidden="true">
        <SmoothImage key={cover} src={cover} alt="" priority referrerPolicy="no-referrer" skeletonShape="inherit"
          onError={() => setBrokenCovers(previous => [...previous, cover])} />
      </span> : loading ? <span className="calendar-version-art" aria-hidden="true"><Skeleton fill shape="inherit" /></span> : null}
      <span className="calendar-version-content">
        <span className="calendar-version-header">
          <span className="calendar-version-main">
            {version.title ? <span className="calendar-version-number"><span className="sr-only">Версия </span>{version.version}</span>
              : loading ? <span className="calendar-version-number calendar-version-hold" aria-hidden="true">{version.version}</span> : null}
            <strong className="calendar-version-title">{version.title ?? `Версия ${version.version}`}</strong>
          </span>
          {hasOverview ? <motion.button type="button" className="button button-light calendar-version-more" aria-haspopup="dialog" data-motion-control="" onClick={() => setOpenVersion(version.version)} {...hoverProps} {...tapMotion(reduced)}><span>Подробнее</span><motion.span style={{ display: 'inline-flex' }} animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true"><HugeiconsIcon icon={ArrowRight01Icon} size={17} aria-hidden="true" /></motion.span></motion.button> : null}
        </span>
        {remaining !== undefined && version.end ? <span className="calendar-version-progress">
          <span className="calendar-version-track" role="progressbar"
            aria-label={`Осталось времени версии ${version.version}`}
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
            aria-valuetext={`До ${formatCalendarDate(version.end, true)}, осталось ${percent}%`}
            style={{ '--remaining': `${remaining * 100}%` } as CSSProperties} />
        </span> : loading ? <span className="calendar-version-progress calendar-version-hold" aria-hidden="true"><span className="calendar-version-track" /></span> : null}
      </span>
    </div>
    <AnimatePresence>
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
    </AnimatePresence>
  </motion.section>;
}

type OpenCalendarEvent = (event: CalendarEvent, source: HTMLButtonElement, itemId?: string) => void;
type BannerGroupItem = ReturnType<typeof calendarListSections>[number]['items'][number] & { section: CalendarSection };
type BannerEquipment = { event: CalendarEvent; item: CalendarBannerItem };

function weaponPreview(event: CalendarEvent) {
  return (event.banner?.items ?? []).filter(item => item.rarity !== '4' && item.rarity !== 'A');
}

function CalendarBannerGroup({ group, showTiming, openedId, openedItemId, onOpen }: {
  group: BannerGroupItem[]; showTiming: boolean; openedId?: string; openedItemId?: string; onOpen: OpenCalendarEvent;
}) {
  const [first] = group;
  const game = first.event.game;
  const genshin = game === 'Genshin Impact';
  const hasSignatureEquipment = game === 'Honkai: Star Rail' || game === 'Zenless Zone Zero';
  const equipmentKind = game === 'Honkai: Star Rail' ? 'light_cone' : 'w_engine';
  const weapons = group.filter(entry => entry.section === 'weapon');
  const equipment = weapons.flatMap(({ event }) => (genshin ? (event.banner?.featured ?? []).filter(item => item.rarity !== '4') : weaponPreview(event))
    .filter(item => item.kind === (genshin ? 'weapon' : equipmentKind))
    .map(item => ({ event, item })));
  const assigned = new Set<CalendarBannerItem>();
  const characters = group.filter(entry => entry.section === 'character').flatMap<{ event: CalendarEvent; hero?: CalendarBannerItem; single: boolean }>(({ event }) => {
    const cast = event.banner?.featured.filter(item => item.kind === 'character') ?? [];
    return cast.length ? cast.map(hero => ({ event, hero, single: cast.length === 1 })) : [{ event, hero: undefined, single: true }];
  });
  const singleHero = characters.length === 1;
  const cards = characters.map(({ event, hero, single }, index) => {
    // Genshin follows the existing positional pairing. Other games require a signature ID.
    const weapon = genshin ? equipment[index] : hasSignatureEquipment && hero?.signatureId ? equipment.find(candidate =>
      candidate.item.id === hero.signatureId && !assigned.has(candidate.item)
      && (!event.banner?.version || !candidate.event.banner?.version || event.banner.version === candidate.event.banner.version)) : undefined;
    if (weapon) assigned.add(weapon.item);
    return <CharacterBanner key={`${event.id}:${hero?.id ?? ''}`} event={event} hero={hero} single={single} singleHero={singleHero} weapon={weapon}
      index={index}
      open={openedId === event.id && (!openedItemId || openedItemId === hero?.id)}
      weaponOpen={openedId === weapon?.event.id && !!weapon && (!openedItemId || openedItemId === weapon.item.id)} onOpen={onOpen} />;
  });
  const previews = weapons.flatMap(entry => {
    const roster = weaponPreview(entry.event);
    const remaining = hasSignatureEquipment ? roster.filter(item => !assigned.has(item)) : roster;
    if (hasSignatureEquipment && roster.length && !remaining.length) return [];
    if (genshin && cards.length && equipment.length && equipment.length <= cards.length) return [];
    return [{ ...entry, preview: remaining }];
  });
  const lineups = [...previews, ...group.filter(entry => entry.section === 'other').map(entry => ({ ...entry, preview: undefined }))];
  return <div className="calendar-wish-group" data-single-hero={singleHero || undefined}>
    {cards.length > 0 && <div className="calendar-wish-heroes" data-three={cards.length === 3 || undefined}>{cards}</div>}
    {lineups.length > 0 && <ul className="calendar-wish-others calendar-wish-equipment">{lineups.map(({ event, section, timing, preview }, index) =>
      <CalendarCardItem key={event.id} event={event} section={section} timing={timing} preview={preview} index={index}
        open={openedId === event.id && !openedItemId} onOpen={onOpen} hideTiming />)}</ul>}
    {showTiming && <div className="calendar-wish-timing"><CardTiming timing={first.timing} date={first.event.start} end={first.event.end} endsAt={first.event.endsAt} /></div>}
  </div>;
}

function CalendarCardItem({ event, section, timing, open, onOpen, preview, hideTiming = false, index = 0 }: {
  event: CalendarEvent; section: CalendarSection; timing: ReturnType<typeof calendarTiming>;
  open: boolean; onOpen: OpenCalendarEvent; preview?: CalendarBannerItem[]; hideTiming?: boolean; index?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.li {...cardReveal(reduced, index, 2)}>
      <CalendarCard event={event} section={section} timing={timing} preview={preview} open={open} onOpen={onOpen} hideTiming={hideTiming} />
    </motion.li>
  );
}

export function CalendarListSections({ sections, openedId, openedItemId, onOpen, portrait }: {
  sections: ReturnType<typeof calendarListSections>;
  openedId?: string;
  openedItemId?: string;
  onOpen: OpenCalendarEvent;
  portrait: (event: CalendarEvent) => string | undefined;
}) {
  const reduced = useReducedMotion();
  const banners = sections.filter(section => ['character', 'weapon', 'other'].includes(section.id))
    .flatMap(section => section.items.map(item => ({ ...item, section: section.id })));
  const game = banners[0]?.event.game;
  const zenless = game === 'Zenless Zone Zero';
  const phases = groupCalendarBanners(banners, zenless ? 'start' : 'window');
  const wishHeading = bannerGroupName(game);
  const activities = sections.filter(section => !['character', 'weapon', 'other'].includes(section.id))
    .flatMap(section => section.items.map(item => ({ ...item, section: section.id })));
  const events = activities.filter(item => calendarActivityGroup(item.event, item.section) === 'event');
  const cardGame = activities.filter(item => calendarActivityGroup(item.event, item.section) === 'card-game');
  const challenges = activities.filter(item => calendarActivityGroup(item.event, item.section) === 'challenge');
  const streams = activities.filter(item => item.section === 'stream');
  const birthdays = activities.filter(item => item.section === 'birthday');
  const render = (item: typeof banners[number], index: number) => (
    <CalendarCardItem key={item.event.id} event={item.event} section={item.section} timing={item.timing} index={index}
      open={openedId === item.event.id} onOpen={onOpen} />
  );
  return <>
    {banners.length ? <motion.section className="calendar-card-section" data-section="banners" id="calendar-banners" tabIndex={-1} {...sectionReveal(reduced, 0, { viewport: CARD_VIEWPORT })}><h2>{wishHeading}</h2>
      {phases.map(phase => {
        const [first] = phase;
        const windows = zenless ? groupCalendarBanners(phase) : [phase];
        const sharedStart = windows.length > 1 && first.timing.state === 'upcoming';
        return <div className="calendar-wish-phase" key={zenless ? first.timing.start : `${first.timing.start}:${first.timing.end}`}>
          <div className="calendar-wish-windows">{windows.map(group => <CalendarBannerGroup key={group[0].timing.end} group={group}
            showTiming={!sharedStart} openedId={openedId} openedItemId={openedItemId} onOpen={onOpen} />)}</div>
          {sharedStart && <div className="calendar-wish-timing"><CardTiming timing={first.timing} date={first.event.start} end={first.event.end} endsAt={first.event.endsAt} /></div>}
        </div>;
      })}
    </motion.section> : null}
    {events.length ? <motion.section className="calendar-card-section" data-section="activities" {...sectionReveal(reduced, 0, { viewport: CARD_VIEWPORT })}><h2>Ивенты</h2><ul className="calendar-card-grid calendar-activity-grid">{events.map(render)}</ul></motion.section> : null}
    {challenges.length ? <motion.section className="calendar-card-section" data-section="challenges" {...sectionReveal(reduced, 0, { viewport: CARD_VIEWPORT })}><h2>Эндгейм</h2><ul className="calendar-card-grid calendar-challenge-grid">{challenges.map(render)}</ul></motion.section> : null}
    {cardGame.length ? <motion.section className="calendar-card-section" data-section="card-game" {...sectionReveal(reduced, 0, { viewport: CARD_VIEWPORT })}><h2>Священный призыв семерых</h2><ul className="calendar-card-grid calendar-tcg-grid">{cardGame.map(render)}</ul></motion.section> : null}
    {streams.length > 0 && <motion.section className="calendar-card-section" {...sectionReveal(reduced, 0, { viewport: CARD_VIEWPORT })}><h2>Стримы</h2><ul className="calendar-card-grid calendar-activity-grid">{streams.map(render)}</ul></motion.section>}
    {birthdays.length > 0 && <motion.section className="calendar-card-section" {...sectionReveal(reduced, 0, { viewport: CARD_VIEWPORT })}><h2>Ближайшие дни рождения</h2>
      <ul className="calendar-birthdays">{birthdays.map(({ event }, index) => {
        const avatar = portrait(event);
        const href = event.playerSlug ? '/users/' + event.playerSlug : event.href?.startsWith('/') ? event.href : undefined;
        const content = <>
          <PublicAvatar framed frameClassName="calendar-birthday-avatar" skeletonShape="circle" src={avatar} alt=""
            loading="lazy" fallback={<HugeiconsIcon icon={BirthdayCakeIcon} size={32} />} />
          <strong>{event.title}</strong><time dateTime={event.start}>{formatCalendarDate(event.start)}</time>
        </>;
        return <motion.li key={event.id} {...cardReveal(reduced, index, 3)}>{href
          ? <MotionLink to={href} className="calendar-birthday-row card-surface" ref={measureCard} aria-label={`${event.title}, открыть страницу`}
              initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'} variants={birthdayCardVariants} transition={CARD_SPRING}>{content}</MotionLink>
          : <div className="calendar-birthday-row card-surface" ref={measureCard}>{content}</div>}</motion.li>;
      })}</ul>
    </motion.section>}
  </>;
}

function CharacterBanner({ event, hero, single, singleHero, weapon, index = 0, open, weaponOpen, onOpen }: {
  event: CalendarEvent; hero?: CalendarBannerItem; single: boolean; singleHero: boolean; weapon?: BannerEquipment; index?: number; open: boolean; weaponOpen: boolean; onOpen: OpenCalendarEvent;
}) {
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState<string[]>([]);
  const official = single ? event.banner?.artwork : undefined;
  const splash = [hero?.illustration, hero?.illustrationFallback];
  const genshin = event.game === 'Genshin Impact';
  const sources = genshin ? [official, ...splash] : [...splash, official];
  // Only Genshin starts from the official picture; the others wait for their splash instead of swapping.
  const waiting = !!event.artPending && !genshin && !hero?.illustration;
  const art = waiting ? undefined : sources.find((value): value is string => !!value && !failed.includes(value));
  const backdrop = singleHero && art && art !== official ? { '--calendar-wish-backdrop': `url(${JSON.stringify(art)})` } as CSSProperties : undefined;
  const weaponLabel = weapon?.item.kind === 'light_cone' ? 'открыть прыжок световых конусов'
    : weapon?.item.kind === 'w_engine' ? 'открыть поиск амплификаторов' : 'открыть молитву оружия';
  return <motion.div ref={measureCard} className="calendar-wish-hero card-surface" data-game={event.game} data-weapon={!!weapon || undefined}
    {...cardReveal(reduced, index, 2)}>
    <motion.button type="button" className="calendar-wish-character"
      style={backdrop} aria-haspopup="dialog" aria-expanded={open}
      initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
      onClick={e => onOpen(event, e.currentTarget, single ? undefined : hero?.id)}>
      {art && <motion.span className="calendar-wish-art-wrap" variants={coverZoomVariants} transition={MEDIA_SPRING} aria-hidden="true">
        <SmoothImage key={art} src={art} alt="" className={art === official ? 'calendar-wish-official' : 'calendar-wish-render'}
          loading="eager" priority={genshin} referrerPolicy="no-referrer" onError={() => setFailed(previous => [...previous, art])} />
      </motion.span>}
      {!art && event.artPending && <span className="calendar-wish-art-wrap" aria-hidden="true"><Skeleton fill shape="inherit" /></span>}
      <span className="calendar-wish-character-name">{hero?.name ?? calendarBannerTitle(event)}</span>
    </motion.button>
    {weapon && <motion.button type="button" className="calendar-wish-weapon" aria-label={`${weapon.item.name}, ${weaponLabel}`}
      aria-haspopup="dialog" aria-expanded={weaponOpen} {...tapMotion(reduced)}
      onClick={e => onOpen(weapon.event, e.currentTarget, weapon.item.id)}>
      <CalendarBannerImage framed frameClassName="calendar-wish-weapon-image" skeletonShape="circle"
        sources={[weapon.item.image, weapon.item.imageFallback]} alt="" />
      <span className="calendar-wish-weapon-name">{weapon.item.name}</span>
    </motion.button>}
  </motion.div>;
}

function CalendarCard({ event, section, timing, open, onOpen, preview, hideTiming = false }: {
  event: CalendarEvent; section: CalendarSection; timing: ReturnType<typeof calendarTiming>;
  open: boolean; onOpen: OpenCalendarEvent; preview?: CalendarBannerItem[]; hideTiming?: boolean;
}) {
  const reduced = useReducedMotion();
  const [brokenCover, setBrokenCover] = useState<string>();
  const banner = event.banner;
  const title = calendarBannerTitle(event);
  if (banner && (section === 'other' || section === 'weapon')) {
    const heroes = banner.items.filter(item => item.kind === 'character');
    const illustrated = new Map(banner.featured.map(item => [item.id, item]));
    const cast = section === 'weapon'
      ? (preview ?? weaponPreview(event))
      : (heroes.length ? heroes : banner.featured);
    return <motion.button type="button" className="calendar-lineup card-surface" data-lineup={section} ref={measureCard}
      aria-haspopup="dialog" aria-expanded={open}
      initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
      variants={calendarCardVariants} transition={CARD_SPRING}
      onClick={e => onOpen(event, e.currentTarget)}>
      <strong>{title}</strong>
      <span className="calendar-lineup-cast">{cast.map(item => <span className="calendar-lineup-member" key={item.kind + item.id}>
        <LineupArtwork item={illustrated.get(item.id) ?? item} />
        <span>{item.name}</span>
      </span>)}</span>
    </motion.button>;
  }
  const cover = event.image;
  const showCover = !!cover && cover !== brokenCover;
  // Keeps the tall layout while a picture may still arrive, so the list does not jump.
  const waiting = !cover && !!event.artPending;
  return <motion.div ref={measureCard} className="calendar-card card-surface" data-section={section} data-layout={showCover || waiting ? 'showcase' : 'compact'}
    initial="rest" whileHover={reduced ? undefined : 'hover'} whileTap={reduced ? undefined : 'tap'}
    variants={calendarCardVariants} transition={CARD_SPRING}>
    <button className="calendar-card-main" type="button" aria-haspopup="dialog" aria-expanded={open} onClick={e => onOpen(event, e.currentTarget)}>
      <motion.span className="calendar-card-art" aria-hidden="true" variants={showCover ? coverZoomVariants : undefined} transition={MEDIA_SPRING}>
        {showCover ? <SmoothImage className="calendar-card-cover" src={cover} alt="" loading="lazy" referrerPolicy="no-referrer" skeletonShape="inherit" onError={() => setBrokenCover(cover)} />
          : waiting ? <Skeleton fill shape="inherit" />
          : <HugeiconsIcon className="calendar-card-placeholder" icon={sectionIcons[section]} size={24} />}
      </motion.span>
      <span className="calendar-card-copy"><span className="calendar-card-bottom"><strong>{title}</strong>
        {hideTiming ? null : <CardTiming timing={timing} date={event.start} end={event.end} endsAt={event.endsAt} />}
      </span></span>
    </button>
  </motion.div>;
}

function LineupArtwork({ item }: { item: CalendarBannerItem }) {
  return <CalendarBannerImage framed frameClassName="calendar-lineup-avatar" skeletonShape="rect" alt="" loading="lazy"
    sources={[item.illustration, item.illustrationFallback, item.image, item.imageFallback]} />;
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
      <span className="sr-only">Окончание: {endsAt !== undefined ? endDateTime.format(endsAt) : formatCalendarDate(end, true)}</span>
      <span className="sr-only">Осталось {percent}% времени{timing.urgent ? ', меньше трёх дней' : ''}</span>
      <span className="calendar-card-track" aria-hidden="true" style={{ '--remaining': `${timing.remaining * 100}%` } as CSSProperties} />
      {timing.urgent ? <HugeiconsIcon icon={AlertCircleIcon} size={13} aria-hidden="true" /> : null}
    </span>
  );
}
