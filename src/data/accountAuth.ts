export interface PasskeySummary {
  id: string;
  nickname: string;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export type AccountSession = { authenticated: false } | {
  authenticated: true;
  user: { id: string; slug: string; tag: string | null; isAdmin: boolean };
  csrfToken: string;
  methods: {
    telegram: boolean;
    password: boolean;
    login: string | null;
    passkeys: PasskeySummary[];
  };
};

export class AuthApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'AuthApiError';
  }
}

export async function authRequest<T>(path: string, options: {
  method?: 'GET' | 'POST';
  body?: unknown;
  csrf?: string;
} = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.csrf) headers['X-CSRF-Token'] = options.csrf;
  const response = await fetch(`/api/auth${path}`, {
    method: options.method ?? 'GET',
    headers,
    credentials: 'same-origin',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof data.detail === 'string' ? data.detail : 'Не удалось выполнить операцию';
    throw new AuthApiError(detail, response.status);
  }
  return data as T;
}

export function getAccountSession() {
  return authRequest<AccountSession>('/session');
}

export function createPreauth() {
  return authRequest<{ preauthToken: string }>('/preauth', { method: 'POST', body: {} });
}

export function passwordLogin(preauthToken: string, login: string, password: string) {
  return authRequest<{ redirect: string }>('/password', {
    method: 'POST',
    body: { preauth_token: preauthToken, next: '/account', admin_only: false, login, password },
  });
}

export function recoverAccount(preauthToken: string, login: string, recoveryCode: string, password: string, confirmation: string) {
  return authRequest<{ recovered: boolean }>('/recovery', {
    method: 'POST',
    body: {
      preauth_token: preauthToken, login, recovery_code: recoveryCode,
      new_password: password, confirm_password: confirmation,
    },
  });
}

export function logoutAccount(csrf: string) {
  return authRequest<{ authenticated: false }>('/logout', { method: 'POST', body: {}, csrf });
}

export function revokeAllAccountSessions(csrf: string) {
  return authRequest<{ authenticated: false }>('/sessions/revoke-all', { method: 'POST', body: {}, csrf });
}

export function setAccountPassword(csrf: string, login: string, password: string, confirmation: string, currentPassword: string) {
  return authRequest<{ recoveryCodes: string[]; session: AccountSession }>('/password/set', {
    method: 'POST', csrf,
    body: {
      login, new_password: password, confirm_password: confirmation, current_password: currentPassword,
    },
  });
}

export function regenerateAccountRecoveryCodes(csrf: string, currentPassword: string) {
  return authRequest<{ recoveryCodes: string[] }>('/recovery-codes', {
    method: 'POST', body: { current_password: currentPassword }, csrf,
  });
}
