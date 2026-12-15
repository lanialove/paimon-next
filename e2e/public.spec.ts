import { expect, test, type Page } from '@playwright/test';
import { NEXT_URL } from './config';

test.use({ baseURL: NEXT_URL, reducedMotion: 'reduce' });

const news = Array.from({ length: 72 }, (_, i) => ({
  id: String(i + 1), title: 'Выпуск ' + (i + 1), publishedAt: '2026-12-10', description: '',
  source: i < 3 ? 'community' : 'hoyolab', gameCode: i < 3 ? undefined : ['genshin', 'hsr', 'hi3', 'petitplanet', 'zzz'][i % 5],
}));
const photo = { id: '1', kind: 'photo', image: '/assets/paimon-logo.svg',
  thumbnailUrl: '/assets/media-01.webp', alt: 'Пейзаж',
  width: 300, height: 200, tags: [], gameCodes: ['genshin'], publishedAt: '2026-12-10' };
const character = { id: 'one', name: 'Герой', game: 'genshin', image: photo.image, availability: 'playable',
  region: { id: 'r', name: 'Регион' }, element: { id: 'e', name: 'Стихия' }, gender: { id: 'g', name: 'Пол' }, affiliations: [] };
const roles = ['one', 'missing'].map((catalogId, i) => ({
  id: i + 1, catalogId, name: 'Роль ' + (i + 1), gameCode: 'genshin', href: '/character-cards/' + (i + 1),
  affiliations: [], tags: [], owner: { name: 'Игрок', href: '/users/1' },
}));

async function mockApi(page: Page, failures: string[] = []) {
  const calls: string[] = [];
  await page.route('**/test-avatar.webp', route => {
    calls.push('avatar');
    return route.fulfill({ status: 500, body: '' });
  });
  await page.route('**/api/**', async route => {
    const { pathname, search } = new URL(route.request().url());
    const path = pathname.replace('/api/v1', '');
    calls.push(path + search);
    const headers = { 'access-control-allow-origin': '*' };
    if (failures.includes(path)) return route.fulfill({ status: 503, json: {}, headers });
    let json: unknown = [];
    if (path === '/api/auth/session') json = { authenticated: false };
    if (path === '/news') json = news;
    if (path.startsWith('/news/')) json = { ...news[Number(path.slice(6)) - 1], content: 'Текст новости',
      tags: path === '/news/72' ? ['редкий'] : [] };
    if (path === '/media') {
      const album = new URLSearchParams(search).get('kind') === 'photo' && !search.includes('game=');
      const items = album ? [photo, { ...photo, id: '9', alt: 'Другая работа' }] : [photo];
      json = { items, page: 1, pages: 1, total: items.length };
    }
    if (path === '/media/1') json = photo;
    if (path === '/media/9') json = { ...photo, id: '9', alt: 'Другая работа' };
    if (path === '/character-catalog') json = [character];
    const player = { slug: '1', name: 'Игрок', avatar: '/test-avatar.webp', characters: roles };
    if (path === '/players') json = [player];
    if (path === '/players/1') json = { ...player, media: [], tierlists: [], news: [] };
    const tierlistSummary = {
      id: 1, title: 'Топ героев', authorNote: 'Личный рейтинг',
      owner: { id: 1, name: 'Игрок', href: '/users/1' },
      games: ['Genshin Impact'], rankedCount: 1, totalCount: 1,
      updatedAt: '2026-12-10T12:00:00Z', href: '/tierlists/1',
      previewRows: [{ tier: 'S', characters: [character] }],
    };
    if (path === '/tierlists') json = [tierlistSummary];
    if (path === '/tierlists/1') json = {
      ...tierlistSummary,
      entries: [{ characterId: 'one', tier: 'S', position: 0, character }],
      tierDescriptions: { S: 'Любимые персонажи' },
    };
    if (path === '/insights') json = {
      years: ['2026'], selected_period: 'all',
      insights: {
        messages: 120, words: 40, authors: 5, date_range: '2026', first_date: '2026-01-01', last_date: '2026-12-10',
        map: {
          nodes: [
            { word: 'паймон', count: 50, x: 0.3, y: 0.4, community: 0, related: [{ word: 'молитвы', count: 15, score: 0.8 }] },
            { word: 'молитвы', count: 30, x: 0.7, y: 0.6, community: 1, related: [{ word: 'паймон', count: 15, score: 0.8 }] },
          ],
          edges: [{ source: 'паймон', target: 'молитвы', count: 15, score: 0.8 }],
        },
      },
    };
    if (path === '/search') json = { query: new URLSearchParams(search).get('q'),
      groups: { news: [{ kind: 'news', id: '1', title: 'Новость из поиска', href: '/news/1' }] } };
    if (path.startsWith('/characters/')) json = roles[Number(path.split('/').pop()) - 1];
    if (path.startsWith('/calendar/feeds/')) {
      const now = Math.floor(Date.now() / 1000);
      json = { events: [{ id: 1, name: 'Событие', start_time: now - 60, end_time: now + 86400 }], banners: [], challenges: [] };
    }
    if (path.startsWith('/calendar/versions/')) json = { version: '4.1', startTime: '2020-01-01T00:00:00Z', endTime: '2099-12-31T00:00:00Z' };
    return route.fulfill({ json, headers });
  });
  return calls;
}

