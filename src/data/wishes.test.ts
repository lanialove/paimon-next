import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AUTOMATIC_WISH_GAMES, createWishBalance, getWishesOverview, pullWishes,
  wishBannerSourceKey, WISH_DEFAULT_PULL_ALLOWANCE,
} from './wishes';

afterEach(() => { vi.unstubAllGlobals(); });

describe('wish game foundation', () => {
  it('starts every game with 300 independent pulls', () => {
    const balances = AUTOMATIC_WISH_GAMES.map(createWishBalance);
    expect(balances.map(balance => balance.remaining)).toEqual([300, 300, 300]);
    balances[0].remaining += 10;
    balances[0].bonusEarned += 10;
    expect(balances[1]).toMatchObject({ remaining: 300, bonusEarned: 0 });
    expect(WISH_DEFAULT_PULL_ALLOWANCE).toBe(300);
  });

  it('builds a stable idempotency key for external banners', () => {
    const source = { provider: 'ennead', eventId: 'banner-123', snapshot: {} };
    expect(wishBannerSourceKey(source)).toBe('ennead:banner-123');
    expect(wishBannerSourceKey({ ...source })).toBe(wishBannerSourceKey(source));
  });

  it('loads a game overview and sends pull count with CSRF', async () => {
    const response = { ok: true, json: async () => ({}) };
    const fetchMock = vi.fn().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetchMock);
    await getWishesOverview('hsr');
    await pullWishes('hsr', 42, 10, 'csrf-token');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/auth/wishes?game=hsr');
    expect(fetchMock.mock.calls[1][0]).toBe('/api/auth/wishes/pull');
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'csrf-token' },
      body: JSON.stringify({ gameCode: 'hsr', bannerId: 42, count: 10 }),
    });
  });
});
