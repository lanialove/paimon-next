import type { PlayerCharacter, PlayerSummary } from '../data/types';

export type TitleTier = 'archon' | 'elder' | 'traveler';
export type PlayerSort = 'name-asc' | 'name-desc' | 'role' | 'characters';

export interface PlayersCatalogFilters {
  query: string;
  role: string;
  game: string;
  character: string;
  sort: PlayerSort;
}

export function getTitleTier(role?: string): TitleTier {
  const normalized = role?.trim() ?? '';
  if (!normalized) return 'traveler';
  if (/^архонт(?:\s|$)/i.test(normalized)) return 'archon';
  if (/^(зам\.|старейшина|хранитель)/i.test(normalized)) return 'elder';
  return 'traveler';
}

export function getTitleRank(role?: string): number {
  const normalized = role?.trim();
  if (!normalized) return 3;
  const tier = getTitleTier(normalized);
  if (tier === 'archon') return 0;
  if (tier === 'elder') return 1;
  return 2;
}

export function normalizePlayerSort(value: string | null): PlayerSort {
  if (value === 'name-desc' || value === 'role' || value === 'characters') return value;
  return 'name-asc';
}

export function collectSpecialRoles(players: PlayerSummary[]): string[] {
  const roles = new Set<string>();
  for (const player of players) {
    if (player.role && getTitleTier(player.role) !== 'traveler') {
      roles.add(player.role);
    }
  }
  return [...roles].sort((a, b) => a.localeCompare(b, 'ru'));
}

export function collectGames(players: PlayerSummary[]): string[] {
  const games = new Set<string>();
  for (const player of players) {
    for (const game of player.games ?? []) {
      games.add(game);
    }
  }
  return [...games].sort((a, b) => a.localeCompare(b, 'ru'));
}

export function collectCharacters(players: PlayerSummary[]): PlayerCharacter[] {
  const byName = new Map<string, PlayerCharacter>();
  for (const player of players) {
    for (const character of player.characters) {
      if (!byName.has(character.name)) {
        byName.set(character.name, character);
      }
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

export function filterAndSortPlayers(
  players: PlayerSummary[],
  filters: PlayersCatalogFilters,
): PlayerSummary[] {
  const term = filters.query.trim().replace(/^@/, '').toLocaleLowerCase('ru');

  const filtered = players.filter(player => {
    if (term) {
      const haystack = [
        player.name,
        player.role ?? '',
        ...(player.games ?? []),
        ...player.characters.map(character => character.name),
      ]
        .join(' ')
        .toLocaleLowerCase('ru');
      if (!haystack.includes(term)) return false;
    }

    if (filters.role === 'special') {
      if (!player.role || getTitleTier(player.role) === 'traveler') return false;
    } else if (filters.role === 'none') {
      if (player.role) return false;
    } else if (filters.role) {
      if (player.role !== filters.role) return false;
    }

    if (filters.game && !(player.games ?? []).includes(filters.game)) {
      return false;
    }

    if (filters.character === 'with') {
      if (player.characters.length === 0) return false;
    } else if (filters.character === 'without') {
      if (player.characters.length > 0) return false;
    } else if (filters.character) {
      if (!player.characters.some(character => character.name === filters.character)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filters.sort === 'name-desc') return b.name.localeCompare(a.name, 'ru');
    if (filters.sort === 'role') {
      const rankDiff = getTitleRank(a.role) - getTitleRank(b.role);
      if (rankDiff !== 0) return rankDiff;
    }
    if (filters.sort === 'characters') {
      const charDiff = b.characters.length - a.characters.length;
      if (charDiff !== 0) return charDiff;
    }
    return a.name.localeCompare(b.name, 'ru');
  });
}
