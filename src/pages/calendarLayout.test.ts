import { expect, it } from 'vitest';
import { mockRepository } from '../data/mockRepository';
import type { CalendarEvent } from '../data/types';
import { calendarListSections, calendarTiming, currentCalendarVersions } from './calendarListLayout';
import {
  calendarBounds,
  calendarEventMatches,
  calendarRangeEnd,
  collectCalendarGames,
  layoutCalendar,
  periodBounds,
  shiftPeriod,
} from './calendarLayout';

const events: CalendarEvent[] = [
  { id: 'theater', kind: 'event', title: 'Театр', game: 'Genshin Impact', start: '2026-11-01', end: '2026-11-30', cycle: true },
  { id: 'banner', kind: 'banner', title: 'Баннер', game: 'Genshin Impact', start: '2026-11-04', end: '2026-11-24' },
  { id: 'raid', kind: 'event', title: 'Натиск', game: 'Genshin Impact', start: '2026-11-20', end: '2026-11-30' },
  { id: 'rail', kind: 'banner', title: 'Комедия', game: 'Honkai: Star Rail', start: '2026-11-11', end: '2026-11-20' },
  { id: 'skirk', kind: 'character_birthday', title: 'Скирк', start: '2026-11-12', end: '2026-11-12' },
  { id: 'player-birthday', kind: 'player_birthday', title: 'Лира', start: '2026-07-27', end: '2026-07-27', playerSlug: 'lyra' },
];

it('clips spanning events to the visible dates and stacks overlaps', () => {
  const layout = layoutCalendar(events, { start: '2026-11-10', end: '2026-11-16' });

  expect(layout.dates).toHaveLength(7);
  expect(layout.lanes.map(lane => lane.id)).toEqual(['birthdays', 'Genshin Impact', 'Honkai: Star Rail']);
  const genshin = layout.lanes[1];
  const theater = genshin.spans.find(span => span.event.id === 'theater');
  const banner = genshin.spans.find(span => span.event.id === 'banner');
  expect(theater).toMatchObject({ startIndex: 0, endIndex: 6, track: 0 });
  expect(banner).toMatchObject({ startIndex: 0, endIndex: 6, track: 1 });
  expect(genshin.spans.some(span => span.event.id === 'raid')).toBe(false);
  expect(layout.lanes[2].spans[0]).toMatchObject({ startIndex: 1, endIndex: 6, track: 0 });
  expect(layout.list.map(event => event.id)).toEqual(['theater', 'banner', 'rail', 'skirk']);
});

it('keeps birthdays visible when a game is selected and drops empty games', () => {
  const layout = layoutCalendar(events, { start: '2026-11-10', end: '2026-11-16', game: 'Genshin Impact' });

  expect(layout.lanes.map(lane => lane.id)).toEqual(['birthdays', 'Genshin Impact']);
  expect(layout.list.map(event => event.id)).toContain('skirk');
  expect(layout.list.map(event => event.id)).not.toContain('rail');
  expect(calendarEventMatches(events[4], 'Genshin Impact', '')).toBe(true);
  expect(calendarEventMatches(events[3], 'Genshin Impact', 'banner')).toBe(false);
});

it('filters the list to the selected day and treats cycles as events', () => {
  const layout = layoutCalendar(events, { start: '2026-11-01', end: '2026-11-30', type: 'event', day: '2026-11-20' });

  expect(layout.list.map(event => event.id)).toEqual(['theater', 'raid']);
  expect(layout.lanes.map(lane => lane.id)).toEqual(['Genshin Impact']);
  expect(layout.lanes[0].trackCount).toBe(2);
  expect(calendarRangeEnd('2026-11-28')).toBe('2026-12-25');
});

it('keeps days before the anchor so ongoing events keep their own start', () => {
  const bounds = calendarBounds(events, '2026-11-28');
  const layout = layoutCalendar(events, bounds);
  const genshin = layout.lanes.find(lane => lane.id === 'Genshin Impact');
  const theater = genshin?.spans.find(span => span.event.id === 'theater');
  const raid = genshin?.spans.find(span => span.event.id === 'raid');

  expect(bounds.start <= '2026-07-26').toBe(true);
  expect(layout.dates.indexOf('2026-11-28')).toBeGreaterThan(0);
  expect(theater && raid && theater.startIndex < raid.startIndex).toBe(true);
  expect(theater?.startIndex).not.toBe(layout.dates.indexOf('2026-11-28'));
});

