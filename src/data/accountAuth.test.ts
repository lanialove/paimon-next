import { afterEach, expect, it, vi } from 'vitest';
import { AuthApiError, createPreauth, getAccountSession, passwordLogin } from './accountAuth';

function response(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status, headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => vi.unstubAllGlobals());

it('loads the same-origin account session without exposing cross-origin credentials', async () => {
  const fetchMock = vi.fn().mockResolvedValue(response({ authenticated: false }));
  vi.stubGlobal('fetch', fetchMock);

  await expect(getAccountSession()).resolves.toEqual({ authenticated: false });

  expect(fetchMock).toHaveBeenCalledWith('/api/auth/session', expect.objectContaining({
    method: 'GET', credentials: 'same-origin',
  }));
});

it('creates preauth and sends password login with normalized API contract', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(response({ preauthToken: 'preauth' }))
    .mockResolvedValueOnce(response({ redirect: '/account' }));
  vi.stubGlobal('fetch', fetchMock);

  await expect(createPreauth()).resolves.toEqual({ preauthToken: 'preauth' });
  await expect(passwordLogin('preauth', 'player', 'a long password', '/wishes?game=hsr')).resolves.toEqual({ redirect: '/account' });

  const loginCall = fetchMock.mock.calls[1];
  expect(loginCall[0]).toBe('/api/auth/password');
  expect(JSON.parse(loginCall[1].body)).toEqual({
    preauth_token: 'preauth', next: '/wishes?game=hsr', admin_only: false,
    login: 'player', password: 'a long password',
  });
});

it('surfaces backend authentication errors', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ detail: 'Неверный логин или пароль' }, 401)));

  const request = passwordLogin('preauth', 'player', 'wrong password');

  await expect(request).rejects.toEqual(new AuthApiError('Неверный логин или пароль', 401));
});
