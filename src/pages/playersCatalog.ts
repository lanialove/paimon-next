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

const CYRILLIC_LETTERS = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';

export function sectionLetter(name: string): string | null {
  const first = Array.from(name.trim())[0];
  if (!first) return null;
  const upper = first.toLocaleUpperCase('ru');
  if (!/^\p{L}$/u.test(upper)) return null;
  return upper;
}

function sectionOrder(letter: string | null): number {
  if (!letter) return 10_000;
  const cyrillic = CYRILLIC_LETTERS.indexOf(letter);
  if (cyrillic >= 0) return cyrillic;
  if (letter >= 'A' && letter <= 'Z') return 100 + letter.charCodeAt(0) - 65;
  return 300 + (letter.codePointAt(0) ?? 0);
}

export function comparePlayerNames(left: string, right: string): number {
  const bySection = sectionOrder(sectionLetter(left)) - sectionOrder(sectionLetter(right));
  if (bySection !== 0) return bySection;
  return left.localeCompare(right, 'ru', { sensitivity: 'variant' });
}

function compareSlugs(left: string, right: string): number {
  return left.localeCompare(right, 'en');
}

export function comparePlayers(left: PlayerSummary, right: PlayerSummary, sort: PlayerSort): number {
  if (sort === 'role') {
    const byRank = getTitleRank(left.role) - getTitleRank(right.role);
    if (byRank !== 0) return byRank;
  } else if (sort === 'characters') {
    const byCount = right.characters.length - left.characters.length;
    if (byCount !== 0) return byCount;
  } else if (sort === 'name-desc') {
    const byName = comparePlayerNames(right.name, left.name);
    if (byName !== 0) return byName;
    return compareSlugs(right.slug, left.slug);
  }
  const byName = comparePlayerNames(left.name, right.name);
  if (byName !== 0) return byName;
  return compareSlugs(left.slug, right.slug);
}

export interface PlayerCatalogGroup {
  title: string;
  players: PlayerSummary[];
}

const ROLE_GROUP_TITLES = ['Архонты', 'Старшие титулы', 'Путники', 'Без титула'] as const;

export function groupPlayers(players: PlayerSummary[], filters: PlayersCatalogFilters): PlayerCatalogGroup[] {
  if (filters.query.trim() || filters.sort === 'characters') {
    return [{ title: '', players }];
  }
  if (filters.sort === 'role') {
    return ROLE_GROUP_TITLES.map((title, rank) => ({
      title,
      players: players.filter(player => getTitleRank(player.role) === rank),
    })).filter(group => group.players.length > 0);
  }
  const groups: PlayerCatalogGroup[] = [];
  for (const player of players) {
    const title = sectionLetter(player.name) ?? '';
    const current = groups[groups.length - 1];
    if (current && current.title === title) current.players.push(player);
    else groups.push({ title, players: [player] });
  }
  return groups;
}

export function playerCatalogLine(player: PlayerSummary, query: string): { text: string; titled: boolean } {
  const term = query.trim().replace(/^@/, '').toLocaleLowerCase('ru');
  const special = player.role && getTitleTier(player.role) !== 'traveler' ? player.role : '';
  const matched = term
    ? player.characters.find(character => character.name.toLocaleLowerCase('ru').includes(term))
    : undefined;
  const character = matched?.name ?? player.characters.find(item => item.primary)?.name ?? '';
  return {
    text: [character, special].filter(Boolean).join(' · '),
    titled: Boolean(special),
  };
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

  return [...filtered].sort((left, right) => comparePlayers(left, right, filters.sort));
}
