import { expect, test } from '@playwright/test';
import { NEXT_URL } from './config';

test.use({ baseURL: NEXT_URL });

test('password login returns to wishes and shows the cached account avatar', async ({ page }) => {
  const telegramRequests: string[] = [];
  page.on('request', request => {
    if (request.url().startsWith('https://api.telegram.org/')) telegramRequests.push(request.url());
  });
  await page.route('http://testserver/media/users/*/avatar', async route => {
    await route.continue({ url: route.request().url().replace('http://testserver', 'http://localhost:8010') });
  });

  await page.goto('/wishes?game=hsr');
  await page.getByRole('link', { name: 'Войти в аккаунт' }).click();
  await expect(page).toHaveURL(/\/account\?next=/);
  await page.getByLabel('Логин', { exact: true }).fill('e2e_player');
  await page.getByLabel('Пароль', { exact: true }).fill('E2E-Player-Password-2026!');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();

  await expect(page).toHaveURL('/wishes?game=hsr');
  await expect(page.getByRole('heading', { name: 'Молитвы' })).toBeVisible();
  const avatar = page.locator('.desktop-header .account-avatar');
  await expect(avatar).toBeVisible();
  await expect(avatar).toHaveAttribute('src', /\/media\/users\/\d+\/avatar$/);
  await expect.poll(() => avatar.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Открыть меню' }).click();
  const mobileAvatar = page.locator('.mobile-account .account-avatar');
  await expect(mobileAvatar).toBeVisible();
  await expect.poll(() => mobileAvatar.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

  await page.goto('/account');
  await page.getByRole('button', { name: 'Выйти', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Вход в личный кабинет' })).toBeVisible();
  await expect(page.locator('.desktop-header .account-avatar')).toHaveAttribute('src', /paimon-avatar/);
  expect(telegramRequests).toEqual([]);
});
