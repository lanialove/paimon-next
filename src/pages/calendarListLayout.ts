import type { CalendarEvent, CalendarVersion } from '../data/types';
import { addDays, calendarEventMatches, todayISO } from './calendarLayout';

const threeDays = 72 * 60 * 60 * 1000;

export const calendarSections = [
  ['character', 'Баннеры персонажей'],
  ['weapon', 'Баннеры оружия'],
  ['other', 'Другие баннеры'],
  ['event', 'Ивенты'],
  ['challenge', 'Испытания'],
  ['stream', 'Стримы'],
  ['birthday', 'Дни рождения'],
] as const;

export type CalendarSection = typeof calendarSections[number][0];

export function bannerGroupName(game?: string) {
  return game === 'Genshin Impact' ? 'Молитвы'
    : game === 'Honkai: Star Rail' ? 'Прыжки'
    : game === 'Zenless Zone Zero' ? 'Поиск сигнала' : 'Баннеры';
}

export function calendarBannerTitle(event: CalendarEvent) {
  const banner = event.banner;
  if (banner?.category === 'character') {
    const names = banner.featured.filter(item => item.kind === 'character').map(item => item.name);
    if (names.length) return names.join(', ');
  }
  if (banner?.category === 'other' && (banner.bannerType === 'GACHA_TYPE_CHRONICLE' || /хроник/i.test(banner.title ?? event.title))) {
    return 'Молитва хроник';
  }
  if (banner?.title) return banner.title;
  if (banner?.category === 'weapon') {
    if (event.game === 'Honkai: Star Rail') return 'Световые конусы';
    if (event.game === 'Zenless Zone Zero') return 'Амплификаторы';
    return event.game === 'Genshin Impact' ? 'Оружейная молитва' : 'Баннер оружия';
  }
  return event.title;
}

export const CALENDAR_VIEW_COOKIE = 'paimon_calendar_view';

export function readCalendarViewCookie(cookieString?: string): 'list' | 'timeline' | null {
  try {
    cookieString ??= typeof document !== 'undefined' ? document.cookie : '';
  } catch { return null; }
  for (const part of cookieString.split(';')) {
    const [rawName, ...rest] = part.trim().split('=');
    if (rawName !== CALENDAR_VIEW_COOKIE) continue;
    try {
      const value = decodeURIComponent(rest.join('='));
      if (value === 'list' || value === 'timeline') return value;
    } catch {
      return null;
    }
  }
  return null;
}

export function writeCalendarViewCookie(view: 'list' | 'timeline') {
  if (typeof document === 'undefined') return;
  const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  try {
    document.cookie = `${CALENDAR_VIEW_COOKIE}=${encodeURIComponent(view)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  } catch { /* The URL still records the selected view. */ }
}

function sectionOf(event: CalendarEvent): CalendarSection {
  if (event.kind === 'banner') return event.banner?.category ?? 'other';
  if (event.kind === 'player_birthday' || event.kind === 'character_birthday') return 'birthday';
  if (event.kind === 'event' && event.cycle) return 'challenge';
  return event.kind;
}

export function calendarTiming(event: CalendarEvent, now: number) {
  const start = event.startsAt ?? new Date(event.start + 'T00:00:00').getTime();
  const end = event.endsAt ?? new Date(addDays(event.end, 1) + 'T00:00:00').getTime();
  const state = now < start ? 'upcoming' : now >= end ? 'ended' : 'active';
  const remaining = state === 'active' ? (end - now) / (end - start) : 0;
  return { start, end, state, remaining, urgent: state === 'active' && end - now < threeDays } as const;
}

export function calendarListSections(events: CalendarEvent[], games: string[], types: Parameters<typeof calendarEventMatches>[2], now: number) {
  const order = { active: 0, upcoming: 1, ended: 2 };
  const lastBirthday = addDays(todayISO(new Date(now)), 6);
  const visible = events
    .filter(event => event.kind !== 'player_birthday' && (event.kind !== 'character_birthday' || (!!event.game && (!games.length || games.includes(event.game)))))
    .filter(event => event.kind !== 'character_birthday' || event.start <= lastBirthday)
    .filter(event => calendarEventMatches(event, games, types))
    .map(event => ({ event, timing: calendarTiming(event, now), section: sectionOf(event) }))
    .filter(item => item.timing.state !== 'ended');
  return calendarSections.map(([id, title]) => ({
    id,
    title,
    items: visible.filter(item => item.section === id).sort((a, b) => {
      if (id === 'birthday') return a.timing.start - b.timing.start;
      return order[a.timing.state] - order[b.timing.state]
        || (a.timing.state === 'upcoming' ? a.timing.start - b.timing.start : a.timing.end - b.timing.end);
    }),
  }))
    .filter(section => section.items.length);
}

export function activeBannerVersion(events: CalendarEvent[], game: string, now: number): string | undefined {
  return events.filter(event => event.game === game && event.banner?.version)
    .map(event => ({ version: event.banner?.version, timing: calendarTiming(event, now) }))
    .filter(({ timing }) => timing.state === 'active')
    .sort((a, b) => b.timing.start - a.timing.start)[0]?.version;
}

export function calendarVersionProgress({ start, end }: CalendarVersion, date: string): number | undefined {
  if (!start || !end || date < start || date >= end) return;
  const startDay = Date.parse(start);
  const endDay = Date.parse(end);
  return (endDay - Date.parse(date)) / (endDay - startDay);
}

// Sharing a start heading allows different end dates. Sharing progress requires the same full window.
export function groupCalendarBanners<T extends { timing: { start: number; end: number } }>(items: T[], by: 'window' | 'start' = 'window'): T[][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = by === 'start' ? String(item.timing.start) : `${item.timing.start}:${item.timing.end}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

// These recurring modes are part of Genius Invokation TCG, not combat endgame.
export function calendarActivityGroup(event: CalendarEvent, section: CalendarSection): 'event' | 'challenge' | 'card-game' | 'other' {
  if (section === 'challenge') return 'challenge';
  if (section !== 'event') return 'other';
  if (event.game === 'Genshin Impact' && /горячая битва|в пламени горна/i.test(event.title)) return 'card-game';
  return 'event';
}
