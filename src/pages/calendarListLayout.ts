import type { CalendarEvent } from '../data/types';
import { addDays, calendarEventMatches } from './calendarLayout';

const threeDays = 72 * 60 * 60 * 1000;

export interface CalendarVersionSummary {
  game: string;
  version: string;
  image?: string;
  start: number;
  end: number;
  endDate: string;
  remaining: number;
  urgent: boolean;
}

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
  const visible = events
    .filter(event => calendarEventMatches(event, games, types))
    .map(event => ({ event, timing: calendarTiming(event, now), section: sectionOf(event) }))
    .filter(item => item.timing.state !== 'ended');
  return calendarSections.map(([id, title]) => ({
    id,
    title,
    items: visible.filter(item => item.section === id).sort((a, b) => {
      if (id === 'birthday') return a.timing.start - b.timing.start;
      return order[a.timing.state] - order[b.timing.state]
        || (a.timing.state === 'upcoming' ? a.timing.start - b.timing.start : a.timing.end - b.timing.end)
        || a.event.title.localeCompare(b.event.title, 'ru');
    }),
  }))
    .filter(section => section.items.length);
}

export function currentCalendarVersions(events: CalendarEvent[], games: string[], now: number): CalendarVersionSummary[] {
  const grouped = new Map<string, Array<{ event: CalendarEvent; timing: ReturnType<typeof calendarTiming> }>>();
  for (const event of events) {
    if (!event.game || !event.banner?.version) continue;
    const key = `${event.game}\u0000${event.banner.version}`;
    const entries = grouped.get(key) ?? [];
    entries.push({ event, timing: calendarTiming(event, now) });
    grouped.set(key, entries);
  }

  const active = [...grouped.values()].flatMap(entries => {
    const current = entries
      .filter(entry => entry.timing.state === 'active')
      .sort((a, b) => b.timing.start - a.timing.start)[0];
    if (!current || !current.event.game || !current.event.banner?.version) return [];

    const start = Math.min(...entries.map(entry => entry.timing.start));
    const ending = entries.reduce((latest, entry) => entry.timing.end > latest.timing.end ? entry : latest);
    const end = ending.timing.end;
    const remaining = Math.max(0, Math.min(1, (end - now) / Math.max(1, end - start)));
    const image = entries
      .map(entry => entry.event.banner?.artwork ?? entry.event.image)
      .find((value): value is string => !!value);

    return [{
      game: current.event.game,
      version: current.event.banner.version,
      image,
      start,
      end,
      endDate: ending.event.end,
      remaining,
      urgent: end - now < threeDays,
      currentStart: current.timing.start,
    }];
  }).sort((a, b) => b.currentStart - a.currentStart);

  return games.flatMap(game => {
    const entry = active.find(item => item.game === game);
    if (!entry) return [];
    const { currentStart: _currentStart, ...version } = entry;
    return [version];
  });
}
