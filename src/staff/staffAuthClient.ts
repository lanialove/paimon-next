import { staffRequest } from './staffApi';

export type StaffRole = 'OWNER' | 'ADMIN' | 'CONTENT';
export type StaffAccount = {
  id: string;
  login: string;
  displayName: string;
  role: StaffRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
};
export type StaffSession = { authenticated: false } | {
  authenticated: true;
  account: Pick<StaffAccount, 'id' | 'login' | 'displayName' | 'role'>;
  permissions: string[];
  csrfToken: string;
};

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  OWNER: 'Главный админ',
  ADMIN: 'Админ',
  CONTENT: 'Контент',
};

export function createStaffPreauth() {
  return staffRequest<{ preauthToken: string }>('/auth/preauth', { method: 'POST', body: {} });
}

export function getStaffSession() {
  return staffRequest<StaffSession>('/auth/session');
}

export function staffLogin(preauthToken: string, login: string, password: string, next: string) {
  return staffRequest<{ redirect: string }>('/auth/login', {
    method: 'POST', body: { preauth_token: preauthToken, login, password, next },
  });
}

export function staffLogout(csrf: string) {
  return staffRequest<{ authenticated: false }>('/auth/logout', { method: 'POST', body: {}, csrf });
}

export function changeStaffPassword(csrf: string, currentPassword: string, password: string, confirmation: string) {
  return staffRequest<{ session: StaffSession }>('/auth/password', {
    method: 'POST', csrf,
    body: { current_password: currentPassword, new_password: password, confirm_password: confirmation },
  });
}

export function listStaffAccounts() {
  return staffRequest<StaffAccount[]>('/accounts');
}

export function createStaffAccount(csrf: string, payload: { login: string; displayName: string; role: StaffRole; password: string }) {
  return staffRequest<StaffAccount>('/accounts', {
    method: 'POST', csrf,
    body: {
      login: payload.login, display_name: payload.displayName,
      role: payload.role, password: payload.password,
    },
  });
}

export function updateStaffAccount(csrf: string, account: StaffAccount, password: string) {
  return staffRequest<StaffAccount>(`/accounts/${account.id}`, {
    method: 'PATCH', csrf,
    body: {
      login: account.login, display_name: account.displayName, role: account.role,
      is_active: account.isActive, password,
    },
  });
}

export function deleteStaffAccount(csrf: string, accountId: string) {
  return staffRequest<{ deleted: true }>(`/accounts/${accountId}`, { method: 'DELETE', csrf });
}
