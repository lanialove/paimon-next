import type { CalendarEvent } from '../data/types';
import { calendarTiming } from './calendarListLayout';

const week = 7 * 24 * 60 * 60 * 1000;

export function homeCalendar(events: CalendarEvent[], now: number) {
  const active = events
    .filter(event => event.kind === 'banner' || event.kind === 'event')
    .map(event => ({ event, timing: calendarTiming(event, now) }))
    .filter(item => item.timing.state === 'active')
    .sort((a, b) => a.timing.end - b.timing.end);
  const banners = active.filter(item => item.event.kind === 'banner');
  const activities = active.filter(item => item.event.kind === 'event');
  const ending = activities.filter(item => item.timing.end - now <= week);
  return {
    banners,
    ending,
    // Games without a banner cycle can still have long-running events.
    next: !banners.length && !ending.length ? activities[0] : undefined,
  };
}

export function remainingTime(ms: number) {
  if (ms < 60_000) return 'Меньше минуты';
  const minutes = Math.floor(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days) return days + ' д.' + (hours % 24 ? ' ' + hours % 24 + ' ч.' : '');
  if (hours) return hours + ' ч.' + (minutes % 60 ? ' ' + minutes % 60 + ' мин.' : '');
  return minutes + ' мин.';
}
