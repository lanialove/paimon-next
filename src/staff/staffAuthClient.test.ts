import { afterEach, expect, it, vi } from 'vitest';
import {
  createStaffAccount, deleteStaffAccount, getStaffSession, staffLogin, updateStaffAccount,
  type StaffAccount,
} from './staffAuthClient';

function response(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => vi.unstubAllGlobals());

it('uses the independent staff auth endpoints', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ authenticated: false }));
  vi.stubGlobal('fetch', fetchMock);

  await getStaffSession();
  await staffLogin('preauth', 'owner', 'a long password', '/accounts');

  expect(fetchMock.mock.calls[0][0]).toBe('/api/staff/auth/session');
  expect(fetchMock.mock.calls[1][0]).toBe('/api/staff/auth/login');
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
    preauth_token: 'preauth', login: 'owner', password: 'a long password', next: '/accounts',
  });
});

it('serializes account creation and role updates without credential hashes', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ id: '2' }));
  vi.stubGlobal('fetch', fetchMock);
  const account: StaffAccount = {
    id: '2', login: 'editor', displayName: 'Editor Admin', role: 'ADMIN', isActive: true,
    createdAt: '2026-12-07T00:00:00Z', updatedAt: '2026-12-07T00:00:00Z', lastLoginAt: null,
  };

  await createStaffAccount('csrf', { login: 'editor', displayName: 'Editor', role: 'CONTENT', password: 'a long password' });
  await updateStaffAccount('csrf', account, '');

  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
    login: 'editor', display_name: 'Editor', role: 'CONTENT', password: 'a long password',
  });
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
    login: 'editor', display_name: 'Editor Admin', role: 'ADMIN', is_active: true, password: '',
  });
  expect(fetchMock.mock.calls[0][1].headers['X-CSRF-Token']).toBe('csrf');
});

it('deletes an account with CSRF and no legacy user identifiers', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ deleted: true }));
  vi.stubGlobal('fetch', fetchMock);

  await deleteStaffAccount('csrf', '42');

  expect(fetchMock).toHaveBeenCalledWith('/api/staff/accounts/42', expect.objectContaining({
    method: 'DELETE', credentials: 'same-origin',
    headers: { 'X-CSRF-Token': 'csrf' },
  }));
});
