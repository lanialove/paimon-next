import { expect, test, type Page } from '@playwright/test';
import { STAFF_URL } from './config';

test.use({ baseURL: STAFF_URL, reducedMotion: 'reduce' });

async function mockAuthenticatedStaff(page: Page) {
  await page.route('**/api/staff/auth/session', route => route.fulfill({
    json: {
      authenticated: true,
      csrfToken: 'test-csrf',
      account: { id: 1, login: 'admin', displayName: 'Админ', role: 'ADMIN' },
      permissions: ['panel:manage'],
    },
  }));
}

test('staff login sets login title and retries failed preauth', async ({ page }) => {
  let preauthCalls = 0;
  await page.route('**/api/staff/auth/session', route => route.fulfill({
    json: { authenticated: false },
  }));
  await page.route('**/api/staff/auth/preauth', route => {
    preauthCalls += 1;
    if (preauthCalls === 1) return route.fulfill({ status: 503, json: { detail: 'Временный сбой' } });
    return route.fulfill({ json: { preauthToken: 'ok-token' } });
  });

  await page.goto('/login');
  await expect(page).toHaveTitle('Murrlestia Staff — вход');
  await expect(page.getByRole('alert')).toContainText('Временный сбой');
  const submit = page.getByRole('button', { name: 'Войти' });
  await expect(submit).toBeDisabled();
  await page.getByRole('button', { name: 'Повторить' }).click();
  await expect(submit).toBeEnabled();
  expect(preauthCalls).toBe(2);
});

test('staff unknown route title, confirm dialogs, and tag detail error retry work cleanly', async ({ page }) => {
  await mockAuthenticatedStaff(page);
  let deleteGameCalls = 0;
  let cancelHelpCalls = 0;
  let tagDetailCalls = 0;

  await page.route('**/api/staff/games', route => route.fulfill({
    json: {
      games: [{
        code: 'custom', name: 'Тестовая игра', userCount: 0,
        dependencies: {}, canDelete: true, deleteReason: '',
      }],
      automaticCalendarGames: ['genshin'],
    },
  }));
  await page.route('**/api/staff/games/custom', route => {
    deleteGameCalls += 1;
    return route.fulfill({ json: { deleted: true } });
  });
  await page.route('**/api/staff/assistance**', route => {
    if (route.request().url().includes('/cancel')) {
      cancelHelpCalls += 1;
      return route.fulfill({ json: { id: 7, status: 'CANCELLED' } });
    }
    return route.fulfill({
      json: {
        games: [{ code: 'genshin', name: 'Genshin Impact' }],
        modes: [],
        helpers: [],
        requests: [{
          id: 7, requesterId: 1, requesterTag: 'Игрок', gameCode: 'genshin', gameName: 'Genshin Impact',
          modeName: 'Босс', helperId: null, helperTag: null, status: 'PENDING',
          scheduledFor: null, createdAt: '2026-12-10T10:00:00Z', canCancel: true,
        }],
        statusLabels: { PENDING: 'Ожидает' },
      },
    });
  });
  await page.route('**/api/staff/tags', route => route.fulfill({
    json: {
      tags: [{ id: 1, name: 'арт', status: 'ACTIVE', aliases: [], usages: 2, subscriptions: 1 }],
      tagOptions: [],
      characters: [],
    },
  }));
  await page.route('**/api/staff/tags/1', route => {
    tagDetailCalls += 1;
    if (tagDetailCalls === 1) return route.fulfill({ status: 500, json: { detail: 'Ошибка тега' } });
    return route.fulfill({
      json: {
        tag: { id: 1, name: 'арт', status: 'ACTIVE', aliases: [], usages: 2, subscriptions: 1 },
        characters: [],
      },
    });
  });

  await page.goto('/missing-staff-page');
  await expect(page).toHaveTitle('Murrlestia Staff — страница не найдена');
  await expect(page.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('button', { name: 'Удалить Тестовая игра' }).click();
  const gameDialog = page.getByRole('dialog', { name: 'Удалить игру «Тестовая игра»?' });
  await expect(gameDialog).toBeVisible();
  await expect(gameDialog.getByRole('button', { name: 'Отмена' })).toBeFocused();
  await gameDialog.getByRole('button', { name: 'Отмена' }).click();
  await expect(gameDialog).toHaveCount(0);
  expect(deleteGameCalls).toBe(0);

  await page.goto('/assistance');
  await page.getByRole('button', { name: 'Отменить' }).click();
  const helpDialog = page.getByRole('dialog', { name: 'Отменить заявку #7?' });
  await expect(helpDialog).toBeVisible();
  await helpDialog.getByRole('button', { name: 'Отменить заявку' }).click();
  await expect.poll(() => cancelHelpCalls).toBe(1);

  await page.goto('/tags');
  await page.getByRole('button', { name: '#арт' }).click();
  const tagDialog = page.getByRole('dialog');
  await expect(tagDialog.getByRole('alert')).toContainText('Ошибка тега');
  await tagDialog.getByRole('button', { name: 'Повторить' }).click();
  await expect(tagDialog.getByRole('heading', { name: '#арт' })).toBeVisible();
  expect(tagDetailCalls).toBe(2);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});
