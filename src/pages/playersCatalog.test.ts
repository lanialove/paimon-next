import { expect, it } from 'vitest';
import { mockRepository } from '../data/mockRepository';
import type { PlayerSummary } from '../data/types';
import {
  collectCharacters,
  collectGames,
  collectRoles,
  filterAndSortPlayers,
  filterPlayersByGames,
  getTitleTier,
  groupPlayers,
  playerCatalogLine,
  sectionLetter,
} from './playersCatalog';

it('classifies community title tiers correctly', () => {
  expect(getTitleTier('Архонт звёзд')).toBe('archon');
  expect(getTitleTier('Архонт инея')).toBe('archon');
  expect(getTitleTier('Зам. Архонта')).toBe('elder');
  expect(getTitleTier('Старейшина')).toBe('elder');
  expect(getTitleTier('Хранитель путей')).toBe('elder');
  expect(getTitleTier('Путник')).toBe('traveler');
  expect(getTitleTier(undefined)).toBe('traveler');
});

it('filters players by search query, title, game, specific character, and sort order', async () => {
  const players = await mockRepository.listPlayers();

  expect(collectRoles(players)).toEqual([
    'Архонт звёзд',
    'Архонт инея',
    'Путник',
    'Хранитель путей',
  ]);
  expect(collectGames(players)).toEqual([
    'Genshin Impact',
    'Honkai: Star Rail',
    'Wuthering Waves',
  ]);
  expect(collectCharacters(players).map(character => character.name)).toEqual([
    'Кастория',
    'Николь',
    'Царица',
    'Яэ Мико',
  ]);

  const byCharacterSearch = filterAndSortPlayers(players, {
    query: 'Яэ Мико',
    role: '',
    game: '',
    character: '',
    sort: 'name-asc',
  });
  expect(byCharacterSearch.map(player => player.slug)).toEqual(['nova']);

  const bySpecificCharacterFilter = filterAndSortPlayers(players, {
    query: '',
    role: '',
    game: '',
    character: 'Царица',
    sort: 'name-asc',
  });
  expect(bySpecificCharacterFilter.map(player => player.name)).toEqual(['Нова', 'Север']);

  const byGame = filterAndSortPlayers(players, {
    query: '',
    role: '',
    game: 'Honkai: Star Rail',
    character: '',
    sort: 'name-asc',
  });
  expect(byGame.map(player => player.name)).toEqual(['Вега', 'Нова', 'Эхо']);

  const byMultipleGames = filterAndSortPlayers(players, {
    query: '',
    role: '',
    games: ['Honkai: Star Rail', 'Wuthering Waves'],
    character: '',
    sort: 'name-asc',
  });
  expect(byMultipleGames.map(player => player.name)).toEqual(['Вега', 'Нова', 'Эхо']);
  expect(filterPlayersByGames(players, ['Genshin Impact']).map(player => player.slug)).toEqual([
    'vega', 'nova', 'north',
  ]);

  const specialWithChars = filterAndSortPlayers(players, {
    query: '',
    role: 'special',
    game: 'Genshin Impact',
    character: 'with',
    sort: 'role',
  });
  expect(specialWithChars.map(player => player.name)).toEqual([
    'Вега',
    'Север',
  ]);

  const sortedByCharacters = filterAndSortPlayers(players, {
    query: '',
    role: '',
    game: '',
    character: 'with',
    sort: 'characters',
  });
  expect(sortedByCharacters[0]?.slug).toBe('nova');

  const untitled = filterAndSortPlayers(players, {
    query: '',
    role: 'none',
    game: '',
    character: 'without',
    sort: 'name-asc',
  });
  expect(untitled.map(player => player.slug)).toEqual(['lyra']);
});

function person(partial: Partial<PlayerSummary> & Pick<PlayerSummary, 'slug' | 'name'>): PlayerSummary {
  return { characters: [], ...partial };
}

it('sorts names with cyrillic before latin, ё after е, and slug as the tie breaker', () => {
  const players = [
    person({ slug: 'mira-b', name: 'Мира' }),
    person({ slug: 'anna', name: 'Anna' }),
    person({ slug: 'yolka', name: 'Ёлка' }),
    person({ slug: 'eva', name: 'Ева' }),
    person({ slug: 'mira-a', name: 'Мира' }),
    person({ slug: 'yana', name: 'Яна' }),
    person({ slug: 'elena', name: 'Елена' }),
    person({ slug: 'zhanna', name: 'Жанна' }),
  ];
  const filters = { query: '', role: '', game: '', character: '', sort: 'name-asc' as const };
  expect(sectionLetter('ёлка')).toBe('Ё');
  expect(filterAndSortPlayers(players, filters).map(player => player.slug)).toEqual([
    'eva', 'elena', 'yolka', 'zhanna', 'mira-a', 'mira-b', 'yana', 'anna',
  ]);
  expect(filterAndSortPlayers(players, { ...filters, sort: 'name-desc' }).map(player => player.slug)).toEqual([
    'anna', 'yana', 'mira-b', 'mira-a', 'zhanna', 'yolka', 'elena', 'eva',
  ]);
  const sorted = filterAndSortPlayers(players, filters);
  expect(groupPlayers(sorted, filters)).toEqual([{ title: '', players: sorted }]);
});

