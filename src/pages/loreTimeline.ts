import type { LoreEntry, LoreGame } from '../data/types';

export type LoreOrder = 'new' | 'old';

export interface LoreMonthGroup {
  key: string;
  label: string;
  entries: LoreEntry[];
}

export interface LoreYearGroup {
  year: string;
  months: LoreMonthGroup[];
}

export interface LoreYearCount {
  year: string;
  count: number;
}

const dayFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

const monthFormatter = new Intl.DateTimeFormat('ru-RU', {
  month: 'long',
  timeZone: 'UTC',
});

/** Filter lore entries by chapter key, or return all when game is null. */
export function filterLore(entries: LoreEntry[], game: string | null): LoreEntry[] {
  if (!game) return entries;
  return entries.filter(entry => entry.game === game);
}

/** Sort lore entries by date and source message id in requested order. */
export function sortLore(entries: LoreEntry[], order: LoreOrder): LoreEntry[] {
  const direction = order === 'old' ? 1 : -1;
  return [...entries].sort((a, b) => {
    if (a.date !== b.date) {
      return a.date < b.date ? -direction : direction;
    }
    return (a.source - b.source) * direction;
  });
}

/** Format an ISO YYYY-MM-DD date as Russian day + genitive month in UTC. */
export function formatLoreDay(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  if (!match) return date;
  const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dayFormatter.format(new Date(utc));
}

/** Format YYYY-MM as capitalized Russian nominative month name in UTC. */
export function formatLoreMonth(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth.trim());
  if (!match) return yearMonth;
  const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, 1);
  const raw = monthFormatter.format(new Date(utc));
  return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : raw;
}

/** Group lore entries by year and month following the requested chronological order. */
export function groupLore(entries: LoreEntry[], order: LoreOrder): LoreYearGroup[] {
  const sorted = sortLore(entries, order);
  const years: LoreYearGroup[] = [];
  const yearMap = new Map<string, LoreYearGroup>();
  const monthMaps = new Map<string, Map<string, LoreMonthGroup>>();

  for (const entry of sorted) {
    const year = entry.date.slice(0, 4);
    const monthKey = entry.date.slice(0, 7);

    let yearGroup = yearMap.get(year);
    if (!yearGroup) {
      yearGroup = { year, months: [] };
      yearMap.set(year, yearGroup);
      monthMaps.set(year, new Map());
      years.push(yearGroup);
    }

    const months = monthMaps.get(year)!;
    let monthGroup = months.get(monthKey);
    if (!monthGroup) {
      monthGroup = {
        key: monthKey,
        label: formatLoreMonth(monthKey),
        entries: [],
      };
      months.set(monthKey, monthGroup);
      yearGroup.months.push(monthGroup);
    }

    monthGroup.entries.push(entry);
  }

  return years;
}

/** Compute year list with entry counts for the year jump popover. */
export function loreYears(entries: LoreEntry[], order: LoreOrder = 'new'): LoreYearCount[] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const year = entry.date.slice(0, 4);
    counts.set(year, (counts.get(year) ?? 0) + 1);
  }
  const direction = order === 'old' ? 1 : -1;
  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b) * direction)
    .map(([year, count]) => ({ year, count }));
}

/** Parse and validate URL search parameters for game chapter and sort order. */
export function parseLoreParams(
  searchParams: URLSearchParams,
  games: LoreGame[],
): { game: string | null; order: LoreOrder } {
  const rawGame = searchParams.get('game');
  const validKeys = new Set(games.map(item => item.key));
  const game = rawGame && validKeys.has(rawGame) ? rawGame : null;
  const order: LoreOrder = searchParams.get('order') === 'old' ? 'old' : 'new';
  return { game, order };
}
