import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { ModalDialog } from '../components/ModalDialog';
import { PublicAvatar } from '../components/PublicAvatar';
import { isExternalHref, safeExternalHref } from '../utils/safe';
import { SmoothImage } from '../components/SmoothImage';
import { measureCard } from '../components/measureCard';
import type { CalendarBannerItem, CalendarBannerItemKind, CalendarEvent } from '../data/types';
import { CalendarBannerImage } from './CalendarBannerImage';
import { formatCalendarDate, formatCalendarRange } from './calendarLayout';
import { calendarBannerTitle } from './calendarListLayout';
import './calendar-detail.css';

const exactDate = new Intl.DateTimeFormat('ru', { dateStyle: 'long', timeStyle: 'short' });
const rosterLabels: Record<CalendarBannerItemKind, string> = {
  character: 'Персонажи', weapon: 'Оружие', light_cone: 'Световые конусы', w_engine: 'Амплификаторы',
};

export function CalendarDetailDialog({ title, date, image, images, avatar, birthday = false, containImage = false, onClose, children }: {
  title: string; date?: string; image?: string; images?: Array<string | undefined>; avatar?: string; birthday?: boolean; containImage?: boolean;
  onClose: () => void; children?: ReactNode;
}) {
  const titleId = useId();
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const imageSources = Array.from(new Set([...(images ?? []), image].filter((source): source is string => !!source)));
  const activeImage = imageSources.find(source => !failedImages.includes(source));
  const showImage = !!activeImage && !birthday;
  return <ModalDialog labelledBy={titleId} size="expanded" className="calendar-detail card-surface"
    surfaceRef={measureCard} onClose={onClose}>
    <button type="button" className="calendar-detail-close" aria-label="Закрыть" onClick={onClose}>
      <HugeiconsIcon icon={Cancel01Icon} size={20} aria-hidden="true" />
    </button>
    <div className={`calendar-detail-layout ${birthday ? 'calendar-detail-birthday' : 'calendar-detail-stacked'}`} data-layout={birthday ? 'birthday' : 'stacked'} data-has-image={showImage || undefined} data-birthday={birthday || undefined}>
      {showImage && <div ref={measureCard} className="calendar-detail-cover card-surface" data-contain={containImage || undefined}>
        <SmoothImage key={activeImage} src={activeImage} alt="" priority referrerPolicy="no-referrer"
          onError={() => activeImage && setFailedImages(previous => previous.includes(activeImage) ? previous : [...previous, activeImage])} />
      </div>}
      <div ref={measureCard} className="calendar-detail-copy card-surface">
        {birthday && <PublicAvatar framed frameClassName="calendar-detail-avatar" src={avatar} alt="" priority skeletonShape="circle"
          fallback={<div className="calendar-detail-avatar calendar-detail-avatar--fallback" aria-hidden="true">{title.slice(0, 1)}</div>} />}
        <h2 id={titleId}>{title}</h2>
        {date && <p className="calendar-detail-date">{date}</p>}
        {children}
      </div>
    </div>
  </ModalDialog>;
}

function rarityGroup(item: CalendarBannerItem): 'high' | 'mid' | 'unknown' {
  if (item.rarity === '5' || item.rarity === 'S') return 'high';
  if (item.rarity) return 'mid';
  return 'unknown';
}

function Roster({ kind, items }: { kind: CalendarBannerItemKind; items: CalendarBannerItem[] }) {
  const groups = (['high', 'mid', 'unknown'] as const).map(group => items.filter(item => rarityGroup(item) === group)).filter(group => group.length);
  return <section className="calendar-roster-group">
    <h3 className="sr-only">{rosterLabels[kind]}</h3>
    <div className="calendar-roster-groups">{groups.map(group => <ul className={`calendar-roster calendar-roster--${rarityGroup(group[0]) === 'high' ? 'high' : 'rest'}`} key={rarityGroup(group[0])}>
      {group.map(item => <li key={`${item.kind}:${item.id}`}>
        <div ref={measureCard} className="calendar-roster-art card-surface" data-rarity={rarityGroup(item)}>
          <CalendarBannerImage sources={[item.image, item.imageFallback]} alt="" loading="eager" />
        </div>
        <strong>{item.name}</strong>
        {item.rarity && <span className="calendar-roster-rarity" data-rarity={rarityGroup(item)} aria-label={`Редкость: ${item.rarity}${/^\d+$/.test(item.rarity) ? ' звёзд' : ''}`}>
          {/^\d+$/.test(item.rarity) ? '★'.repeat(Math.min(Number(item.rarity), 5)) : item.rarity}
        </span>}
      </li>)}
    </ul>)}</div>
  </section>;
}

export function CalendarEventDialog({ event, itemId, avatar, profile, onClose }: {
  event: CalendarEvent; itemId?: string; avatar?: string; profile: { href: string; internal: boolean } | null; onClose: () => void;
}) {
  const banner = event.banner;
  const character = banner?.category === 'character' && itemId ? banner.featured.find(item => item.id === itemId) : undefined;
  const illustrated = character ?? (banner?.category === 'character' ? banner.featured.find(item => item.illustration) : undefined);
  const splash = [illustrated?.illustration, illustrated?.illustrationFallback];
  const birthday = event.kind === 'character_birthday' || event.kind === 'player_birthday';
  const date = birthday ? formatCalendarDate(event.start, true) : event.startsAt !== undefined && event.endsAt !== undefined
    ? exactDate.formatRange(event.startsAt, event.endsAt) : formatCalendarRange(event.start, event.end);
  const rosters = banner && (Object.keys(rosterLabels) as CalendarBannerItemKind[]).map(kind => {
    const items = banner.items.filter(item => item.kind === kind);
    return items.length ? <Roster key={kind} kind={kind} items={items} /> : null;
  });
  return <CalendarDetailDialog title={character?.name ?? calendarBannerTitle(event)} date={date} birthday={birthday}
    images={banner ? (character ? splash : [banner.artwork, ...splash]) : [event.image]}
    containImage={!!illustrated?.illustration && (!!character || !banner?.artwork)} avatar={avatar} onClose={onClose}>
    {event.description && <p className="calendar-detail-description">{event.description}</p>}
    {rosters}
    {!!event.rewards?.length && <section className="calendar-detail-section"><h3>Награды</h3>
      <ul className="calendar-rewards">{event.rewards.map(reward => <li key={reward.id}>
        {reward.image && <div className="calendar-reward-image"><SmoothImage src={reward.image} alt="" loading="eager" onError={e => { e.currentTarget.hidden = true; }} /></div>}
        <span>{reward.name}{reward.amount && <small> × {reward.amount}</small>}</span>
      </li>)}</ul>
    </section>}
    {profile && (profile.internal ? <Link className="calendar-detail-link" to={profile.href}>Профиль игрока</Link>
      : safeExternalHref(profile.href) ? <a className="calendar-detail-link" href={safeExternalHref(profile.href)} target={isExternalHref(profile.href) ? '_blank' : undefined} rel={isExternalHref(profile.href) ? 'noopener noreferrer' : undefined}>На действующем сайте</a> : null)}
    {event.href && /^https:\/\/www\.hoyolab\.com\/article\/\d+/.test(event.href)
      ? <a className="calendar-detail-link" href={event.href} target="_blank" rel="noreferrer">Hoyolab</a> : null}
  </CalendarDetailDialog>;
}
