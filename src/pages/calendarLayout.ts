import type { CalendarEvent, CalendarKind } from '../data/types';

export const CALENDAR_RANGE_DAYS = 28;

export const calendarKinds: CalendarKind[] = ['event', 'banner', 'stream', 'player_birthday', 'character_birthday'];

export const calendarKindLabel: Record<CalendarKind, string> = {
  event: 'Ивент',
  banner: 'Баннер',
  stream: 'Стрим',
  player_birthday: 'День рождения игрока',
  character_birthday: 'День рождения персонажа',
};

const gameOrder = [
  'Genshin Impact',
  'Honkai: Star Rail',
  'Zenless Zone Zero',
  'Wuthering Waves',
  'Honkai Impact 3rd',
  'Arknights: Endfield',
];

const shortMonths = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const longMonths = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

export interface CalendarSpan {
  event: CalendarEvent;
  startIndex: number;
  endIndex: number;
  track: number;
}

export interface CalendarLane {
  id: string;
  label: string;
  spans: CalendarSpan[];
  trackCount: number;
}

export interface CalendarLayout {
  dates: string[];
  lanes: CalendarLane[];
  list: CalendarEvent[];
}

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function todayISO(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function addDays(iso: string, amount: number): string {
  const date = parseISODate(iso);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function calendarRangeEnd(start: string, days = CALENDAR_RANGE_DAYS): string {
  return addDays(start, days - 1);
}

// The strip covers every matching event, not only the days after the anchor.
// Otherwise anything already running is clipped onto the first column.
export function calendarBounds(events: CalendarEvent[], anchor: string, game: string | string[] = '', type: CalendarKind | '' | CalendarKind[] = ''): { start: string; end: string } {
  const matched = events.filter(event => calendarEventMatches(event, game, type));
  let start = anchor;
  let end = anchor;
  for (const event of matched) {
    if (event.start < start) start = event.start;
    if (event.end > end) end = event.end;
  }
  start = addDays(start, -1);
  end = addDays(end, 1);
  if (anchor < start) start = anchor;
  if (anchor > end) end = anchor;
  return { start, end };
}

export function normalizeCalendarType(value: string | null): CalendarKind | '' {
  return calendarKinds.find(kind => kind === value) ?? '';
}

export function collectCalendarGames(events: CalendarEvent[]): string[] {
  const present = new Set(events.flatMap(event => event.game ? [event.game] : []));
  const known = gameOrder.filter(game => present.has(game));
  const rest = [...present].filter(game => !gameOrder.includes(game)).sort((a, b) => a.localeCompare(b, 'ru'));
  return [...known, ...rest];
}

export function calendarEventMatches(event: CalendarEvent, game: string | string[], type: CalendarKind | '' | CalendarKind[]): boolean {
  const games = Array.isArray(game) ? game : game ? [game] : [];
  const types = Array.isArray(type) ? type : type ? [type] : [];
  if (types.length && !types.includes(event.kind)) return false;
  if (!games.length) return true;
  if (event.kind === 'player_birthday' || event.kind === 'character_birthday') return true;
  return !!event.game && games.includes(event.game);
}

export function formatCalendarDate(iso: string, year = false): string {
  const date = parseISODate(iso);
  const text = `${date.getUTCDate()} ${longMonths[date.getUTCMonth()]}`;
  return year ? `${text} ${date.getUTCFullYear()}` : text;
}

export function formatCalendarRange(start: string, end: string): string {
  if (start === end) return formatCalendarDate(start, true);
  const from = parseISODate(start);
  const to = parseISODate(end);
  const sameYear = from.getUTCFullYear() === to.getUTCFullYear();
  const sameMonth = sameYear && from.getUTCMonth() === to.getUTCMonth();
  if (sameMonth) return `${from.getUTCDate()}–${to.getUTCDate()} ${longMonths[to.getUTCMonth()]} ${to.getUTCFullYear()}`;
  if (sameYear) return `${formatCalendarDate(start)} — ${formatCalendarDate(end)} ${to.getUTCFullYear()}`;
  return `${formatCalendarDate(start, true)} — ${formatCalendarDate(end, true)}`;
}

export function calendarColumnLabel(iso: string): { day: string; month: string } {
  const date = parseISODate(iso);
  return { day: String(date.getUTCDate()), month: shortMonths[date.getUTCMonth()] };
}

export function layoutCalendar(events: CalendarEvent[], options: {
  start: string;
  end: string;
  game?: string | string[];
  type?: CalendarKind | '' | CalendarKind[];
  day?: string | null;
  listStart?: string;
  listEnd?: string;
}): CalendarLayout {
  const game = options.game ?? '';
  const type = options.type ?? '';
  const dates = eachDate(options.start, options.end);
  const visible = events
    .filter(event => calendarEventMatches(event, game, type) && event.start <= options.end && event.end >= options.start)
    .sort(byStart);

  const birthdayEvents = visible.filter(event => event.kind === 'player_birthday' || event.kind === 'character_birthday');
  const lanes = [
    lane('birthdays', 'Дни рождения', birthdayEvents, options.start, options.end),
    ...collectCalendarGames(visible).map(name => lane(name, name, visible.filter(event => event.game === name && event.kind !== 'player_birthday' && event.kind !== 'character_birthday'), options.start, options.end)),
  ].filter(entry => entry.spans.length > 0);

  const day = options.day && options.day >= options.start && options.day <= options.end ? options.day : '';
  const listStart = options.listStart && options.listStart >= options.start ? options.listStart : options.start;
  const listEnd = options.listEnd && options.listEnd <= options.end ? options.listEnd : options.end;
  const list = (day
    ? visible.filter(event => event.start <= day && event.end >= day)
    : visible.filter(event => event.start <= listEnd && event.end >= listStart)
  ).sort(byStart);
  return { dates, lanes, list };
}

function lane(id: string, label: string, events: CalendarEvent[], start: string, end: string): CalendarLane {
  const packed = pack(events);
  const spans = packed.flatMap(({ event, track }) => {
    const clipped = clip(event, start, end);
    return clipped ? [{ event, track, ...clipped }] : [];
  });
  return { id, label, spans, trackCount: spans.reduce((count, span) => Math.max(count, span.track + 1), 0) };
}

function pack(events: CalendarEvent[]): Array<{ event: CalendarEvent; track: number }> {
  const trackEnds: string[] = [];
  return [...events].sort(byStart).map(event => {
    let track = trackEnds.findIndex(end => end < event.start);
    if (track < 0) {
      track = trackEnds.length;
      trackEnds.push(event.end);
    } else trackEnds[track] = event.end;
    return { event, track };
  });
}

function clip(event: CalendarEvent, start: string, end: string): { startIndex: number; endIndex: number } | null {
  if (event.start > end || event.end < start) return null;
  const visibleStart = event.start > start ? event.start : start;
  const visibleEnd = event.end < end ? event.end : end;
  return { startIndex: daysBetween(start, visibleStart), endIndex: daysBetween(start, visibleEnd) };
}

function eachDate(start: string, end: string): string[] {
  const dates: string[] = [];
  for (let cursor = start; cursor <= end; cursor = addDays(cursor, 1)) dates.push(cursor);
  return dates;
}

function daysBetween(start: string, end: string): number {
  return Math.round((parseISODate(end).getTime() - parseISODate(start).getTime()) / 86_400_000);
}

function parseISODate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function byStart(a: CalendarEvent, b: CalendarEvent): number {
  return a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.title.localeCompare(b.title, 'ru');
}

export type CalendarPeriod = 'day' | 'week' | 'month';

export function periodBounds(anchor: string, period: CalendarPeriod) {
  if (period === 'day') return { start: anchor, end: anchor };
  if (period === 'week') return { start: anchor, end: addDays(anchor, 6) };
  const start = anchor.slice(0, 7) + '-01';
  const date = parseISODate(start);
  date.setUTCMonth(date.getUTCMonth() + 1);
  return { start, end: addDays(date.toISOString().slice(0, 10), -1) };
}

export function shiftPeriod(anchor: string, period: CalendarPeriod, direction: number) {
  if (period !== 'month') return addDays(anchor, direction * (period === 'week' ? 7 : 1));
  const date = parseISODate(anchor);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + direction);
  const month = date.getUTCMonth();
  date.setUTCDate(day);
  if (date.getUTCMonth() !== month) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

export function listCalendarGroups(events: CalendarEvent[], start: string, end: string, games: string[] = [], types: CalendarKind[] = []) {
  const visible = events.filter(event => calendarEventMatches(event, games, types) && event.start <= end && event.end >= start);
  const birthdays = visible.filter(event => event.kind === 'player_birthday' || event.kind === 'character_birthday').sort(byStart);
  const gaming = visible.filter(event => event.kind !== 'player_birthday' && event.kind !== 'character_birthday');
  const ongoing = gaming.filter(event => event.start < start).sort((a, b) => a.end.localeCompare(b.end) || byStart(a, b));
  const upcoming = gaming.filter(event => event.start >= start).sort(byStart);
  return { ongoing, upcoming, birthdays };
}
