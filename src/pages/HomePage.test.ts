import { expect, it } from 'vitest';
import type { LoreEntry, MediaItem } from '../data/types';
import { dailyAlbum, dailyPairs, homeDay, storyOfDay } from './homeDaily';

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

it('draws the same three distinct pairs for everyone that day without mutating the map', () => {
  const words = Array.from({ length: 32 }, (_, i) => ({ word: 'слово' + i, count: i + 1 }));
  const pairs = dailyPairs(words, day);
  expect(pairs).toHaveLength(3);
  expect(new Set(pairs.flat().map(item => item.word)).size).toBe(6);
  expect(dailyPairs([...words].reverse(), day)).toEqual(pairs);
  expect(dailyPairs(words, '2026-12-13')).not.toEqual(pairs);
  expect(words[0].word).toBe('слово0');
});

it('avoids ties, duplicate words and unverifiable counts even in a small map', () => {
  const words = [{ word: 'привет', count: 10 }, { word: 'ура', count: 10 },
    { word: 'Привет', count: 10 }, { word: ' ', count: 2 }, { word: 'мир', count: 0 }];
  expect(dailyPairs(words, day)).toEqual([]);
  const pairs = dailyPairs([...words, { word: 'пока', count: 1 }], day);
  expect(pairs).toHaveLength(1);
  expect(pairs[0].map(item => item.count).sort()).toEqual([1, 10]);
});

it('opens an anniversary first, otherwise selects an existing story for the day', () => {
  const entries: LoreEntry[] = ['2023-12-11', '2024-12-12', '2025-12-15'].map((date, source) =>
    ({ date, source, game: 'community', title: 'История', text: 'Текст', sourceUrl: '' }));
  expect(storyOfDay(entries, day)).toBe(entries[1]);
  expect(entries).toContain(storyOfDay(entries, '2026-12-13'));
  expect(storyOfDay([], day)).toBeUndefined();
});
