import { describe, expect, it } from 'vitest';
import {
  buildGalleryTaxonomy,
  getAvailableCharacters,
  getEffectiveGames,
  getGameChoices,
  mediaItemMatches,
  normalizeCatalogToken,
  normalizeGalleryQuery,
  resolveCharacterTagNames,
} from '../data/galleryCatalog';
import type { MediaItem } from '../data/types';
import { formatGalleryDateChip, formatGalleryDateSummary } from './GalleryFilters';

const sampleTaxonomy = buildGalleryTaxonomy(
  [
    { id: 'furina', name: 'Фурина', game: 'genshin', image: '/furina.webp' },
    { id: 'yae_miko', name: 'Яэ Мико', game: 'genshin', image: '/yae.webp' },
    { id: 'hsr-1408', name: 'Фаенон', game: 'hsr', image: '/phainon.webp' },
    { id: 'hsr-1013', name: 'Герта', game: 'hsr', image: '/herta.webp' },
    { id: 'zzz-1171', name: 'Бёрнис', game: 'zzz', image: '/burnice.webp' },
  ],
  [
    { id: 1, name: 'фурина', aliases: ['фокалорс'], characterIds: ['furina'] },
    { id: 2, name: 'фаенон', aliases: [], characterIds: ['hsr-1408'] },
    { id: 3, name: 'яэмико', aliases: [], characterIds: [] },
    { id: 4, name: 'бернис', aliases: [], characterIds: [] },
    { id: 5, name: 'мем', aliases: [], characterIds: [] },
    { id: 6, name: 'концерт', aliases: [], characterIds: [] },
    { id: 7, name: 'genshin', aliases: [], characterIds: [] },
  ],
  [
    { code: 'genshin', name: 'Genshin Impact' },
    { code: 'hsr', name: 'Honkai: Star Rail' },
    { code: 'zzz', name: 'Zenless Zone Zero' },
  ],
);

describe('galleryCatalog and game-character coupling', () => {
  it('links spaceless and ё/е tags to canonical characters and keeps general tags separate', () => {
    expect(normalizeCatalogToken('Бёрнис')).toBe('бернис');
    expect(normalizeCatalogToken('Яэ Мико')).toBe('яэмико');
    expect(resolveCharacterTagNames(['yae_miko', 'zzz-1171'], sampleTaxonomy)).toEqual(['яэмико', 'бернис']);
    expect(sampleTaxonomy.generalTags).toEqual(['концерт', 'мем']);
  });

  it('restricts character options to the selected game so Furina cannot be chosen under HSR', () => {
    const hsrOnly = getAvailableCharacters(sampleTaxonomy, ['hsr']);
    expect(hsrOnly.map(c => c.name)).toEqual(['Герта', 'Фаенон']);
    expect(hsrOnly.some(c => c.id === 'furina')).toBe(false);

    const all = getAvailableCharacters(sampleTaxonomy, []);
    expect(all).toHaveLength(5);
  });

  it('reflects selected character games in the game filter and disables conflicting games', () => {
    expect(getEffectiveGames([], ['furina'], sampleTaxonomy)).toEqual(['genshin']);
    expect(getEffectiveGames([], ['furina', 'hsr-1408'], sampleTaxonomy)).toEqual(['genshin', 'hsr']);

    const choices = getGameChoices(sampleTaxonomy, [], ['furina']);
    expect(choices).toEqual([
      { code: 'genshin', name: 'Genshin Impact', selected: true, lockedByCharacters: true, disabled: true },
      { code: 'hsr', name: 'Honkai: Star Rail', selected: false, lockedByCharacters: false, disabled: true },
      { code: 'zzz', name: 'Zenless Zone Zero', selected: false, lockedByCharacters: false, disabled: true },
    ]);
  });

  it('applies OR within characters/tags and AND across categories', () => {
    const items: MediaItem[] = [
      { id: '1', kind: 'photo', image: '/1', alt: '1', tags: ['фурина', 'мем'], publishedAt: '2026-12-01', gameCodes: ['genshin'] },
      { id: '2', kind: 'photo', image: '/2', alt: '2', tags: ['фаенон'], publishedAt: '2026-12-02', gameCodes: ['hsr'] },
      { id: '3', kind: 'video', image: '/3', alt: '3', tags: ['бернис', 'мем'], publishedAt: '2026-12-03', gameCodes: [] },
    ];

    const orChars = normalizeGalleryQuery({ characters: ['furina', 'hsr-1408'], sort: 'newest' });
    expect(items.filter(item => mediaItemMatches(item, orChars, sampleTaxonomy)).map(i => i.id)).toEqual(['1', '2']);

    const charsAndTag = normalizeGalleryQuery({ characters: ['furina', 'hsr-1408'], tags: ['мем'], sort: 'newest' });
    expect(items.filter(item => mediaItemMatches(item, charsAndTag, sampleTaxonomy)).map(i => i.id)).toEqual(['1']);

    const zzzByGame = normalizeGalleryQuery({ games: ['zzz'], sort: 'newest' });
    expect(items.filter(item => mediaItemMatches(item, zzzByGame, sampleTaxonomy)).map(i => i.id)).toEqual([]);
    expect(mediaItemMatches({ ...items[2], gameCodes: ['zzz'] }, zzzByGame, sampleTaxonomy)).toBe(true);
  });

  it('formats date chips and summaries without middle dots', () => {
    expect(formatGalleryDateChip('', '')).toBe('Дата');
    expect(formatGalleryDateChip('2026-12-02', '2026-12-02')).toBe('2 дек');
    expect(formatGalleryDateChip('2026-12-01', '2026-12-03')).toBe('1–3 дек');
    expect(formatGalleryDateSummary('2026-12-01', '2026-12-03')).toBe('1 декабря — 3 декабря 2026');
  });
});