test.afterEach(async ({ page }) => {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test('one failed preview leaves the rest of the news feed available', async ({ page }) => {
  const calls = await mockApi(page, ['/news/1']);
  await page.goto('/news');
  await expect.poll(() => calls.includes('/news/1')).toBe(true);
  await expect(page.getByRole('link', { name: 'Выпуск 2', exact: true })).toBeVisible();
  expect(calls.filter(path => path === '/news')).toHaveLength(1);
});

test('home opens the chosen photo and restores it after returning from the gallery', async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Внизу ещё есть' }).click();
  await expect(page.getByRole('heading', { name: 'Паймон на связи!' })).toBeVisible();
  await expect(page.locator('.sparkles > span')).toHaveCount(3);
  const photoLink = page.locator('#album a.album-target');
  await expect(photoLink).toBeVisible();
  const first = await photoLink.getAttribute('href');
  await page.getByRole('button', { name: 'Следующая работа' }).click();
  await expect(photoLink).not.toHaveAttribute('href', first!);
  const selected = await photoLink.getAttribute('href');
  expect(calls.some(path => /^\/(news|insights|lore)/.test(path))).toBe(false);
  await photoLink.click();
  await expect(page.locator('.selected-art')).toBeVisible();
  await page.goBack();
  await expect(photoLink).toHaveAttribute('href', selected!);
  await expect(photoLink).toBeInViewport();
  await expect(photoLink).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(photoLink).toHaveAttribute('href', first!);
  await expect(photoLink).toBeFocused();
});

test('home retries a failed album without loading unrelated feeds', async ({ page }) => {
  const failures = ['/media'];
  const calls = await mockApi(page, failures);
  await page.goto('/');
  await page.locator('#album').scrollIntoViewIfNeeded();
  await expect(page.getByText('Не удалось открыть альбом')).toBeVisible();
  failures.length = 0;
  await page.getByRole('button', { name: 'Попробовать снова' }).click();
  await expect(page.locator('a.album-target')).toBeVisible();
  expect(calls.filter(path => path.startsWith('/media?'))).toHaveLength(2);
});

test('home shows active banners, opens details and returns to the selected game', async ({ page }) => {
  const failures = ['/calendar/feeds/starrail'];
  const calls = await mockApi(page, failures);
  const now = Math.floor(Date.now() / 1000);
  const dates = { start_time: now - 60, end_time: now + 86400 };
  await page.route('**/calendar/feeds/genshin', route => route.fulfill({ json: {
    banners: [
      { id: 1, ...dates, characters: [{ id: 1, name: 'Путешественница', rarity: 5 }] },
      { id: 2, ...dates, name: 'Молитва оружия', weapons: [{ id: 2, name: 'Меч', rarity: 5 }] },
      { id: 3, ...dates, end_time: now - 1, characters: [{ id: 3, name: 'Прошлый герой', rarity: 5 }] },
    ],
    events: [{ id: 1, ...dates, name: 'Скорый финал' }, { id: 2, ...dates, start_time: now + 60, name: 'Будущее' }],
    challenges: [{ id: 3, ...dates, name: 'Испытание', end_time: now + 3600 }],
  }, headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('/');
  const games = page.locator('#games');
  await games.scrollIntoViewIfNeeded();
  const hero = games.getByRole('button', { name: 'Путешественница' });
  await expect(hero).toBeVisible();
  await expect(games.locator('.game-deadline')).toHaveCount(1);
  await expect(games.locator('.game-hero')).toHaveCount(1);
  await expect(games.locator('.game-activity')).toHaveCount(2);
  await expect(games.locator('.game-activity').first()).toContainText('Испытание');
  expect(calls.some(path => path.startsWith('/calendar/feeds/'))).toBe(false);
  for (const [button, title] of [
    [hero, 'Путешественница'], [games.locator('.game-extra'), 'Молитва оружия'],
    [games.locator('.game-activity').first(), 'Испытание'],
  ] as const) {
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
  }
  const rail = games.getByRole('button', { name: 'Honkai: Star Rail' });
  await rail.click();
  await expect(games.getByText('Не удалось загрузить расписание')).toBeVisible();
  failures.length = 0;
  await games.getByRole('button', { name: 'Попробовать снова' }).click();
  await expect(games.locator('.game-activity')).toContainText('Событие');
  const calendar = games.getByRole('link', { name: 'Открыть календарь' });
  await calendar.click();
  await expect(page).toHaveURL(url => url.pathname === '/calendar' && url.searchParams.get('game') === 'Honkai: Star Rail');
  await expect(page.locator('.calendar-page .calendar-game-choice.is-selected')).toHaveText('Honkai: Star Rail');
  await page.goBack();
  await expect(rail).toHaveAttribute('aria-pressed', 'true');
  await expect(calendar).toBeFocused();
});

test('loads nearby news, restores keyboard focus and avoids repeat reads', async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto('/news');
  const first = page.getByRole('link', { name: 'Выпуск 1', exact: true });
  await expect(first).toBeVisible();
  await expect.poll(() => calls.includes('/news/1')).toBe(true);
  expect(calls.filter(path => path.startsWith('/news/')).length).toBeLessThan(24);
  await first.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.community-article h1')).toHaveText('Выпуск 1');
  await page.goBack();
  await expect(first).toBeFocused();
  expect(calls.filter(path => path === '/news/1')).toHaveLength(1);
  expect(calls.filter(path => path === '/api/auth/session')).toHaveLength(1);
});

test('tag filtering includes the last post, even when one detail fails', async ({ page }) => {
  await mockApi(page, ['/news/1']);
  await page.goto('/news?tag=редкий');
  await expect(page.locator('.community-news-card-link')).toHaveCount(1, { timeout: 15000 });
  await expect(page.getByRole('link', { name: 'Выпуск 72' })).toBeVisible();
  await expect(page.getByText('Часть новостей по тегу могла не загрузиться.')).toBeVisible();
});

test('a gallery click uses the loaded item and restores focus, deep links still work', async ({ page }) => {
  const calls = await mockApi(page, ['/media/1']);
  await page.goto('/media?type=photo&game=genshin&game=hsr');
  const link = page.getByRole('link', { name: 'Открыть: Пейзаж', exact: true });
  await link.click();
  await expect(page.locator('.selected-art')).toBeVisible();
  expect(calls).not.toContain('/media/1');
  await page.keyboard.press('Escape');
  await expect(link).toBeFocused();
  await expect(page).toHaveURL(/media\?type=photo&game=genshin&game=hsr$/);
  expect(calls).not.toContain('/character-catalog');
  expect(calls).not.toContain('/tags');
  expect(calls).not.toContain('/games');
  await page.getByRole('button', { name: /^Фильтры/ }).click();
  await expect.poll(() => calls.filter(path => ['/games', '/tags', '/character-catalog'].includes(path))).toHaveLength(3);
  await page.goto('/media/9');
  await expect(page.locator('.selected-art')).toHaveAttribute('aria-label', 'Другая работа');
  expect(calls.filter(x => x === '/media/9')).toHaveLength(1);
});

test('gallery and album use thumbnails while the full viewer keeps the original', async ({ page }) => {
  await mockApi(page);
  await page.goto('/media');
  const tile = page.locator('.art-tile');
  await expect(tile.locator('img')).toHaveAttribute('src', '/assets/media-01.webp');
  await tile.getByRole('link').click();
  await expect(page.locator('.selected-art img')).toHaveAttribute('src', '/assets/media-01.webp');
  await page.getByRole('button', { name: 'Открыть изображение на весь экран' }).click();
  await expect(page.locator('.viewer-stage img')).toHaveAttribute('src', '/assets/paimon-logo.svg');
  await page.keyboard.press('Escape');
  await page.goto('/');
  await page.locator('#album').scrollIntoViewIfNeeded();
  await expect(page.locator('#album .album-print[data-slot="0"] img')).toHaveAttribute('src', '/assets/media-01.webp');
});

test('gallery and album fall back to originals when thumbnails fail', async ({ page }) => {
  await mockApi(page);
  await page.route('**/assets/media-01.webp', route => route.fulfill({ status: 500, body: '' }));
  await page.goto('/media');
  await expect(page.locator('.art-tile img')).toHaveAttribute('src', '/assets/paimon-logo.svg');
  await page.goto('/');
  await page.locator('#album').scrollIntoViewIfNeeded();
  await expect(page.locator('#album .album-print[data-slot="0"] img')).toHaveAttribute('src', '/assets/paimon-logo.svg');
});

test('a failed gallery image keeps its dimensions and its navigation', async ({ page }) => {
  await mockApi(page);
  await page.route('**/assets/media-01.webp', route => route.fulfill({ status: 500, body: '' }));
  await page.route('**/assets/paimon-logo.svg', route => route.fulfill({ status: 500, body: '' }));
  await page.goto('/media');
  const tile = page.locator('.art-tile');
  const image = tile.getByRole('img', { name: 'Изображение недоступно' });
  await expect(image).toBeVisible();
  expect(await image.evaluate(el => el.clientWidth / el.clientHeight)).toBeCloseTo(1.5, 1);
  await tile.getByRole('link').click();
  await expect(page.locator('.selected-art').getByRole('img', { name: 'Изображение недоступно' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tile.getByRole('link')).toBeFocused();
});

test('failed deep link keeps the gallery usable and retries only the missing item', async ({ page }) => {
  const failures = ['/media/9'];
  const calls = await mockApi(page, failures);
  await page.goto('/media/9');
  await expect(page.getByText('Не удалось открыть материал')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Открыть: Пейзаж', exact: true })).toBeVisible();
  failures.length = 0;
  await page.getByRole('button', { name: 'Попробовать снова' }).click();
  await expect(page.locator('.selected-art')).toHaveAttribute('aria-label', 'Другая работа');
  expect(calls.filter(path => path.startsWith('/media?'))).toHaveLength(1);
  expect(calls.filter(path => path === '/media/9')).toHaveLength(2);
});

test('catalog does not require the player directory, hidden canonicals have no link', async ({ page }) => {
  const calls = await mockApi(page, ['/players']);
  await page.goto('/characters');
  await expect(page.locator('a[href="/characters/one"]')).toBeVisible();
  expect(calls).not.toContain('/players');
  await page.goto('/users/1');
  await expect(page.getByText('Каноническая страница')).toHaveCount(1);
  await expect(page.locator('a[href="/characters/one"]')).toBeVisible();
  await expect(page.locator('a[href="/characters/missing"]')).toHaveCount(0);
  await page.locator('a[href="/character-cards/2"]').click();
  await expect(page.getByRole('heading', { name: 'Роль 2' })).toBeVisible();
  await expect(page.locator('a[href="/characters/missing"]')).toHaveCount(0);
  expect(calls.filter(path => path === '/character-catalog')).toHaveLength(2);
});

test('can reset a failed linked filter without losing the character catalog', async ({ page }) => {
  const calls = await mockApi(page, ['/players']);
  await page.goto('/characters?linked=1');
  await expect(page.getByText('Не удалось загрузить связи с игроками')).toBeVisible();
  await page.getByRole('button', { name: 'Сбросить', exact: true }).click();
  await expect(page.locator('a[href="/characters/one"]')).toBeVisible();
  expect(calls.filter(path => path === '/character-catalog')).toHaveLength(1);
  expect(calls.filter(path => path === '/players')).toHaveLength(1);
});

test('returns to filtered players, restoring focus without re-requesting a broken avatar', async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto('/users?sort=name-desc');
  const player = page.locator('#players-profile-1');
  await expect(player.locator('.player-portrait').first()).toHaveText('И');
  await player.click();
  await expect(page.locator('.player-identity .player-portrait')).toHaveText('И');
  await page.locator('.player-back').click();
  await expect(page).toHaveURL(/users\?sort=name-desc$/);
  await expect(player).toBeFocused();
  expect(calls.filter(path => path === 'avatar')).toHaveLength(1);
  expect(calls.filter(path => path === '/players')).toHaveLength(1);
});

test('keyboard search opens a migrated route from home and reuses the query', async ({ page }) => {
  const calls = await mockApi(page);
  await page.goto('/');
  await expect(page.locator('#hello')).toBeAttached();
  const field = page.getByRole('searchbox', { name: 'Поиск по сайту' });
  for (const action of ['Escape', 'Enter']) {
    await page.keyboard.press('Control+k');
    await expect(field).toBeFocused();
    await field.fill('новости');
    await expect(page.locator('.results-pane a[href="/news"]')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Новость из поиска' })).toBeVisible();
    await field.press(action);
    await expect(field).toHaveCount(0);
  }
  await expect(page).toHaveURL(/\/news$/);
  expect(calls.filter(path => path.startsWith('/search?'))).toHaveLength(1);
});

test('game switch reuses fresh schedules despite a failed third feed', async ({ page }) => {
  const calls = await mockApi(page, ['/calendar/feeds/zenless']);
  await page.goto('/calendar?view=list&game=Genshin%20Impact');
  await expect(page.locator('.calendar-version')).toBeVisible();
  for (const name of ['Honkai: Star Rail', 'Genshin Impact']) {
    const button = page.locator('.calendar-game-choice').filter({ hasText: name });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => calls.includes('/calendar/versions/' + (name === 'Genshin Impact' ? 'ys' : 'sr'))).toBe(true);
    await expect(page.locator('.calendar-version')).toBeVisible();
  }
  expect(calls.filter(path => path.startsWith('/calendar/versions/'))).toEqual(['/calendar/versions/ys', '/calendar/versions/sr']);
});

test('gallery viewer resets on browser back so clicking a tile does not reopen fullscreen', async ({ page }) => {
  await mockApi(page);
  await page.goto('/media');
  const tile = page.locator('.art-tile').first();
  await tile.getByRole('link').click();
  await expect(page.locator('.selected-art')).toBeVisible();
  await page.getByRole('button', { name: 'Открыть изображение на весь экран' }).click();
  await expect(page.locator('dialog.image-viewer[open]')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/media$/);
  await expect(page.locator('dialog.image-viewer[open]')).toHaveCount(0);
  await tile.getByRole('link').click();
  await expect(page.locator('.selected-art')).toBeVisible();
  await expect(page.locator('dialog.image-viewer[open]')).toHaveCount(0);
});

test('search ArrowDown focuses the first recent query chip instead of clear history', async ({ page }) => {
  await mockApi(page);
  await page.goto('/');
  await expect(page.locator('#hello')).toBeAttached();
  await page.evaluate(() => localStorage.setItem('paimon-search-history', JSON.stringify(['паймон'])));
  await page.keyboard.press('Control+k');
  const field = page.getByRole('searchbox', { name: 'Поиск по сайту' });
  await expect(field).toBeFocused();
  await field.press('ArrowDown');
  await expect(page.locator('.search-recent-list button', { hasText: 'паймон' })).toBeFocused();
});

test('wishes and 404 routes update document title', async ({ page }) => {
  await mockApi(page);
  await page.goto('/wishes');
  await expect(page.getByRole('heading', { name: 'Молитвы' })).toBeVisible();
  await expect(page).toHaveTitle('Молитвы — Paimon');
  await page.goto('/no-such-page-here');
  await expect(page.getByRole('heading', { name: 'Страница не найдена' })).toBeVisible();
  await expect(page).toHaveTitle('Страница не найдена — Paimon');
});

test('tierlists, commands, help, and insights routes render cleanly', async ({ page }) => {
  await mockApi(page);
  await page.goto('/tierlists');
  await expect(page.getByRole('link', { name: /Топ героев/ })).toBeVisible();
  await page.getByRole('link', { name: /Топ героев/ }).click();
  await expect(page.getByRole('heading', { name: 'Топ героев' })).toBeVisible();
  await expect(page.getByText('Личный рейтинг')).toBeVisible();
  await page.goto('/commands');
  await expect(page.getByRole('heading', { name: /Команды/ })).toBeVisible();
  await page.goto('/help');
  await expect(page.getByRole('searchbox', { name: 'Поиск по справке' })).toBeVisible();
  await page.goto('/insights');
  await expect(page.locator('#main svg').first()).toBeVisible();
});

test('account exposes internal wishes link and sends empty current_password on initial password setup', async ({ page }) => {
  await mockApi(page);
  let submittedBody: Record<string, unknown> | null = null;
  await page.route('**/api/auth/session', route => route.fulfill({
    json: {
      authenticated: true,
      csrfToken: 'test-csrf',
      user: { id: 1, tag: 'Игрок', slug: '1', avatarUrl: null },
      methods: { telegram: true, password: false, login: null },
    },
  }));
  await page.route('**/api/auth/password/set', async route => {
    submittedBody = JSON.parse(route.request().postData() ?? '{}');
    await route.fulfill({
      json: {
        session: {
          authenticated: true,
          csrfToken: 'test-csrf',
          user: { id: 1, tag: 'Игрок', slug: '1', avatarUrl: null },
          methods: { telegram: true, password: true, login: 'traveler' },
        },
      },
    });
  });
  await page.goto('/account');
  const wishesLink = page.locator('#main').getByRole('link', { name: 'Молитвы' });
  await expect(wishesLink).toHaveAttribute('href', '/wishes');
  await page.locator('summary', { hasText: 'Логин и пароль' }).click();
  await page.getByLabel('Логин').fill('traveler');
  await page.getByLabel('Пароль', { exact: true }).fill('very-strong-password-15');
  await page.getByLabel('Повторите пароль').fill('very-strong-password-15');
  await page.getByRole('button', { name: 'Сохранить пароль' }).click();
  await expect(page.getByRole('status')).toContainText('Пароль сохранён.');
  expect(submittedBody).toMatchObject({ login: 'traveler', current_password: '' });
});

test('calendar timeline date picker exposes aria-controls and restores focus on Escape', async ({ page }) => {
  await mockApi(page);
  await page.goto('/calendar?view=timeline');
  const trigger = page.locator('.calendar-jump');
  await expect(trigger).toBeVisible();
  const controlsId = await trigger.getAttribute('aria-controls');
  expect(controlsId).toBeTruthy();
  await trigger.click();
  await expect(page.locator('#' + controlsId)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#' + controlsId)).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
