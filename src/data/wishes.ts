import { authRequest } from './accountAuth';

export const WISH_DEFAULT_PULL_ALLOWANCE = 300;
export const AUTOMATIC_WISH_GAMES = ['genshin', 'hsr', 'zzz'] as const;

export type AutomaticWishGame = typeof AUTOMATIC_WISH_GAMES[number];
export type WishGameCode = AutomaticWishGame | (string & {});
export type WishEventStatus = 'ACTIVE' | 'ARCHIVED';

export type WishEvent = {
  id: number;
  gameCode: WishGameCode;
  period: string;
  status: WishEventStatus;
  pullAllowance: number;
};

export type WishBalance = {
  gameCode: WishGameCode;
  remaining: number;
  bonusEarned: number;
  pity5: number;
  pity4: number;
  featured5Guaranteed: boolean;
  featured4Guaranteed: boolean;
  radianceStreak: number;
};

export type WishBannerSource = {
  provider: string;
  eventId: string;
  snapshot: unknown;
};

export type WishItem = {
  id: number;
  catalogId: string | null;
  name: string;
  displayName: string;
  rarity: 3 | 4 | 5;
  itemType: 'character' | 'weapon';
  featured: boolean;
  imageUrl: string | null;
};

export type WishBanner = {
  id: number;
  eventId: number;
  name: string;
  isActive: boolean;
  sortOrder: number;
  mode: 'auto' | 'manual';
  startsAt: string | null;
  endsAt: string | null;
  source: WishBannerSource | null;
  items: WishItem[];
};

export type WishDrop = {
  id: number;
  itemName: string;
  rarity: 3 | 4 | 5;
  itemType: 'character' | 'weapon';
  featured: boolean;
  radiant: boolean;
  pullNumber: number;
  createdAt: string;
};

export type WishGameOverview = {
  event: WishEvent;
  balance: WishBalance;
  banners: WishBanner[];
  recentDrops: WishDrop[];
  rewardSummary: { total: number; today: number };
  winners: { kind: 'LUCKIEST' | 'UNLUCKIEST'; userId: number; tag: string | null }[];
};

export function getWishesOverview(gameCode: WishGameCode, signal?: AbortSignal) {
  return authRequest<WishGameOverview>(`/wishes?game=${encodeURIComponent(gameCode)}`, { signal });
}

export function pullWishes(gameCode: WishGameCode, bannerId: number, count: 1 | 10, csrf: string) {
  return authRequest<WishGameOverview & { drops: WishDrop[] }>('/wishes/pull', {
    method: 'POST', body: { gameCode, bannerId, count }, csrf,
  });
}

export function createWishBalance(gameCode: WishGameCode): WishBalance {
  return {
    gameCode,
    remaining: WISH_DEFAULT_PULL_ALLOWANCE,
    bonusEarned: 0,
    pity5: 0,
    pity4: 0,
    featured5Guaranteed: false,
    featured4Guaranteed: false,
    radianceStreak: 0,
  };
}

export function wishBannerSourceKey(source: WishBannerSource) {
  return `${source.provider}:${source.eventId}`;
}
