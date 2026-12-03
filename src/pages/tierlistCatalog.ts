import type { CanonicalCharacter, CatalogMetadata, CharacterOwner, PlayerSummary, TierListEntry, TierListSummary } from '../data/types';
import { knownMetadata } from './characterCatalog';

export const TIER_ORDER = ['S', 'A', 'B', 'C', 'D'] as const;

export interface TierListFilters {
  query: string;
  game: string;
  region: string;
  element: string;
  gender: string;
  affiliation: string;
  availability: string;
  rarity: string;
}

export const EMPTY_TIERLIST_FILTERS: TierListFilters = {
  query: '', game: '', region: '', element: '', gender: '', affiliation: '', availability: '', rarity: '',
};

export interface TierListRow {
  tier: string;
  entries: TierListEntry[];
  total: number;
}

export function filterTierListSummaries(items: TierListSummary[], query: string, game: string | string[], player: string) {
  const term = query.trim().toLocaleLowerCase('ru');
  const games = Array.isArray(game) ? game.filter(Boolean) : game ? [game] : [];
  return items.filter(item => {
    if (term && ![item.title, item.owner.name, ...item.games].join(' ').toLocaleLowerCase('ru').includes(term)) return false;
    if (games.length && !games.some(selected => item.games.includes(selected))) return false;
    if (player && String(item.owner.id) !== player) return false;
    return true;
  });
}

export function filterTierListEntries(entries: TierListEntry[], filters: TierListFilters) {
  const term = filters.query.trim().toLocaleLowerCase('ru');
  return entries.filter(entry => {
    const character = entry.character;
    if (term) {
      const haystack = character ? [character.name, character.region.name, character.element.name,
        ...character.affiliations.map(item => item.name)].join(' ') : entry.characterId;
      if (!haystack.toLocaleLowerCase('ru').includes(term)) return false;
    }
    if (!character) return !filters.game && !filters.region && !filters.element && !filters.gender &&
      !filters.affiliation && !filters.availability && !filters.rarity;
    if (filters.game && character.game !== filters.game) return false;
    if (filters.region && character.region.id !== filters.region) return false;
    if (filters.element && character.element.id !== filters.element) return false;
    if (filters.gender && character.gender.id !== filters.gender) return false;
    if (filters.affiliation && !character.affiliations.some(item => item.id === filters.affiliation)) return false;
    if (filters.availability && character.availability !== filters.availability) return false;
    if (filters.rarity && String(character.rarity ?? '') !== filters.rarity) return false;
    return true;
  });
}

export function groupTierListEntries(entries: TierListEntry[], filters: TierListFilters): TierListRow[] {
  const visible = filterTierListEntries(entries.filter(entry => entry.tier !== 'UNRANKED'), filters);
  return TIER_ORDER.map(tier => {
    const total = entries.filter(entry => entry.tier === tier).length;
    return { tier, entries: visible.filter(entry => entry.tier === tier), total };
  }).filter(row => row.total > 0 && (row.entries.length > 0 || !hasTierListFilters(filters)));
}

export function hasTierListFilters(filters: TierListFilters) {
  return Object.values(filters).some(value => Boolean(value.trim()));
}

export function collectTierListMetadata(
  entries: TierListEntry[],
  key: 'region' | 'element' | 'gender',
): CatalogMetadata[] {
  const values = new Map<string, CatalogMetadata>();
  for (const character of entries.map(entry => entry.character).filter((item): item is CanonicalCharacter => !!item)) {
    const value = knownMetadata(character[key]);
    if (value) values.set(value.id, value);
  }
  return [...values.values()].sort((left, right) => left.name.localeCompare(right.name, 'ru'));
}

export function collectTierListAffiliations(entries: TierListEntry[]) {
  const values = new Map<string, CatalogMetadata>();
  for (const character of entries.map(entry => entry.character).filter((item): item is CanonicalCharacter => !!item)) {
    for (const affiliation of character.affiliations) values.set(affiliation.id, affiliation);
  }
  return [...values.values()].sort((left, right) => left.name.localeCompare(right.name, 'ru'));
}

export function formatRelativeTierListDate(isoDate: string, now = new Date()): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime()) || Number.isNaN(now.getTime())) return '';

  const startOfDay = (value: Date) => Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const diffDays = Math.floor((startOfDay(now) - startOfDay(date)) / 86_400_000);

  if (diffDays <= 0) return 'сегодня';
  if (diffDays === 1) return 'вчера';
  if (diffDays <= 13) return 'на прошлой неделе';
  if (diffDays <= 30) return 'в этом месяце';
  return 'давно';
}

export function extractOwnerSlug(href?: string): string | undefined {
  if (!href) return undefined;
  const clean = href.split(/[?#]/, 1)[0];
  const segment = clean.split('/').filter(Boolean).pop();
  return segment ? segment.toLocaleLowerCase('ru') : undefined;
}

export function buildOwnerAvatarLookup(players: PlayerSummary[]) {
  const bySlug = new Map<string, string>();
  const byName = new Map<string, string>();
  for (const player of players) {
    if (!player.avatar) continue;
    if (player.slug) bySlug.set(player.slug.toLocaleLowerCase('ru'), player.avatar);
    byName.set(player.name.trim().toLocaleLowerCase('ru'), player.avatar);
  }
  return (owner: CharacterOwner): string | undefined => {
    const slug = extractOwnerSlug(owner.href);
    return (slug ? bySlug.get(slug) : undefined) ?? byName.get(owner.name.trim().toLocaleLowerCase('ru'));
  };
}
