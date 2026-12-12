import { expect, it } from 'vitest';
import type { CalendarEvent, MediaItem } from '../data/types';
import { dailyAlbum, homeDay } from './homeDaily';
import { homeCalendar, remainingTime } from './homeCalendar';

const day = '2026-12-12';
const photo = (id: string, author: string, tag: string): MediaItem => ({
  id, kind: 'photo', alt: tag, image: '/' + id, tags: [tag], publishedAt: day,
  author: { name: author, href: '/users/' + author },
});

it('switches days at midnight in Moscow regardless of the device time zone', () => {
  expect(homeDay(new Date('2026-12-11T20:59:59Z'))).toBe('2026-12-11');
  expect(homeDay(new Date('2026-12-11T21:00:00Z'))).toBe(day);
});

it('mixes authors and subjects before repeating a series, deduplicating the archive', () => {
  const series = Array.from({ length: 10 }, (_, i) => photo(String(i), 'a', 'архив'));
  const all = [...series, series[0], photo('11', 'b', 'арт'), photo('12', 'c', 'мем')];
  const album = dailyAlbum(all, day);
  expect(album).toHaveLength(7);
  expect(new Set(album.map(item => item.id)).size).toBe(7);
  expect(new Set(album.slice(0, 3).map(item => item.author?.name)).size).toBe(3);
  expect(dailyAlbum(all.reverse(), day)).toEqual(album);
  expect(dailyAlbum(all, '2026-12-13')).not.toEqual(album);
});

it('works with a single image and skips links, videos and missing images', () => {
  const item = photo('1', 'a', 'арт');
  expect(dailyAlbum([item, { ...item, id: '2', kind: 'link' }, { ...item, id: '3', kind: 'video' },
    { ...item, id: '4', image: '' }], day)).toEqual([item]);
  expect(dailyAlbum([], day)).toEqual([]);
});

const now = Date.parse(day + 'T09:00:00Z');
const hour = 3600_000;
function entry(id: string, kind: CalendarEvent['kind'], ends: number, starts = -24): CalendarEvent {
  return { id, kind, title: id, start: day, end: day, startsAt: now + starts * hour, endsAt: now + ends * hour };
}

it('shows only active banners, and orders the next seven days of events and challenges by end time', () => {
  const { banners, ending, next } = homeCalendar([
    entry('expired', 'banner', 0), entry('upcoming', 'banner', 28, 1),
    entry('active', 'banner', 26 * 24, 0), entry('weapon', 'banner', 9),
    entry('week', 'event', 7 * 24), entry('later', 'event', 7 * 24 + 1),
    entry('tomorrow', 'event', 48, 24), entry('over', 'event', -1),
    entry('stream', 'stream', 2), entry('birthday', 'character_birthday', 1),
    { ...entry('challenge', 'event', 4), cycle: true },
  ], now);
  expect(banners.map(item => item.event.id)).toEqual(['weapon', 'active']);
  expect(ending.map(item => item.event.id)).toEqual(['challenge', 'week']);
  expect(ending.map(item => item.timing.urgent)).toEqual([true, false]);
  expect(next).toBeUndefined();
});

it('shows a long event separately only when a game has no banners and nothing ending soon', () => {
  const long = [entry('a', 'event', 400), entry('b', 'event', 300)];
  expect(homeCalendar(long, now)).toMatchObject({ ending: [], next: { event: { id: 'b' } } });
  expect(homeCalendar([...long, entry('c', 'banner', 400)], now).next).toBeUndefined();
  expect(homeCalendar([], now).next).toBeUndefined();
});

it('keeps countdowns compact and removes a banner as soon as its deadline is reached', () => {
  expect(remainingTime(53 * hour)).toBe('2 д. 5 ч.');
  expect(remainingTime(hour + 15 * 60_000)).toBe('1 ч. 15 мин.');
  expect(remainingTime(60_000)).toBe('1 мин.');
  expect(remainingTime(59_999)).toBe('Меньше минуты');
  const phase = [entry('phase', 'banner', 1)];
  expect(homeCalendar(phase, now + hour - 1).banners).toHaveLength(1);
  expect(homeCalendar(phase, now + hour).banners).toHaveLength(0);
});
