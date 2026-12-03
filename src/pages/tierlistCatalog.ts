import type { CanonicalCharacter, CatalogMetadata, TierListEntry, TierListSummary } from '../data/types';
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

export function filterTierListSummaries(items: TierListSummary[], query: string, game: string, player: string) {
  const term = query.trim().toLocaleLowerCase('ru');
  return items.filter(item => {
    if (term && ![item.title, item.owner.name, ...item.games].join(' ').toLocaleLowerCase('ru').includes(term)) return false;
    if (game && !item.games.includes(game)) return false;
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
