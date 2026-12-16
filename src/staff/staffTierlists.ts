import { staffRequest } from './staffApi';

export type CatalogMetadata = { id: string; name: string };
export type TierlistCharacter = {
  id: string;
  name: string;
  game: string;
  region: CatalogMetadata;
  element: CatalogMetadata;
  gender: CatalogMetadata;
  rarity: number | null;
  release: number | null;
  image: string;
  availability?: 'playable' | 'upcoming' | 'npc';
  affiliations?: CatalogMetadata[];
  birthMonth?: number;
  birthDay?: number;
};

export type StaffTierlistSummary = {
  id: number;
  title: string;
  authorNote: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  owner: { id: string; tag: string | null };
  gameNames: string[];
  gameCodes: string[];
  rankedCount: number;
  totalCount: number;
  previewRows: { code: string; characters: TierlistCharacter[] }[];
};

export type StaffTierlistDetail = {
  id: number;
  title: string;
  authorNote: string;
  version: number;
  owner: { id: string; tag: string | null };
  gameCodes: string[];
  gameNames: string[];
  entries: { character_id: string; tier: string; position?: number }[];
  tierDescriptions: Record<string, string>;
};

export function listTierlistCatalog(signal?: AbortSignal) {
  return staffRequest<{ characters: TierlistCharacter[]; version: string; games: { code: string; name: string }[] }>('/tierlist-catalog', { signal });
}

export function getTierlistCatalogCharacter(characterId: string, signal?: AbortSignal) {
  return staffRequest<{ character: TierlistCharacter; version: number }>(`/tierlist-catalog/${encodeURIComponent(characterId)}`, { signal });
}

export function createTierlistCatalogCharacter(csrf: string, form: FormData) {
  return staffRequest<TierlistCharacter>('/tierlist-catalog', { method: 'POST', body: form, csrf });
}

export function updateTierlistCatalogCharacter(csrf: string, characterId: string, form: FormData) {
  return staffRequest<TierlistCharacter>(`/tierlist-catalog/${encodeURIComponent(characterId)}`, { method: 'PATCH', body: form, csrf });
}

export function deleteTierlistCatalogCharacter(csrf: string, characterId: string) {
  return staffRequest<{ deleted: true }>(`/tierlist-catalog/${encodeURIComponent(characterId)}`, { method: 'DELETE', csrf });
}

export function getTierlistCatalogJson(signal?: AbortSignal) {
  return staffRequest<{ json: string; version: string }>('/tierlist-catalog/json', { signal });
}

export function saveTierlistCatalogJson(csrf: string, charactersJson: string, version: string) {
  return staffRequest<{ characters: TierlistCharacter[] }>('/tierlist-catalog/json', {
    method: 'PUT', body: { characters_json: charactersJson, version }, csrf,
  });
}

export function listStaffTierlists() {
  return staffRequest<StaffTierlistSummary[]>('/tierlists');
}

export function getStaffTierlist(tierlistId: string, signal?: AbortSignal) {
  return staffRequest<StaffTierlistDetail>(`/tierlists/${encodeURIComponent(tierlistId)}`, { signal });
}

export function updateStaffTierlist(csrf: string, tierlist: StaffTierlistDetail) {
  return staffRequest<StaffTierlistDetail>(`/tierlists/${tierlist.id}`, {
    method: 'PATCH', csrf,
    body: {
      title: tierlist.title, games: tierlist.gameCodes, entries: tierlist.entries,
      tier_descriptions: tierlist.tierDescriptions, author_note: tierlist.authorNote,
      version: tierlist.version,
    },
  });
}

export function deleteStaffTierlist(csrf: string, tierlistId: number) {
  return staffRequest<{ deleted: true }>(`/tierlists/${tierlistId}`, { method: 'DELETE', csrf });
}
