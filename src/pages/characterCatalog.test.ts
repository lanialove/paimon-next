import { describe, expect, it } from 'vitest';
import type { CanonicalCharacter } from '../data/types';
import {
  characterBirthday,
  characterGameName,
  collectCharacterMetadata,
  filterCanonicalCharacters,
  groupCanonicalCharacters,
  normalizeCharacterSort,
  selectCanonicalCharacters,
  knownMetadata,
} from './characterCatalog';

function character(id: string, overrides: Partial<CanonicalCharacter> = {}): CanonicalCharacter {
  return {
    id, name: id, game: 'genshin', image: `/${id}.webp`, availability: 'playable',
    region: { id: 'mondstadt', name: 'Мондштадт' },
    element: { id: 'anemo', name: 'Анемо' },
    gender: { id: 'female', name: 'Женский' },
    affiliations: [], ...overrides,
  };
}

describe('characterCatalog', () => {
  it('formats public game names and birthdays without inventing unknown data', () => {
    expect(characterGameName('hsr')).toBe('Honkai: Star Rail');
    expect(characterBirthday(character('hero', { birthDay: 3, birthMonth: 12 }))).toBe('3 декабря');
    expect(characterBirthday(character('unknown'))).toBeUndefined();
    expect(knownMetadata({ id: 'unknown', name: 'Неизвестно' })).toBeUndefined();
  });

  it('combines search with game, availability, region and element filters', () => {
    const items = [
      character('furina', { name: 'Фурина', birthDay: 13, birthMonth: 10 }),
      character('capitano', { name: 'Капитано', availability: 'npc', region: { id: 'snezhnaya', name: 'Снежная' }, element: { id: 'cryo', name: 'Крио' } }),
      character('robin', { name: 'Робин', game: 'hsr', region: { id: 'penacony', name: 'Пенакония' }, element: { id: 'physical', name: 'Физический' } }),
    ];
    const filters = { query: 'кап', game: 'genshin', availability: 'npc', region: 'snezhnaya', element: 'cryo' };
    expect(filterCanonicalCharacters(items, filters).map(item => item.id)).toEqual(['capitano']);
    expect(filterCanonicalCharacters(items, { ...filters, query: '', availability: '', region: '', element: '' })).toHaveLength(2);
    expect(filterCanonicalCharacters(items, { query: 'робин', game: '', availability: '', region: '', element: '' }).map(item => item.id)).toEqual(['robin']);
    expect(filterCanonicalCharacters(items, { query: '', game: '', availability: '', region: '', element: ['anemo', 'cryo'] }).map(item => item.id)).toEqual(['capitano', 'furina']);
    expect(filterCanonicalCharacters(items, { query: '', game: ['genshin', 'hsr'], availability: '', region: '', element: '' }).map(item => item.id)).toEqual(['capitano', 'robin', 'furina']);
  });

  it('shows all characters in alphabetical order by default and filters to linked ones on request', () => {
    const items = [
      character('unowned', { name: 'Ааа' }),
      character('linked-late', { name: 'Яяя', game: 'hsr' }),
      character('linked-first', { name: 'Ббб' }),
    ];
    const filters = { query: '', game: '', availability: '', region: '', element: '' };
    const linked = new Set(['linked-late', 'linked-first']);

    expect(selectCanonicalCharacters(items, filters, linked).map(item => item.id)).toEqual(['unowned', 'linked-first', 'linked-late']);
    expect(selectCanonicalCharacters(items, filters, linked, false).map(item => item.id)).toEqual(['linked-first', 'linked-late']);
    expect(selectCanonicalCharacters(items, filters, linked, true).map(item => item.id)).toEqual(['unowned', 'linked-first', 'linked-late']);
    expect(selectCanonicalCharacters(items, filters, linked, true, 'name-desc').map(item => item.id)).toEqual(['linked-late', 'linked-first', 'unowned']);
    expect(selectCanonicalCharacters(items, filters, linked, true, 'linked').map(item => item.id)).toEqual(['linked-first', 'linked-late', 'unowned']);
    expect(selectCanonicalCharacters([
      character('four', { name: 'Ааа', rarity: 4 }),
      character('five', { name: 'Ббб', rarity: 5 }),
      character('none', { name: 'Ввв' }),
    ], filters, linked, true, 'rarity').map(item => item.id)).toEqual(['five', 'four', 'none']);
    expect(normalizeCharacterSort('unknown')).toBe('name-asc');
    expect(normalizeCharacterSort('rarity')).toBe('rarity');
  });

  it('groups results in the calendar game order', () => {
    const items = [
      character('robin', { game: 'hsr' }),
      character('zzz-hero', { game: 'zzz' }),
      character('furina', { game: 'genshin' }),
    ];
    expect(groupCanonicalCharacters(items).map(section => section.game)).toEqual(['genshin', 'hsr', 'zzz']);
  });

  it('collects only known sorted metadata', () => {
    const items = [
      character('b', { region: { id: 'unknown', name: 'Неизвестно' } }),
      character('a', { region: { id: 'liyue', name: 'Ли Юэ' } }),
      character('c', { region: { id: 'mondstadt', name: 'Мондштадт' } }),
    ];
    expect(collectCharacterMetadata(items, 'region').map(item => item.id)).toEqual(['liyue', 'mondstadt']);
  });
});
