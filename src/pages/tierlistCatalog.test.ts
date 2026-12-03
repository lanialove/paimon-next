import { describe, expect, it } from 'vitest';
import type { CanonicalCharacter, TierListEntry, TierListSummary } from '../data/types';
import { EMPTY_TIERLIST_FILTERS, filterTierListEntries, filterTierListSummaries, groupTierListEntries } from './tierlistCatalog';
import { safeTierListFilename } from './tierlistExport';

function character(id: string, overrides: Partial<CanonicalCharacter> = {}): CanonicalCharacter {
  return {
    id, name: id, game: 'genshin', image: `/${id}.webp`, availability: 'playable', rarity: 5,
    region: { id: 'mondstadt', name: 'Мондштадт' }, element: { id: 'anemo', name: 'Анемо' },
    gender: { id: 'female', name: 'Женский' }, affiliations: [], ...overrides,
  };
}

function entry(id: string, tier: string, overrides: Partial<CanonicalCharacter> = {}): TierListEntry {
  return { characterId: id, tier, position: 0, character: character(id, overrides) };
}

function summary(id: number, overrides: Partial<TierListSummary> = {}): TierListSummary {
  return {
    id, title: `List ${id}`, owner: { id, name: `Player ${id}`, href: `/users/${id}` },
    games: ['Genshin Impact'], rankedCount: 1, totalCount: 2, updatedAt: '2026-12-03T00:00:00',
    href: `/tierlists/${id}`, previewRows: [], ...overrides,
  };
}

describe('tierlistCatalog', () => {
  it('filters public lists by title, owner and game together', () => {
    const items = [
      summary(1, { title: 'Любимые герои', owner: { id: 10, name: 'Лира', href: '/users/10' } }),
      summary(2, { title: 'HSR', games: ['Honkai: Star Rail'] }),
    ];
    expect(filterTierListSummaries(items, 'любимые', 'Genshin Impact', '10').map(item => item.id)).toEqual([1]);
    expect(filterTierListSummaries(items, '', 'Honkai: Star Rail', '').map(item => item.id)).toEqual([2]);
  });

  it('filters ranked cards by all public metadata and hides empty rows', () => {
    const entries = [
      entry('furina', 'S'),
      entry('capitano', 'A', { name: 'Капитано', availability: 'npc', rarity: undefined,
        region: { id: 'snezhnaya', name: 'Снежная' }, element: { id: 'cryo', name: 'Крио' },
        affiliations: [{ id: 'fatui', name: 'Фатуи' }] }),
      entry('robin', 'B', { game: 'hsr' }),
    ];
    const filters = { ...EMPTY_TIERLIST_FILTERS, query: 'кап', region: 'snezhnaya', element: 'cryo', affiliation: 'fatui', availability: 'npc' };
    expect(filterTierListEntries(entries, filters).map(item => item.characterId)).toEqual(['capitano']);
    expect(groupTierListEntries(entries, filters).map(row => row.tier)).toEqual(['A']);
    expect(groupTierListEntries(entries, EMPTY_TIERLIST_FILTERS).map(row => row.tier)).toEqual(['S', 'A', 'B']);
  });

  it('does not lose cards with unresolved catalog records during plain text search', () => {
    const unresolved: TierListEntry = { characterId: 'old-hero', tier: 'S', position: 0 };
    expect(filterTierListEntries([unresolved], { ...EMPTY_TIERLIST_FILTERS, query: 'old' })).toHaveLength(1);
    expect(filterTierListEntries([unresolved], { ...EMPTY_TIERLIST_FILTERS, game: 'genshin' })).toHaveLength(0);
  });

  it('creates safe portable PNG filenames', () => {
    expect(safeTierListFilename('  Мои: герои / S?  ')).toBe('Мои герои  S');
    expect(safeTierListFilename('???')).toBe('tierlist');
  });
});
