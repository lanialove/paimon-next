import { expect, test } from '@playwright/test';
import { BACKEND_URL, NEXT_URL } from './config';

for (const width of [1440, 390]) {
  test(`real API serves gallery thumbnails and original viewer media at ${width}px`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const response = await request.get(`${BACKEND_URL}/api/v1/media?kind=photo`);
    expect(response.ok()).toBe(true);
    const payload = await response.json();
    const item = payload.items[0];
    expect(item.thumbnailUrl).toContain(`/media/files/${item.id}/thumbnail`);

    const thumbnail = await request.get(item.thumbnailUrl.replace('http://testserver', BACKEND_URL));
    expect(thumbnail.status()).toBe(200);
    expect(thumbnail.headers()['content-type']).toBe('image/webp');

    await page.route('http://testserver/**', route => route.continue({
      url: route.request().url().replace('http://testserver', BACKEND_URL),
    }));
    await page.goto(`${NEXT_URL}/media?type=photo`);
    const tile = page.locator('.art-tile').first();
    const preview = tile.locator('img');
    await expect(preview).toHaveAttribute('src', item.thumbnailUrl);
    await expect.poll(() => preview.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

    await tile.getByRole('link').click();
    await page.getByRole('button', { name: 'Открыть изображение на весь экран' }).click();
    const original = page.locator('.viewer-stage img');
    await expect(original).toHaveAttribute('src', item.image);
    await expect.poll(() => original.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  });
}
