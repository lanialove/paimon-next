import { expect, it } from 'vitest';
import { mockRepository } from '../data/mockRepository';
import {
  collectCharacters,
  collectGames,
  collectSpecialRoles,
  filterAndSortPlayers,
  getTitleTier,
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

  expect(collectSpecialRoles(players)).toEqual([
    'Архонт звёзд',
    'Архонт инея',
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
