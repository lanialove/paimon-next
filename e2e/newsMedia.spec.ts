import { expect, test } from '@playwright/test';
import { BACKEND_URL, NEXT_URL } from './config';

for (const width of [1440, 390]) {
  test(`real news API reserves local image dimensions at ${width}px`, async ({ page, request }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const listResponse = await request.get(`${BACKEND_URL}/api/v1/news`);
    expect(listResponse.ok()).toBe(true);
    const list = await listResponse.json();
    const summary = list.find((item: { title: string }) => item.title === 'E2E News Media');
    expect(summary).toBeDefined();

    const detailResponse = await request.get(`${BACKEND_URL}/api/v1/news/${summary.id}`);
    expect(detailResponse.ok()).toBe(true);
    const post = await detailResponse.json();
    expect(post.media).toHaveLength(1);
    const dimensions = post.media[0];
    expect(dimensions.width).toBeGreaterThan(0);
    expect(dimensions.height).toBeGreaterThan(0);

    await page.route('http://testserver/**', route => route.continue({
      url: route.request().url().replace('http://testserver', BACKEND_URL),
    }));
    await page.goto(`${NEXT_URL}/news/${summary.id}`);
    const image = page.locator('.community-article-image img').first();
    await expect(image).toHaveAttribute('width', String(dimensions.width));
    await expect(image).toHaveAttribute('height', String(dimensions.height));
    await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  });
}
