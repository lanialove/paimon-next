import { expect, it } from 'vitest';
import type { CalendarEvent } from '../data/types';
import { upcomingHomeEvents } from './HomePage';

it('puts active events in ending order, then upcoming events in starting order, and excludes expired or other games', () => {
  const event = (id: string, start: string, end: string, game = 'Genshin Impact'): CalendarEvent => ({ id, title: id, kind: 'event', start, end, game });
  const events = [event('later', '2026-12-05', '2026-12-10'), event('active-long', '2026-11-30', '2026-12-09'), event('expired', '2026-11-01', '2026-12-01'), event('active-short', '2026-12-01', '2026-12-03'), event('soon', '2026-12-03', '2026-12-04'), event('other', '2026-12-01', '2026-12-03', 'Zenless Zone Zero')];
  expect(upcomingHomeEvents(events, 'Genshin Impact', new Date(2026, 11, 2, 12).getTime()).map(item => item.id)).toEqual(['active-short', 'active-long', 'soon']);
});
