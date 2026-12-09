import { staffRequest } from './staffApi';

export type StaffGame = { code: string; name: string };
export type StaffStream = {
  id: number;
  title: string;
  description: string;
  gameCode: string;
  gameName?: string;
  startDate: string;
  endDate: string;
  url: string;
};
export type StaffStreamInput = Omit<StaffStream, 'id' | 'gameName'>;

export function getStaffStreams(signal?: AbortSignal) {
  return staffRequest<{ streams: StaffStream[]; games: StaffGame[] }>('/calendar/streams', { signal });
}

export function saveStaffStream(input: StaffStreamInput, csrf: string, id?: number) {
  return staffRequest<StaffStream>(`/calendar/streams${id ? `/${id}` : ''}`, {
    method: id ? 'PATCH' : 'POST', body: input, csrf,
  });
}

export function deleteStaffStream(id: number, csrf: string) {
  return staffRequest<{ deleted: true }>(`/calendar/streams/${id}`, { method: 'DELETE', csrf });
}

export type StaffPlayerSummary = {
  id: number;
  tag: string | null;
  chatPosition: string;
  bio: string;
  titles: string;
  gameNames: string;
  birthday: string;
};
export type StaffPlayer = {
  id: number;
  tag: string | null;
  chatPosition: string;
  bio: string;
  gameCodes: string[];
  version: number;
  birthday: string;
};
export type StaffCharacterSummary = {
  id: number;
  name: string;
  description: string;
  isPrimary: boolean;
  catalogId: string | null;
  gameCode: string | null;
  gameName: string | null;
  birthMonth: number | null;
  birthDay: number | null;
  position: string | null;
  affiliations: string[];
  owner: { id: number; tag: string | null };
  photo: string | null;
  photoPositionX: number;
  photoPositionY: number;
};
export type StaffCharacter = {
  id: number;
  ownerUserId: number;
  name: string;
  catalogId: string | null;
  description: string;
  wikiUrl: string;
  positionId: number | null;
  isPrimary: boolean;
  version: number;
  photo: string | null;
  photoPositionX: number;
  photoPositionY: number;
};
export type StaffOwner = { id: number; tag: string | null };
export type StaffCatalogOption = { id: string; name: string; gameCode: string | null; gameName: string | null; image: string };
export type StaffPosition = { id: number; name: string };
export type StaffCharacterOptions = { owners: StaffOwner[]; catalog: StaffCatalogOption[]; positions: StaffPosition[] };
export type StaffCharacterPage = {
  characters: StaffCharacterSummary[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
};

export function getStaffPlayers(signal?: AbortSignal) {
  return staffRequest<{ players: StaffPlayerSummary[]; games: StaffGame[] }>('/players', { signal });
}
export function getStaffPlayer(id: number) {
  return staffRequest<{ player: StaffPlayer; games: StaffGame[]; titles: { id: number; name: string }[]; characters: StaffCharacterSummary[] }>(`/players/${id}`);
}
export function updateStaffPlayer(id: number, input: StaffPlayer, csrf: string) {
  return staffRequest<ReturnType<typeof getStaffPlayer> extends Promise<infer T> ? T : never>(`/players/${id}`, {
    method: 'PATCH', body: {
      bio: input.bio, birthday: input.birthday, chatPosition: input.chatPosition,
      gameCodes: input.gameCodes, version: input.version,
    }, csrf,
  });
}
export function addStaffPlayerTitle(id: number, name: string, csrf: string) {
  return staffRequest<{ id: number; name: string }>(`/players/${id}/titles`, { method: 'POST', body: { name }, csrf });
}
export function deleteStaffPlayerTitle(id: number, titleId: number, csrf: string) {
  return staffRequest<{ deleted: true }>(`/players/${id}/titles/${titleId}`, { method: 'DELETE', csrf });
}
export function getStaffCharacters(search = '', signal?: AbortSignal) {
  return staffRequest<StaffCharacterPage>(`/characters${search ? `?${search}` : ''}`, { signal });
}
export function getStaffCharacterOptions() {
  return staffRequest<StaffCharacterOptions>('/characters/options');
}
export function searchStaffCatalogOptions(query: string, signal?: AbortSignal) {
  return staffRequest<{ options: StaffCatalogOption[] }>(`/characters/catalog-options?q=${encodeURIComponent(query)}`, { signal });
}
export function getStaffCharacter(id: number) {
  return staffRequest<{ character: StaffCharacter } & StaffCharacterOptions>(`/characters/${id}`);
}
export function createStaffCharacter(form: FormData, csrf: string) {
  return staffRequest<{ character: StaffCharacter } & StaffCharacterOptions>('/characters', { method: 'POST', body: form, csrf });
}
export function updateStaffCharacter(id: number, form: FormData, csrf: string) {
  return staffRequest<{ character: StaffCharacter } & StaffCharacterOptions>(`/characters/${id}`, { method: 'PATCH', body: form, csrf });
}
export function assignStaffCharacter(id: number, ownerUserId: number, isPrimary: boolean, csrf: string) {
  return staffRequest<{ character: StaffCharacter } & StaffCharacterOptions>(`/characters/${id}/assign`, {
    method: 'PATCH', body: { ownerUserId, isPrimary }, csrf,
  });
}
export function deleteStaffCharacter(id: number, csrf: string) {
  return staffRequest<{ deleted: true }>(`/characters/${id}`, { method: 'DELETE', csrf });
}
export function getStaffPositions() {
  return staffRequest<StaffPosition[]>('/positions');
}
export function saveStaffPosition(name: string, csrf: string, id?: number) {
  return staffRequest<StaffPosition>(`/positions${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body: { name }, csrf });
}
export function deleteStaffPosition(id: number, csrf: string) {
  return staffRequest<{ deleted: true }>(`/positions/${id}`, { method: 'DELETE', csrf });
}

export type StaffTag = {
  id: number;
  name: string;
  status: 'ACTIVE' | 'DELETED' | 'BLOCKED';
  aliases: { id: number; alias: string }[];
  usages: number;
  subscriptions: number;
};
export type StaffTagCharacter = { id: number; name: string; ownerTag: string | null; tagNames: string | null; aliasId?: number; linkType?: string };
export type StaffAffiliation = { id: number; name: string; parentId: number | null; parentName?: string | null; characterCount: number };
export type StaffAffiliationCharacter = {
  id: number;
  name: string;
  ownerTag: string | null;
  affiliationNames: string | null;
  memberships: { id: number; name: string }[];
};
export function getStaffTags(search = '') {
  return staffRequest<{ tags: StaffTag[]; tagOptions: StaffTag[]; characters: StaffTagCharacter[] }>(`/tags${search}`);
}
export function getStaffTag(id: number) {
  return staffRequest<{ tag: StaffTag; characters: StaffTagCharacter[] }>(`/tags/${id}`);
}
export function setStaffTagStatus(id: number, status: StaffTag['status'], csrf: string) {
  return staffRequest<{ tag: StaffTag; characters: StaffTagCharacter[] }>(`/tags/${id}/status`, { method: 'PATCH', body: { status }, csrf });
}
export function deleteStaffTag(id: number, csrf: string) {
  return staffRequest<{ deleted: true }>(`/tags/${id}`, { method: 'DELETE', csrf });
}
export function createStaffTagAlias(tagId: number, alias: string, csrf: string) {
  return staffRequest<{ id: number; alias: string }>('/tags/aliases', { method: 'POST', body: { tagId, alias }, csrf });
}
export function deleteStaffTagAlias(id: number, csrf: string) {
  return staffRequest<{ deleted: true }>(`/tags/aliases/${id}`, { method: 'DELETE', csrf });
}
export function assignStaffTagCharacter(tagId: number, characterId: number, csrf: string) {
  return staffRequest<{ id: number; alias: string }>('/tags/characters', { method: 'POST', body: { tagId, characterId }, csrf });
}
export function getStaffAffiliations(search = '') {
  return staffRequest<{ affiliations: StaffAffiliation[]; options: StaffAffiliation[]; characters: StaffAffiliationCharacter[] }>(`/affiliations${search}`);
}
export function saveStaffAffiliation(input: { name: string; parentId: number | null }, csrf: string, id?: number) {
  return staffRequest<{ id: number; name: string; parentId: number | null }>(`/affiliations${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body: input, csrf });
}
export function deleteStaffAffiliation(id: number, csrf: string) {
  return staffRequest<{ deleted: true }>(`/affiliations/${id}`, { method: 'DELETE', csrf });
}
export function assignStaffAffiliation(characterId: number, affiliationId: number, csrf: string) {
  return staffRequest<{ assigned: true }>('/affiliations/characters', { method: 'POST', body: { characterId, affiliationId }, csrf });
}
export function unassignStaffAffiliation(characterId: number, affiliationId: number, csrf: string) {
  return staffRequest<{ deleted: true }>(`/affiliations/characters/${characterId}/${affiliationId}`, { method: 'DELETE', csrf });
}

export type StaffAssistanceMode = { id: number; name: string; isActive: boolean; gameCode: string; gameName: string; helperCount: number };
export type StaffHelper = { id: number; tag: string | null; isActive: boolean; isPaused: boolean; dmAvailable: boolean; modes: string; completedCount: number };
export type StaffHelpRequest = {
  id: number;
  requesterId: number;
  requesterTag: string | null;
  gameCode: string;
  gameName: string;
  modeName: string;
  helperId: number | null;
  helperTag: string | null;
  status: string;
  scheduledFor: string | null;
  createdAt: string;
  canCancel: boolean;
};
export type StaffAssistance = {
  games: StaffGame[];
  modes: StaffAssistanceMode[];
  helpers: StaffHelper[];
  requests: StaffHelpRequest[];
  statusLabels: Record<string, string>;
};
export function getStaffAssistance(search = '', signal?: AbortSignal) {
  return staffRequest<StaffAssistance>(`/assistance${search}`, { signal });
}
export function createStaffAssistanceMode(gameCode: string, name: string, csrf: string) {
  return staffRequest<{ id: number; name: string }>('/assistance/modes', { method: 'POST', body: { gameCode, name }, csrf });
}
export function setStaffAssistanceModeActive(id: number, active: boolean, csrf: string) {
  return staffRequest<{ id: number; isActive: boolean }>(`/assistance/modes/${id}/active`, { method: 'PATCH', body: { active }, csrf });
}
export function setStaffHelperActive(id: number, active: boolean, csrf: string) {
  return staffRequest<{ id: number; isActive: boolean }>(`/assistance/helpers/${id}/active`, { method: 'PATCH', body: { active }, csrf });
}
export function cancelStaffHelpRequest(id: number, csrf: string) {
  return staffRequest<{ id: number; status: string }>(`/assistance/requests/${id}/cancel`, { method: 'POST', body: {}, csrf });
}
export type StaffHelpOffer = {
  id: number;
  helperId: number;
  helperTag: string | null;
  status: string;
  createdAt: string;
  respondedAt: string | null;
};
export type StaffHelpRequestDetails = {
  request: StaffHelpRequest & { updatedAt: string; expiresAt: string | null };
  offers: StaffHelpOffer[];
};
export function getStaffHelpRequest(id: number) {
  return staffRequest<StaffHelpRequestDetails>(`/assistance/requests/${id}`);
}
export function reassignStaffHelpRequest(id: number, helperUserId: number, csrf: string) {
  return staffRequest<{ id: number; helperId: number; status: string }>(`/assistance/requests/${id}/helper`, {
    method: 'POST', body: { helperUserId }, csrf,
  });
}

export type StaffWishEvent = { id: number; period: string; pullAllowance: number; gameCode: string; status: string; createdAt: string };
export type StaffWishBanner = { id: number; name: string; isActive: boolean; sortOrder: number };
export type StaffWishItem = { id: number; name: string; displayName: string; rarity: number; itemType: 'character' | 'weapon'; featured: boolean; imageUrl: string; sortOrder: number };
export type StaffWishWinner = { kind: 'LUCKIEST' | 'UNLUCKIEST'; userId: number; tag: string | null };
export type StaffWishRewardRule = {
  code: string;
  title: string;
  description: string;
  reward: number;
  threshold: number;
  dailyLimit: number | null;
  monthlyLimit: number | null;
  isActive: boolean;
  levels: { level: number; threshold: number; reward: number }[];
};
export type StaffWishGrant = { amount: number; level: number; createdAt: string; ruleCode: string; title: string; tag: string | null; userId: number };
export type StaffWishStat = {
  id: number;
  tag: string | null;
  remaining: number;
  pullAllowance: number;
  bonusEarned: number;
  totalAllowance: number;
  used: number;
  pity5: number;
  pity4: number;
  fiveStarCount: number;
  fourStarCount: number;
  threeStarCount: number;
  featuredFiveCount: number;
  averageFivePity: number | null;
};
export type StaffWishes = {
  event: StaffWishEvent;
  banners: StaffWishBanner[];
  games: StaffGame[];
  selectedBannerId: number | null;
  items: StaffWishItem[];
  stats: StaffWishStat[];
  winners: StaffWishWinner[];
  events: StaffWishEvent[];
  rewardRules: StaffWishRewardRule[];
  rewardGrants: StaffWishGrant[];
};
export function getStaffWishes(bannerId?: number, gameCode = 'genshin') {
  const query = new URLSearchParams({ game: gameCode });
  if (bannerId) query.set('banner', String(bannerId));
  return staffRequest<StaffWishes>(`/wishes?${query}`);
}
export function syncStaffWishes(gameCode: string, csrf: string) {
  return staffRequest<Record<string, { created?: number; updated?: number; skipped?: number; unmapped?: number; error?: string }>>('/wishes/sync', {
    method: 'POST', body: { gameCode }, csrf,
  });
}
export function setStaffWishAllowance(allowance: number, gameCode: string, csrf: string) {
  return staffRequest<StaffWishes>('/wishes/event/allowance', { method: 'PATCH', body: { allowance, gameCode }, csrf });
}
export function restartStaffWishEvent(gameCode: string, csrf: string) {
  return staffRequest<StaffWishEvent>('/wishes/event/restart', { method: 'POST', body: { gameCode }, csrf });
}
export function calculateStaffWishWinners(gameCode: string, csrf: string) {
  return staffRequest<StaffWishWinner[]>('/wishes/event/winners', { method: 'POST', body: { gameCode }, csrf });
}
export function updateStaffWishReward(rule: StaffWishRewardRule, csrf: string) {
  return staffRequest<StaffWishRewardRule>(`/wishes/rewards/${rule.code}`, {
    method: 'PATCH', body: {
      dailyLimit: rule.dailyLimit, monthlyLimit: rule.monthlyLimit,
      isActive: rule.isActive, levels: rule.levels,
    }, csrf,
  });
}
export function createStaffWishBanner(name: string, gameCode: string, csrf: string) {
  return staffRequest<{ id: number; name: string }>('/wishes/banners', { method: 'POST', body: { name, gameCode }, csrf });
}
export function setStaffWishBannerActive(id: number, active: boolean, csrf: string) {
  return staffRequest<{ id: number; isActive: boolean }>(`/wishes/banners/${id}/active`, { method: 'PATCH', body: { active }, csrf });
}
export type StaffWishItemInput = { bannerId: number; name: string; displayName: string; rarity: number; itemType: 'character' | 'weapon'; featured: boolean; imageUrl: string };
export function createStaffWishItem(input: StaffWishItemInput, csrf: string) {
  return staffRequest<{ id: number }>('/wishes/items', { method: 'POST', body: input, csrf });
}
export function deleteStaffWishItem(id: number, csrf: string) {
  return staffRequest<{ deleted: true }>(`/wishes/items/${id}`, { method: 'DELETE', csrf });
}

export type StaffGameDependencies = Partial<Record<'players' | 'calendarEvents' | 'calendarActivities' | 'tierlists' | 'assistanceModes' | 'catalogCharacters', number>>;
export type StaffGameDirectory = {
  games: (StaffGame & {
    userCount: number;
    dependencies: StaffGameDependencies;
    canDelete: boolean;
    deleteReason: string;
  })[];
  automaticCalendarGames: string[];
};
export function getStaffGameDirectory() {
  return staffRequest<StaffGameDirectory>('/games');
}
export function createStaffGame(name: string, csrf: string) {
  return staffRequest<{ code: string; name: string }>('/games', { method: 'POST', body: { name }, csrf });
}
export function deleteStaffGame(code: string, csrf: string) {
  return staffRequest<{ deleted: true }>(`/games/${encodeURIComponent(code)}`, { method: 'DELETE', csrf });
}

export type StaffAuditItem = {
  id: number;
  createdAt: string;
  accountId: number | null;
  accountName: string;
  accountLogin: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown>;
};
export type StaffAuditPage = {
  items: StaffAuditItem[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
  filters: {
    actions: string[];
    entityTypes: string[];
    accounts: { id: number; name: string; login: string }[];
  };
};
export function getStaffAudit(search = '', signal?: AbortSignal) {
  return staffRequest<StaffAuditPage>(`/audit${search ? `?${search}` : ''}`, { signal });
}
