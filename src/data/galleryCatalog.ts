import type { CatalogCharacter, GalleryQuery, GameInfo, MediaItem, MediaKind, TagInfo } from './types';

export const GALLERY_PAGE_SIZE = 24;

export const GAME_CODE_ORDER = [
  'genshin',
  'hsr',
  'zzz',
  'wuthering_waves',
  'hi3',
  'endfield',
] as const;

export const FALLBACK_GAMES: GameInfo[] = [
  { code: 'genshin', name: 'Genshin Impact' },
  { code: 'hsr', name: 'Honkai: Star Rail' },
  { code: 'zzz', name: 'Zenless Zone Zero' },
  { code: 'wuthering_waves', name: 'Wuthering Waves' },
  { code: 'hi3', name: 'Honkai Impact 3rd' },
  { code: 'endfield', name: 'Arknights: Endfield' },
];

const CYRILLIC_ALPHABET = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';

export function normalizeCatalogToken(value: string): string {
  return value
    .toLocaleLowerCase('ru')
    .replace(/[ёë]/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

function scriptBucket(label: string): number {
  const first = Array.from(label.trim())[0];
  if (!first) return 3;
  const upper = first.toLocaleUpperCase('ru');
  if (CYRILLIC_ALPHABET.includes(upper)) return 0;
  if (upper >= 'A' && upper <= 'Z') return 1;
  return 2;
}

export function compareCatalogLabels(left: string, right: string): number {
  const bucketDiff = scriptBucket(left) - scriptBucket(right);
  if (bucketDiff !== 0) return bucketDiff;
  return left.localeCompare(right, 'ru', { sensitivity: 'base' });
}

export function sortGames(games: GameInfo[]): GameInfo[] {
  const byCode = new Map<string, GameInfo>();
  for (const game of games) {
    if (game.code && game.name) byCode.set(game.code, game);
  }
  const ordered: GameInfo[] = [];
  for (const code of GAME_CODE_ORDER) {
    const found = byCode.get(code);
    if (found) {
      ordered.push(found);
      byCode.delete(code);
    }
  }
  const rest = [...byCode.values()].sort((a, b) => compareCatalogLabels(a.name, b.name));
  return [...ordered, ...rest];
}

export interface GalleryTaxonomy {
  games: GameInfo[];
  gameByCode: Map<string, GameInfo>;
  characters: CatalogCharacter[];
  characterById: Map<string, CatalogCharacter>;
  tagsByCharacterId: Map<string, string[]>;
  characterIdsByTagLower: Map<string, string[]>;
  generalTags: string[];
}

export function buildGalleryTaxonomy(
  rawCharacters: CatalogCharacter[],
  rawTags: TagInfo[],
  rawGames: GameInfo[],
): GalleryTaxonomy {
  const games = sortGames(rawGames.length ? rawGames : FALLBACK_GAMES);
  const gameByCode = new Map(games.map(game => [game.code, game]));
  const gameCodeSet = new Set(games.map(game => normalizeCatalogToken(game.code)));

  const characterById = new Map<string, CatalogCharacter>();
  const charactersByNorm = new Map<string, CatalogCharacter[]>();
  for (const character of rawCharacters) {
    if (!character.id || !character.name) continue;
    characterById.set(character.id, character);
    const norm = normalizeCatalogToken(character.name);
    if (norm) {
      const bucket = charactersByNorm.get(norm) ?? [];
      bucket.push(character);
      charactersByNorm.set(norm, bucket);
    }
  }

  const characters = [...characterById.values()].sort((a, b) => {
    const byName = compareCatalogLabels(a.name, b.name);
    if (byName !== 0) return byName;
    return a.id.localeCompare(b.id, 'en');
  });

  const tagsByCharacterId = new Map<string, Set<string>>();
  const characterIdsByTagLower = new Map<string, Set<string>>();
  const generalTagSet = new Map<string, string>();

  const linkTagToCharacter = (tagName: string, characterId: string) => {
    if (!characterById.has(characterId)) return false;
    let charTags = tagsByCharacterId.get(characterId);
    if (!charTags) {
      charTags = new Set();
      tagsByCharacterId.set(characterId, charTags);
    }
    charTags.add(tagName);

    const lower = tagName.toLocaleLowerCase('ru');
    let ids = characterIdsByTagLower.get(lower);
    if (!ids) {
      ids = new Set();
      characterIdsByTagLower.set(lower, ids);
    }
    ids.add(characterId);
    return true;
  };

  for (const tag of rawTags) {
    const name = tag.name?.trim();
    if (!name) continue;
    let linked = false;

    for (const id of tag.characterIds ?? []) {
      if (linkTagToCharacter(name, id)) linked = true;
    }

    if (!linked) {
      const normCandidates = [name, ...(tag.aliases ?? [])]
        .map(normalizeCatalogToken)
        .filter(Boolean);
      for (const norm of normCandidates) {
        const matchedChars = charactersByNorm.get(norm);
        if (matchedChars?.length) {
          for (const character of matchedChars) {
            if (linkTagToCharacter(name, character.id)) linked = true;
          }
        }
      }
    }

    if (!linked) {
      const norm = normalizeCatalogToken(name);
      if (!gameCodeSet.has(norm)) {
        const lower = name.toLocaleLowerCase('ru');
        if (!generalTagSet.has(lower)) generalTagSet.set(lower, name);
      }
    }
  }

  const generalTags = [...generalTagSet.values()].sort(compareCatalogLabels);

  return {
    games,
    gameByCode,
    characters,
    characterById,
    tagsByCharacterId: new Map([...tagsByCharacterId.entries()].map(([id, set]) => [id, [...set]])),
    characterIdsByTagLower: new Map([...characterIdsByTagLower.entries()].map(([tag, set]) => [tag, [...set]])),
    generalTags,
  };
}

export interface NormalizedGalleryQuery {
  kinds: MediaKind[];
  games: string[];
  characters: string[];
  tags: string[];
  from: string;
  to: string;
  sort: 'newest' | 'oldest';
}

export function normalizeGalleryQuery(query: GalleryQuery): NormalizedGalleryQuery {
  const kinds = uniqueStrings<MediaKind>(
    query.kinds?.length ? query.kinds : query.kind ? [query.kind] : [],
  );
  const games = uniqueStrings(
    query.games?.length ? query.games : query.game ? [query.game] : [],
  );
  const characters = uniqueStrings(query.characters ?? []);
  const tags = uniqueStrings(
    query.tags?.length ? query.tags : query.tag ? [query.tag] : [],
  );
  return {
    kinds,
    games,
    characters,
    tags,
    from: query.from?.trim() ?? '',
    to: query.to?.trim() ?? '',
    sort: query.sort === 'oldest' ? 'oldest' : 'newest',
  };
}

function uniqueStrings<T extends string>(values: readonly T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const raw of values) {
    const trimmed = raw.trim() as T;
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

export function isSingleServerMediaQuery(query: NormalizedGalleryQuery): boolean {
  return (
    query.characters.length === 0 &&
    query.kinds.length <= 1 &&
    query.games.length <= 1 &&
    query.tags.length <= 1
  );
}

export function resolveCharacterTagNames(
  characterIds: readonly string[],
  taxonomy: GalleryTaxonomy,
): string[] {
  const result = new Set<string>();
  for (const id of characterIds) {
    for (const tag of taxonomy.tagsByCharacterId.get(id) ?? []) {
      result.add(tag);
    }
  }
  return [...result];
}

export function mediaItemMatches(
  item: MediaItem,
  query: NormalizedGalleryQuery,
  taxonomy: GalleryTaxonomy,
): boolean {
  if (query.kinds.length > 0 && !query.kinds.includes(item.kind)) {
    return false;
  }
  if (query.from && item.publishedAt < query.from) {
    return false;
  }
  if (query.to && item.publishedAt > query.to) {
    return false;
  }

  if (query.games.length > 0) {
    const itemGames = new Set<string>(item.gameCodes ?? []);
    for (const tag of item.tags) {
      const ids = taxonomy.characterIdsByTagLower.get(tag.toLocaleLowerCase('ru'));
      if (ids) {
        for (const id of ids) {
          const char = taxonomy.characterById.get(id);
          if (char?.game) itemGames.add(char.game);
        }
      }
      const norm = normalizeCatalogToken(tag);
      if (taxonomy.gameByCode.has(norm)) itemGames.add(norm);
    }
    if (!query.games.some(game => itemGames.has(game))) {
      return false;
    }
  }

  if (query.characters.length > 0) {
    const wantedChars = new Set(query.characters);
    const wantedNorms = new Set(
      query.characters
        .map(id => taxonomy.characterById.get(id)?.name)
        .filter((name): name is string => Boolean(name))
        .map(normalizeCatalogToken),
    );
    const matchesChar = item.tags.some(tag => {
      const linkedIds = taxonomy.characterIdsByTagLower.get(tag.toLocaleLowerCase('ru'));
      if (linkedIds?.some(id => wantedChars.has(id))) return true;
      const norm = normalizeCatalogToken(tag);
      return Boolean(norm && wantedNorms.has(norm));
    });
    if (!matchesChar) return false;
  }

  if (query.tags.length > 0) {
    const wantedTags = new Set(query.tags.map(tag => tag.toLocaleLowerCase('ru')));
    if (!item.tags.some(tag => wantedTags.has(tag.toLocaleLowerCase('ru')))) {
      return false;
    }
  }

  return true;
}

export function compareMediaItems(left: MediaItem, right: MediaItem, sort: 'newest' | 'oldest'): number {
  const dateDiff = left.publishedAt.localeCompare(right.publishedAt);
  if (dateDiff !== 0) {
    return sort === 'oldest' ? dateDiff : -dateDiff;
  }
  const leftNum = Number(left.id);
  const rightNum = Number(right.id);
  if (Number.isFinite(leftNum) && Number.isFinite(rightNum) && leftNum !== rightNum) {
    return sort === 'oldest' ? leftNum - rightNum : rightNum - leftNum;
  }
  return sort === 'oldest'
    ? left.id.localeCompare(right.id, 'en')
    : right.id.localeCompare(left.id, 'en');
}

export interface GameChoiceState {
  code: string;
  name: string;
  selected: boolean;
  lockedByCharacters: boolean;
  disabled: boolean;
}

export function getAvailableCharacters(
  taxonomy: GalleryTaxonomy,
  selectedGames: readonly string[],
): CatalogCharacter[] {
  if (selectedGames.length === 0) return taxonomy.characters;
  const allowed = new Set(selectedGames);
  return taxonomy.characters.filter(character => allowed.has(character.game));
}

export function getLockedCharacterGames(
  selectedCharacters: readonly string[],
  taxonomy: GalleryTaxonomy,
): string[] {
  const locked = new Set<string>();
  for (const id of selectedCharacters) {
    const game = taxonomy.characterById.get(id)?.game;
    if (game) locked.add(game);
  }
  return taxonomy.games.filter(g => locked.has(g.code)).map(g => g.code);
}

export function getEffectiveGames(
  selectedGames: readonly string[],
  selectedCharacters: readonly string[],
  taxonomy: GalleryTaxonomy,
): string[] {
  const locked = getLockedCharacterGames(selectedCharacters, taxonomy);
  if (selectedGames.length === 0) return locked;
  const combined = new Set([...selectedGames, ...locked]);
  return taxonomy.games.filter(g => combined.has(g.code)).map(g => g.code);
}

export function getGameChoices(
  taxonomy: GalleryTaxonomy,
  selectedGames: readonly string[],
  selectedCharacters: readonly string[],
): GameChoiceState[] {
  const lockedSet = new Set(getLockedCharacterGames(selectedCharacters, taxonomy));
  const explicitSet = new Set(selectedGames);
  const hasChars = lockedSet.size > 0;
  const hasExplicitGames = explicitSet.size > 0;

  return taxonomy.games.map(game => {
    const lockedByCharacters = lockedSet.has(game.code);
    if (!hasChars) {
      return {
        code: game.code,
        name: game.name,
        selected: explicitSet.has(game.code),
        lockedByCharacters: false,
        disabled: false,
      };
    }
    if (!hasExplicitGames) {
      return {
        code: game.code,
        name: game.name,
        selected: lockedByCharacters,
        lockedByCharacters,
        disabled: true,
      };
    }
    return {
      code: game.code,
      name: game.name,
      selected: explicitSet.has(game.code) || lockedByCharacters,
      lockedByCharacters,
      disabled: lockedByCharacters,
    };
  });
}
