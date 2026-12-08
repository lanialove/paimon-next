import type { CanonicalCharacter, CatalogMetadata, CharacterAvailability } from '../data/types';

export const CHARACTER_GAMES: Record<string, string> = {
  genshin: 'Genshin Impact',
  hsr: 'Honkai: Star Rail',
  starrail: 'Honkai: Star Rail',
  zzz: 'Zenless Zone Zero',
  zenless: 'Zenless Zone Zero',
  hi3: 'Honkai Impact 3rd',
};

export const CHARACTER_GAME_ORDER = ['genshin', 'hsr', 'zzz', 'hi3'];

export const AVAILABILITY_LABELS: Record<CharacterAvailability, string> = {
  playable: 'Игровой',
  upcoming: 'Скоро',
  npc: 'NPC',
};

export interface CharacterCatalogFilters {
  query: string;
  game: string | string[];
  availability: string;
  region: string;
  element: string | string[];
}

const MONTHS_RU = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

export function characterGameName(code: string) {
  return CHARACTER_GAMES[code] ?? code;
}

export function characterBirthday(character: Pick<CanonicalCharacter, 'birthDay' | 'birthMonth'>) {
  if (!character.birthDay || !character.birthMonth) return undefined;
  return `${character.birthDay} ${MONTHS_RU[character.birthMonth - 1] ?? ''}`.trim();
}

export function knownMetadata(metadata?: CatalogMetadata) {
  if (!metadata || metadata.id === 'unknown' || metadata.name.toLocaleLowerCase('ru') === 'неизвестно') return undefined;
  return metadata;
}

export function collectCharacterMetadata(characters: CanonicalCharacter[], key: 'region' | 'element') {
  const options = new Map<string, CatalogMetadata>();
  for (const character of characters) {
    const value = knownMetadata(character[key]);
    if (value) options.set(value.id, value);
  }
  return [...options.values()].sort((left, right) => left.name.localeCompare(right.name, 'ru'));
}

export function filterCanonicalCharacters(
  characters: CanonicalCharacter[],
  filters: CharacterCatalogFilters,
) {
  const term = filters.query.trim().toLocaleLowerCase('ru');
  const selectedGames = Array.isArray(filters.game)
    ? filters.game.filter(Boolean)
    : filters.game ? [filters.game] : [];
  const selectedElements = Array.isArray(filters.element)
    ? filters.element.filter(Boolean)
    : filters.element ? [filters.element] : [];
  return characters.filter(character => {
    if (term && ![character.name, characterGameName(character.game), character.region.name,
      character.element.name, ...character.affiliations.map(item => item.name)]
      .join(' ').toLocaleLowerCase('ru').includes(term)) return false;
    if (selectedGames.length && !selectedGames.includes(character.game)) return false;
    if (filters.availability && character.availability !== filters.availability) return false;
    if (filters.region && character.region.id !== filters.region) return false;
    if (selectedElements.length && !selectedElements.includes(character.element.id)) return false;
    return true;
  }).sort((left, right) => left.name.localeCompare(right.name, 'ru') || left.id.localeCompare(right.id));
}

export type CharacterSort = 'name-asc' | 'name-desc' | 'linked' | 'rarity';

export function normalizeCharacterSort(value: string | null): CharacterSort {
  return value === 'name-desc' || value === 'linked' || value === 'rarity' ? value : 'name-asc';
}

export function selectCanonicalCharacters(
  characters: CanonicalCharacter[],
  filters: CharacterCatalogFilters,
  linkedIds: ReadonlySet<string>,
  showAll = true,
  sort: CharacterSort = 'name-asc',
) {
  const filtered = filterCanonicalCharacters(characters, filters)
    .filter(character => showAll || linkedIds.has(character.id));
  if (sort === 'name-desc') {
    return [...filtered].sort((left, right) => right.name.localeCompare(left.name, 'ru') || left.id.localeCompare(right.id));
  }
  if (sort === 'linked') {
    return [...filtered].sort((left, right) => Number(linkedIds.has(right.id)) - Number(linkedIds.has(left.id)) ||
      left.name.localeCompare(right.name, 'ru') || left.id.localeCompare(right.id));
  }
  if (sort === 'rarity') {
    return [...filtered].sort((left, right) => (right.rarity ?? -1) - (left.rarity ?? -1) ||
      left.name.localeCompare(right.name, 'ru') || left.id.localeCompare(right.id));
  }
  return filtered;
}

export function groupCanonicalCharacters(characters: CanonicalCharacter[]) {
  const games = [...new Set(characters.map(character => character.game))]
    .sort((left, right) => {
      const leftIndex = CHARACTER_GAME_ORDER.indexOf(left);
      const rightIndex = CHARACTER_GAME_ORDER.indexOf(right);
      return (leftIndex < 0 ? CHARACTER_GAME_ORDER.length : leftIndex) -
        (rightIndex < 0 ? CHARACTER_GAME_ORDER.length : rightIndex) ||
        characterGameName(left).localeCompare(characterGameName(right), 'ru');
    });
  return games.map(game => ({ game, characters: characters.filter(character => character.game === game) }));
}
