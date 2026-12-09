import { afterEach, expect, it, vi } from 'vitest';
import { clearStaffPrefetchCache, prefetchStaffRoute, staffRouteKey } from './staffPrefetch';

const { charactersLoaded, wishesLoaded } = vi.hoisted(() => ({
  charactersLoaded: vi.fn(),
  wishesLoaded: vi.fn(),
}));

vi.mock('./CharactersAdminPage', () => {
  charactersLoaded();
  return { CharactersAdminPage: () => null, CharacterEditor: () => null, PositionsAdminPage: () => null };
});
vi.mock('./WishesAdminPage', () => {
  wishesLoaded();
  return { WishesAdminPage: () => null };
});

afterEach(() => {
  clearStaffPrefetchCache();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it('maps list and detail routes to their chunks', () => {
  expect(staffRouteKey('/characters/12/edit?q=role')).toBe('characters');
  expect(staffRouteKey('/positions')).toBe('characters');
  expect(staffRouteKey('/tierlist-catalog/json')).toBe('tierlist-catalog');
  expect(staffRouteKey('/tierlists/3/edit')).toBe('tierlists');
  expect(staffRouteKey('/affiliations')).toBe('taxonomy');
  expect(staffRouteKey('/')).toBe('dashboard');
  expect(staffRouteKey('/account/security')).toBeUndefined();
});

it('deduplicates prefetching for a shared page chunk', async () => {
  prefetchStaffRoute('/characters');
  prefetchStaffRoute('/characters/12/edit');
  prefetchStaffRoute('/positions');

  await vi.waitFor(() => expect(charactersLoaded).toHaveBeenCalledTimes(1));
});

it('does not prefetch chunks when Save-Data is enabled', async () => {
  vi.stubGlobal('navigator', { connection: { saveData: true } });

  prefetchStaffRoute('/wishes');
  await Promise.resolve();

  expect(wishesLoaded).not.toHaveBeenCalled();
});
