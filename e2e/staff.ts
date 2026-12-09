import { expect, type Page } from '@playwright/test';

export const STAFF_ACCOUNTS = {
  owner: { login: 'e2e_owner', password: 'E2E-Owner-Password-2026!' },
  admin: { login: 'e2e_admin', password: 'E2E-Admin-Password-2026!' },
  content: { login: 'e2e_content', password: 'E2E-Content-Password-2026!' },
  removed: { login: 'e2e_removed', password: 'E2E-Removed-Password-2026!' },
} as const;

export async function staffLogin(page: Page, account: keyof typeof STAFF_ACCOUNTS) {
  const credentials = STAFF_ACCOUNTS[account];
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Вход для команды' })).toBeVisible();
  await page.getByLabel('Логин').fill(credentials.login);
  await page.getByLabel('Пароль').fill(credentials.password);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Обзор сообщества' })).toBeVisible();
}

export async function staffLogout(page: Page) {
  await page.getByRole('button', { name: 'Выйти', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Вход для команды' })).toBeVisible();
}

export async function staffCsrf(page: Page) {
  const response = await page.request.get('/api/staff/auth/session');
  expect(response.ok()).toBeTruthy();
  const session = await response.json();
  return session.csrfToken as string;
}

export async function expectNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
}