it('groups titles and sorts equal character counts by name, then slug', () => {
  const players = [
    person({ slug: 'plain-b', name: 'Борис', role: undefined, characters: [{ name: 'Аяка' }, { name: 'Кэ Цин' }] }),
    person({ slug: 'plain-a', name: 'Борис', characters: [{ name: 'Аяка' }, { name: 'Кэ Цин' }] }),
    person({ slug: 'archon', name: 'Вега', role: 'Архонт звёзд', characters: [{ name: 'Николь', primary: true }] }),
    person({ slug: 'elder', name: 'Эхо', role: 'Хранитель путей' }),
    person({ slug: 'walker', name: 'Искра', role: 'Путник' }),
    person({ slug: 'none', name: 'Лира' }),
  ];
  const byRole = filterAndSortPlayers(players, { query: '', role: '', game: '', character: '', sort: 'role' });
  expect(groupPlayers(byRole, { query: '', role: '', game: '', character: '', sort: 'role' }).map(group => ({
    title: group.title,
    slugs: group.players.map(player => player.slug),
  }))).toEqual([
    { title: 'Архонты', slugs: ['archon'] },
    { title: 'Старшие титулы', slugs: ['elder'] },
    { title: 'Другие титулы', slugs: ['walker'] },
    { title: 'Без титула', slugs: ['plain-a', 'plain-b', 'none'] },
  ]);

  const byCharacters = filterAndSortPlayers(players, { query: '', role: '', game: '', character: '', sort: 'characters' });
  expect(byCharacters.map(player => player.slug)).toEqual(['plain-a', 'plain-b', 'archon', 'walker', 'none', 'elder']);
  expect(groupPlayers(byCharacters, { query: '', role: '', game: '', character: '', sort: 'characters' }).map(group => group.title)).toEqual(['']);
});

it('finds a player by character name and names that character in the row', () => {
  const sever = person({
    slug: 'north',
    name: 'Север',
    role: 'Архонт инея',
    characters: [{ name: 'Царица', primary: true }],
  });
  const nova = person({
    slug: 'nova',
    name: 'Нова',
    role: 'Путник',
    characters: [{ name: 'Яэ Мико', primary: true }, { name: 'Царица' }],
  });
  const found = filterAndSortPlayers([nova, sever], {
    query: 'царица',
    role: '',
    game: '',
    character: '',
    sort: 'name-asc',
  });
  expect(found.map(player => player.slug)).toEqual(['nova', 'north']);
  expect(playerCatalogLine(nova, 'царица')).toEqual({ character: 'Царица', role: '', titled: false });
  expect(playerCatalogLine(sever, 'царица')).toEqual({ character: 'Царица', role: 'Архонт инея', titled: true });
  expect(playerCatalogLine(nova, '')).toEqual({ character: 'Яэ Мико', role: '', titled: false });
  expect(groupPlayers(found, {
    query: 'царица', role: '', game: '', character: '', sort: 'name-asc',
  })).toEqual([{ title: '', players: found }]);
});

it('keeps a single flat group for non-role sorts across a hundred synthetic profiles', () => {
  const cyrillic = ['Аня', 'Борис', 'Вера', 'Ева', 'Ева', 'Ёлка', 'Жанна', 'Илья', 'Мира', 'Мира', 'Яна'];
  const latin = ['Anna', 'Boris', 'Mira'];
  const players: PlayerSummary[] = [];
  for (let index = 0; index < 100; index += 1) {
    const base = index < 80 ? cyrillic[index % cyrillic.length] : latin[index % latin.length];
    const name = index % 17 === 0 ? 'Очень длинное прозвище участника сообщества' : base;
    players.push(person({
      slug: `player-${String(index).padStart(3, '0')}`,
      name,
      avatar: index % 3 === 0 ? undefined : '/assets/players/castorice.webp',
      role: index % 11 === 0 ? 'Архонт звёзд' : index % 7 === 0 ? 'Старейшина' : index % 5 === 0 ? undefined : 'Путник',
      characters: Array.from({ length: index % 6 }, (_, character) => ({
        name: character === 0 ? 'Царица' : `Герой ${character}`,
        primary: character === 0,
      })),
    }));
  }
  expect(players).toHaveLength(100);
  const filters = { query: '', role: '', game: '', character: '', sort: 'name-asc' as const };
  const sorted = filterAndSortPlayers(players, filters);
  expect(groupPlayers(sorted, filters)).toEqual([{ title: '', players: sorted }]);
  const duplicates = sorted.filter(player => player.name === 'Мира').map(player => player.slug);
  expect(duplicates).toEqual([...duplicates].sort((left, right) => left.localeCompare(right, 'en')));
  const byCharacter = filterAndSortPlayers(players, { ...filters, sort: 'characters' });
  for (let index = 1; index < byCharacter.length; index += 1) {
    const previous = byCharacter[index - 1];
    const current = byCharacter[index];
    expect(previous.characters.length).toBeGreaterThanOrEqual(current.characters.length);
  }
  const matched = filterAndSortPlayers(players, { ...filters, query: 'герой 2' });
  expect(matched.length).toBeGreaterThan(0);
  expect(matched.every(player => playerCatalogLine(player, 'герой 2').character.startsWith('Герой 2'))).toBe(true);
});
