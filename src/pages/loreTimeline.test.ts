import { describe, expect, it } from 'vitest';
import type { LoreEntry, LoreGame } from '../data/types';
import {
  filterLore,
  formatLoreDay,
  formatLoreMonth,
  groupLore,
  loreYears,
  parseLoreParams,
  sortLore,
} from './loreTimeline';

const games: LoreGame[] = [
  { key: 'genshin', name: 'Genshin Impact', title: 'Тейватская летопись', description: 'Тейват', entryCount: 2 },
  { key: 'hsr', name: 'HSR', title: 'Путь Хорни-экспресса', description: 'Экспресс', entryCount: 1 },
  { key: 'community', name: 'Сообщество', title: 'Летопись Мурчика', description: 'Чат', entryCount: 1 },
];

const entries: LoreEntry[] = [
  { game: 'genshin', date: '2023-11-16', title: 'Старая', text: 'Текст 1', source: 10, sourceUrl: 'https://t.me/c/1/10' },
  { game: 'hsr', date: '2024-05-01', title: 'Весна', text: 'Текст 2', source: 20, sourceUrl: 'https://t.me/c/1/20' },
  { game: 'genshin', date: '2026-11-11', title: 'Первая за день', text: 'Текст 3', source: 30, sourceUrl: 'https://t.me/c/1/30' },
  { game: 'community', date: '2026-11-11', title: 'Вторая за день', text: 'Текст 4', source: 31, sourceUrl: 'https://t.me/c/1/31' },
];

describe('loreTimeline', () => {
  it('filters by game key or keeps all when null', () => {
    expect(filterLore(entries, null)).toHaveLength(4);
    expect(filterLore(entries, 'genshin').map(item => item.source)).toEqual([10, 30]);
    expect(filterLore(entries, 'zzz')).toEqual([]);
  });

  it('sorts newest-first and oldest-first breaking same-day ties by source', () => {
    expect(sortLore(entries, 'new').map(item => item.source)).toEqual([31, 30, 20, 10]);
    expect(sortLore(entries, 'old').map(item => item.source)).toEqual([10, 20, 30, 31]);
  });

  it('groups entries into years and months in the requested order', () => {
    const newest = groupLore(entries, 'new');
    expect(newest.map(group => group.year)).toEqual(['2026', '2024', '2023']);
    expect(newest[0].months).toEqual([
      {
        key: '2026-11',
        label: 'Ноябрь',
        entries: [entries[3], entries[2]],
      },
    ]);

    const oldest = groupLore(entries, 'old');
    expect(oldest.map(group => group.year)).toEqual(['2023', '2024', '2026']);
    expect(oldest[2].months[0].entries.map(item => item.source)).toEqual([30, 31]);
  });

  it('counts entries per year in requested order', () => {
    expect(loreYears(entries, 'new')).toEqual([
      { year: '2026', count: 2 },
      { year: '2024', count: 1 },
      { year: '2023', count: 1 },
    ]);
    expect(loreYears(entries, 'old')).toEqual([
      { year: '2023', count: 1 },
      { year: '2024', count: 1 },
      { year: '2026', count: 2 },
    ]);
  });

  it('formats dates and months in UTC without timezone day shift', () => {
    expect(formatLoreDay('2026-11-01')).toBe('1 ноября');
    expect(formatLoreDay('2023-12-31')).toBe('31 декабря');
    expect(formatLoreMonth('2026-01')).toBe('Январь');
    expect(formatLoreMonth('2026-11')).toBe('Ноябрь');
  });

  it('validates game and order search params against known games', () => {
    expect(parseLoreParams(new URLSearchParams('game=hsr&order=old'), games)).toEqual({
      game: 'hsr',
      order: 'old',
    });
    expect(parseLoreParams(new URLSearchParams('game=unknown&order=weird'), games)).toEqual({
      game: null,
      order: 'new',
    });
    expect(parseLoreParams(new URLSearchParams(), games)).toEqual({
      game: null,
      order: 'new',
    });
  });
});
