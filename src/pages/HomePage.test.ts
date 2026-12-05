import { expect, it } from 'vitest';
import type { CalendarEvent, NewsItem } from '../data/types';
import { selectHomeNews, upcomingHomeEvents } from './HomePage';

it('puts active events in ending order, then upcoming events in starting order, and excludes expired or other games', () => {
  const event = (id: string, start: string, end: string, game = 'Genshin Impact'): CalendarEvent => ({ id, title: id, kind: 'event', start, end, game });
  const events = [event('later', '2026-12-05', '2026-12-10'), event('active-long', '2026-11-30', '2026-12-09'), event('expired', '2026-11-01', '2026-12-01'), event('active-short', '2026-12-01', '2026-12-03'), event('soon', '2026-12-03', '2026-12-04'), event('other', '2026-12-01', '2026-12-03', 'Zenless Zone Zero')];
  expect(upcomingHomeEvents(events, 'Genshin Impact', new Date(2026, 11, 2, 12).getTime()).map(item => item.id)).toEqual(['active-short', 'active-long', 'soon']);
});

it('selects three admin news followed by two latest publications of each game', () => {
  const news: NewsItem[] = [];
  for (let index = 1; index <= 5; index += 1) {
    news.push({ id: `admin-${index}`, title: `Admin ${index}`, description: '', publishedAt: `2026-12-0${index}`, source: 'community' });
  }
  const games = ['genshin', 'hsr', 'zzz', 'hi3', 'petitplanet'];
  for (const [index, gameCode] of games.entries()) {
    news.push({ id: `${gameCode}-old`, title: 'Old', description: '', publishedAt: '2026-11-01', source: 'hoyolab', gameCode });
    news.push({ id: `${gameCode}-third`, title: 'Third', description: '', publishedAt: '2026-11-20', source: 'hoyolab', gameCode });
    news.push({ id: `${gameCode}-second`, title: 'Second', description: '', publishedAt: '2026-11-25', source: 'hoyolab', gameCode });
    news.push({ id: `${gameCode}-new`, title: 'New', description: '', publishedAt: `2026-12-0${index + 2}`, source: 'hoyolab', gameCode });
  }
  expect(selectHomeNews(news).map(post => post.id)).toEqual([
    'admin-5', 'admin-4', 'admin-3',
    ...games.flatMap(gameCode => [`${gameCode}-new`, `${gameCode}-second`]),
  ]);
});
