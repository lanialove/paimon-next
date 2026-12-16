import { afterEach, expect, it, vi } from 'vitest';
import { catalogCharacterForSave, newCatalogCharacter } from './TierlistCatalogAdminPage';
import {
  createTierlistCatalogCharacter, deleteTierlistCatalogCharacter, getStaffTierlist,
  getTierlistCatalogCharacter, saveTierlistCatalogJson, updateStaffTierlist,
  type StaffTierlistDetail,
} from './staffTierlists';

function response(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } });
}
afterEach(() => vi.unstubAllGlobals());

it('normalizes absolute catalog image URLs for backend validation', () => {
  const character = { ...newCatalogCharacter(), image: 'https://murrlestia.ru/media/tierlists/abc.webp' };
  expect(catalogCharacterForSave(character).image).toBe('/media/tierlists/abc.webp');
  expect(catalogCharacterForSave({ ...character, image: '' }).image).toBe('');
});

it('sends catalog uploads as multipart with independent staff CSRF', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ id: 'new_character' }, 201));
  vi.stubGlobal('fetch', fetchMock);
  const form = new FormData();
  form.set('character_json', '{}');

  await createTierlistCatalogCharacter('csrf', form);

  expect(fetchMock).toHaveBeenCalledWith('/api/staff/tierlist-catalog', expect.objectContaining({
    method: 'POST', body: form, headers: { 'X-CSRF-Token': 'csrf' },
  }));
});

it('preserves bulk catalog version and user layout entries', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({}));
  vi.stubGlobal('fetch', fetchMock);
  const tierlist: StaffTierlistDetail = {
    id: 7, title: 'Moderated', authorNote: '', version: 3,
    owner: { id: '1', tag: 'player' }, gameCodes: ['genshin'], gameNames: ['Genshin'],
    entries: [{ character_id: 'furina', tier: 'S' }], tierDescriptions: {},
  };

  await saveTierlistCatalogJson('csrf', '[{}]', 'version-hash');
  await updateStaffTierlist('csrf', tierlist);

  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ characters_json: '[{}]', version: 'version-hash' });
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
    title: 'Moderated', games: ['genshin'], entries: [{ character_id: 'furina', tier: 'S' }],
    tier_descriptions: {}, author_note: '', version: 3,
  });
});

it('URL-encodes dynamic character and tierlist path parameters', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({}));
  vi.stubGlobal('fetch', fetchMock);

  await getTierlistCatalogCharacter('id/with?chars');
  await deleteTierlistCatalogCharacter('csrf', 'id/with?chars');
  await getStaffTierlist('tier/1?x=2');

  expect(fetchMock.mock.calls[0][0]).toBe('/api/staff/tierlist-catalog/id%2Fwith%3Fchars');
  expect(fetchMock.mock.calls[1][0]).toBe('/api/staff/tierlist-catalog/id%2Fwith%3Fchars');
  expect(fetchMock.mock.calls[2][0]).toBe('/api/staff/tierlists/tier%2F1%3Fx%3D2');
});
