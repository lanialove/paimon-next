import { expect, it } from 'vitest';
import { mockRepository } from '../data/mockRepository';
import type { CalendarEvent } from '../data/types';
import {
  calendarBounds,
  calendarEventMatches,
  calendarRangeEnd,
  collectCalendarGames,
  layoutCalendar,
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

it('groups inclusive periods across months without repeating long events', async () => {
  const { listCalendarGroups, periodBounds, shiftPeriod } = await import('./calendarLayout');
  expect(periodBounds('2026-11-28', 'week')).toEqual({ start: '2026-11-28', end: '2026-12-04' });
  expect(shiftPeriod('2026-01-31', 'month', 1)).toBe('2026-02-28');
  const result = listCalendarGroups([...events, { id: 'one', kind: 'banner', title: 'One', game: 'Genshin Impact', start: '2026-12-01', end: '2026-12-01' }], '2026-11-30', '2026-12-04');
  expect(result.ongoing.map(event => event.id)).toEqual(['theater', 'raid']);
  expect(result.upcoming.map(event => event.id)).toEqual(['one']);
  expect(listCalendarGroups(events, '2026-11-30', '2026-11-30').ongoing.map(event => event.id)).toContain('theater');
});

it('combines multiple games and types while keeping birthdays independent of game', async () => {
  const { listCalendarGroups } = await import('./calendarLayout');
  const both = listCalendarGroups(events, '2026-11-10', '2026-11-16', ['Genshin Impact', 'Honkai: Star Rail'], ['banner', 'character_birthday']);
  expect(both.ongoing.map(event => event.id)).toContain('banner');
  expect(both.upcoming.map(event => event.id)).toContain('rail');
  expect(both.birthdays.map(event => event.id)).toEqual(['skirk']);
  expect(listCalendarGroups(events, '2026-11-10', '2026-11-16', ['Genshin Impact'], ['banner']).birthdays).toEqual([]);
  expect(calendarEventMatches(events[3], 'Honkai: Star Rail', 'banner')).toBe(true);
});
