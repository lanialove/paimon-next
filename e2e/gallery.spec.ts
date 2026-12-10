import { expect, test } from '@playwright/test';
import { NEXT_URL } from './config';

test.use({ baseURL: NEXT_URL });

test('gallery applies multiple games with one server-side OR request', async ({ page }) => {
  const mediaCalls: URL[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.pathname === '/api/v1/media') mediaCalls.push(url);
  });

  await page.goto('/media?type=photo&game=genshin&game=hsr');

  await expect(page.getByRole('link', { name: 'Открыть: E2E Genshin Photo', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Открыть: E2E HSR Photo', exact: true })).toBeVisible();
  expect(mediaCalls).toHaveLength(1);
  expect(mediaCalls[0].searchParams.getAll('game')).toEqual(['genshin', 'hsr']);
  expect(mediaCalls[0].searchParams.get('kind')).toBe('photo');
});