it('builds the calendar fixture with local birthdays and November banners', async () => {
  const listed = await mockRepository.listCalendarEvents();

  expect(collectCalendarGames(listed)).toEqual(['Genshin Impact', 'Honkai: Star Rail', 'Zenless Zone Zero']);
  const profiles = await mockRepository.listPlayers();
  for (const birthday of listed.filter(event => event.kind === 'player_birthday')) {
    expect(profiles.find(player => player.slug === birthday.playerSlug)?.name).toBe(birthday.title);
  }
  expect(listed.find(event => event.id === 'vega-birthday')?.start).toBe('2026-11-14');
  expect(listed.find(event => event.id === 'aha')?.end).toBe('2026-12-22');
  expect(listed.findIndex(event => event.id === 'imaginarium')).toBeLessThan(listed.findIndex(event => event.id === 'vega-birthday'));
});

it('groups inclusive periods across months without repeating long events', () => {
  expect(periodBounds('2026-11-28', 'week')).toEqual({ start: '2026-11-28', end: '2026-12-04' });
  expect(shiftPeriod('2026-01-31', 'month', 1)).toBe('2026-02-28');
  const calendar = [...events, { ...events[1], id: 'one', start: '2026-12-01', end: '2026-12-01' }];
  const now = new Date('2026-11-30T12:00:00').getTime();
  const sections = calendarListSections(calendar, [], [], now);
  expect(sections.map(({ id, items }) => [id, items.map(item => [item.event.id, item.timing.state])])).toEqual([
    ['other', [['one', 'upcoming']]],
    ['event', [['raid', 'active']]],
    ['challenge', [['theater', 'active']]],
  ]);
});

it('combines game and type filters while placing characters, weapons and birthdays in distinct sections', () => {
  const now = new Date('2026-11-10T12:00:00').getTime();
  const versionStart = Date.UTC(2026, 10, 4);
  const phaseEnd = Date.UTC(2026, 10, 24, 12);
  const versionEnd = Date.UTC(2026, 11, 15, 12);
  const characterBanner = {
    category: 'character' as const,
    featured: [],
    version: '7.1',
    artwork: 'https://example.com/version.webp',
  };
  const calendar: CalendarEvent[] = [
    ...events,
    { ...events[1], id: 'character', startsAt: versionStart, endsAt: phaseEnd, image: 'https://example.com/phase.webp', banner: characterBanner },
    { ...events[1], id: 'character-next', start: '2026-11-24', end: '2026-12-15', startsAt: phaseEnd, endsAt: versionEnd, banner: characterBanner },
    { ...events[3], id: 'weapon', banner: { category: 'weapon', featured: [], version: '4.7' } },
  ];
  const games = ['Genshin Impact', 'Honkai: Star Rail'];
  const sections = calendarListSections(calendar, games, ['banner', 'character_birthday'], now);
  expect(sections.map(section => section.id)).toEqual(['character', 'weapon', 'other', 'birthday']);
  expect(sections.at(-1)?.items.map(item => item.event.id)).toEqual(['skirk']);
  expect(calendarListSections(calendar, games.slice(0, 1), ['banner'], now).map(section => section.id)).toEqual(['character', 'other']);
  const [version] = currentCalendarVersions(calendar, games, now);
  expect(version).toMatchObject({
    game: games[0],
    version: '7.1',
    image: 'https://example.com/version.webp',
    start: versionStart,
    end: versionEnd,
    endDate: '2026-12-15',
    urgent: false,
  });
  expect(version.remaining).toBeCloseTo((versionEnd - now) / (versionEnd - versionStart), 5);
  expect(calendarEventMatches(events[3], 'Honkai: Star Rail', 'banner')).toBe(true);
});

it('shows the exact remaining fraction and turns urgent strictly below 72 hours', () => {
  const day = 86_400_000;
  const startsAt = Date.UTC(2026, 10, 20, 12);
  const endsAt = startsAt + 6 * day;
  const event = { ...events[2], startsAt, endsAt };
  expect(calendarTiming(event, startsAt - 1)).toMatchObject({ state: 'upcoming', urgent: false });
  expect(calendarTiming(event, endsAt - 3 * day)).toMatchObject({ state: 'active', remaining: .5, urgent: false });
  expect(calendarTiming(event, endsAt - 3 * day + 1)).toMatchObject({ state: 'active', urgent: true });
  expect(calendarTiming(event, endsAt)).toMatchObject({ state: 'ended', remaining: 0, urgent: false });
});
