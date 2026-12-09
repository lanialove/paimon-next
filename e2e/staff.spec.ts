import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, staffCsrf, staffLogin, staffLogout, STAFF_ACCOUNTS } from './staff';

test('CONTENT sees content sections and cannot open manager API', async ({ page }) => {
  await staffLogin(page, 'content');
  await expect(page.getByRole('link', { name: 'Новости', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Медиа', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Тирлисты', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Игроки и роли', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Рабочие аккаунты', exact: true })).toHaveCount(0);
  expect((await page.request.get('/api/staff/players')).status()).toBe(403);
  await page.goto('/players');
  await expect(page.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible();
});

test('ADMIN cannot manage accounts and dependent game deletion stays blocked', async ({ page }) => {
  await staffLogin(page, 'admin');
  await expect(page.getByRole('link', { name: 'Рабочие аккаунты', exact: true })).toHaveCount(0);
  expect((await page.request.get('/api/staff/accounts')).status()).toBe(403);
  await page.getByRole('link', { name: 'Настройки', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Настройки и справочники' })).toBeVisible();
  const game = page.getByRole('row').filter({ hasText: 'E2E Dependent Game' });
  await expect(game).toContainText('игроки: 1');
  await expect(game).toContainText('события: 1');
  await expect(game.getByRole('button', { name: 'Удалить E2E Dependent Game' })).toBeDisabled();
  expect((await page.request.delete('/api/staff/games/dependent_game', {
    headers: { 'X-CSRF-Token': await staffCsrf(page) },
  })).status()).toBe(409);
  await expect(game).toContainText('E2E Dependent Game');
});

test('failed owner reassignment rolls back and succeeds after freeing a slot', async ({ page }) => {
  await staffLogin(page, 'admin');
  const beforeResponse = await page.request.get(`/api/staff/characters?q=${encodeURIComponent('E2E Исходная роль')}`);
  const before = (await beforeResponse.json()).characters[0];
  const characterId = before.id as number;
  await page.goto('/characters');
  await page.getByLabel('Поиск').fill('E2E Исходная роль');
  await page.getByRole('link', { name: 'Изменить E2E Исходная роль' }).click();
  await page.getByLabel('Отображаемое имя').fill('E2E Изменённая роль');
  await page.getByRole('button', { name: /^Владелец:/ }).click();
  await page.getByRole('searchbox', { name: 'Имя или ID игрока' }).fill('e2e_second_owner');
  await page.locator('.staff-search-select-option').filter({ hasText: 'e2e_second_owner' }).click();
  await page.getByRole('button', { name: 'Сохранить карточку' }).click();
  await expect(page.getByRole('alert')).toContainText('максимальное количество персонажей: 3');
  const rolledBack = await (await page.request.get(`/api/staff/characters/${characterId}`)).json();
  expect(rolledBack.character.name).toBe('E2E Исходная роль');
  expect(rolledBack.character.ownerUserId).toBe(before.owner.id);

  const occupied = (await (await page.request.get(`/api/staff/characters?q=${encodeURIComponent('E2E Занятая роль 0')}`)).json()).characters[0];
  const deleted = await page.request.delete(`/api/staff/characters/${occupied.id}`, {
    headers: { 'X-CSRF-Token': await staffCsrf(page) },
  });
  expect(deleted.ok()).toBeTruthy();
  await page.getByRole('button', { name: 'Сохранить карточку' }).click();
  await expect(page).toHaveURL(/\/characters$/);
  const saved = (await (await page.request.get(`/api/staff/characters/${characterId}`)).json()).character;
  expect(saved.name).toBe('E2E Изменённая роль');
  expect(saved.ownerUserId).toBe(occupied.owner.id);
});

test('deleted account remains visible as audit actor without password details', async ({ page }) => {
  await staffLogin(page, 'owner');
  await page.getByRole('link', { name: 'Рабочие аккаунты', exact: true }).click();
  await page.getByRole('button', { name: 'Создать аккаунт', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Создать рабочий аккаунт' });
  await editor.getByLabel('Имя сотрудника').fill('E2E Removed');
  await editor.getByLabel('Логин').fill(STAFF_ACCOUNTS.removed.login);
  await editor.getByRole('combobox').selectOption('ADMIN');
  await editor.getByLabel('Пароль').fill(STAFF_ACCOUNTS.removed.password);
  await editor.getByRole('button', { name: 'Создать аккаунт', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Рабочий аккаунт создан');

  await staffLogout(page);
  await staffLogin(page, 'removed');
  await page.getByRole('link', { name: 'Настройки', exact: true }).click();
  await page.getByLabel('Название игры').fill('E2E Audit Game');
  await page.getByRole('button', { name: 'Добавить игру' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'E2E Audit Game' })).toBeVisible();
  await staffLogout(page);

  await staffLogin(page, 'owner');
  await page.getByRole('link', { name: 'Рабочие аккаунты', exact: true }).click();
  await page.getByRole('button', { name: 'Удалить E2E Removed', exact: true }).click();
  await page.getByRole('dialog', { name: 'Удалить рабочий аккаунт' }).getByRole('button', { name: 'Удалить аккаунт', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Аккаунт удалён');
  await page.getByRole('link', { name: 'Журнал действий', exact: true }).click();
  await page.getByLabel('Сотрудник').selectOption({ label: 'E2E Removed (e2e_removed)' });
  await expect(page.locator('.staff-table tbody tr')).toHaveCount(1);
  await page.getByText('Показать JSON').click();
  const details = await page.locator('pre').textContent();
  expect(details).toContain('E2E Audit Game');
  expect(details).not.toContain(STAFF_ACCOUNTS.removed.password);
});

test('mobile menu traps focus and remote selector stays inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await staffLogin(page, 'admin');
  await expectNoHorizontalOverflow(page);
  const menuButton = page.getByRole('button', { name: 'Открыть меню' });
  await menuButton.click();
  const menu = page.getByRole('dialog', { name: 'Меню панели' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Обзор', exact: true })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  expect(await page.evaluate(() => document.querySelector('[role="dialog"]')?.contains(document.activeElement))).toBeTruthy();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(menuButton).toBeFocused();

  await page.goto('/characters/new');
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: /^Канонический персонаж:/ }).click();
  await page.getByRole('searchbox', { name: 'Имя или альтернативное имя' }).fill('Удалённый');
  const option = page.locator('.staff-search-select-option').filter({ hasText: 'E2E Удалённый канон' });
  await expect(option).toBeVisible();
  const popup = await page.locator('.staff-search-select-popup').boundingBox();
  expect(popup).not.toBeNull();
  expect(popup!.x).toBeGreaterThanOrEqual(0);
  expect(popup!.x + popup!.width).toBeLessThanOrEqual(390);
  await option.click();
  await expect(page.getByRole('button', { name: /Канонический персонаж: E2E Удалённый канон/ })).toBeVisible();
});

test('news and media skeletons do not overflow a 390 px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await staffLogin(page, 'content');
  for (const path of ['/news', '/media']) {
    let releaseResponse!: () => void;
    const responseGate = new Promise<void>(resolve => {
      releaseResponse = resolve;
    });
    await page.route(`**/api/staff${path}*`, async route => {
      await responseGate;
      await route.continue();
    });
    const navigation = page.goto(path);
    try {
      await expect(page.locator('.skeleton:visible').first()).toBeVisible();
      await expectNoHorizontalOverflow(page);
      expect(await page.locator('.skeleton').evaluateAll(elements => elements.every(element => {
        const rect = element.getBoundingClientRect();
        return rect.width === 0 || (rect.left >= 0 && rect.right <= window.innerWidth);
      }))).toBeTruthy();
    } finally {
      releaseResponse();
      await navigation;
    }
  }
});
