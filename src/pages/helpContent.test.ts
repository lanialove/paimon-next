import { describe, expect, it } from 'vitest';
import { findHelpResults, getPageToc, helpPages, resolveHelpRoute } from './helpContent';

describe('helpContent', () => {
  it('resolves empty and unknown hashes to overview without anchor', () => {
    expect(resolveHelpRoute('').page.id).toBe('overview');
    expect(resolveHelpRoute('').anchorId).toBeNull();
    expect(resolveHelpRoute('#help-top').page.id).toBe('overview');
    expect(resolveHelpRoute('#unknown-anchor').page.id).toBe('overview');
  });

  it('resolves section and subsection hashes to their owning page and anchor', () => {
    const dataPage = resolveHelpRoute('#data');
    expect(dataPage.page.id).toBe('data');
    expect(dataPage.anchorId).toBeNull();

    const browserStorage = resolveHelpRoute('#browser-storage');
    expect(browserStorage.page.id).toBe('data');
    expect(browserStorage.anchorId).toBe('browser-storage');

    const eventDates = resolveHelpRoute('#event-dates');
    expect(eventDates.page.id).toBe('questions');
    expect(eventDates.anchorId).toBe('event-dates');

    const globalSearch = resolveHelpRoute('#global-search');
    expect(globalSearch.page.id).toBe('overview');
    expect(globalSearch.anchorId).toBe('global-search');
  });

  it('builds a nested table of contents for a page', () => {
    const overview = helpPages.find(page => page.id === 'overview')!;
    const toc = getPageToc(overview);
    expect(toc).toEqual([
      { id: 'purpose', title: 'Быстрые ответы', level: 2 },
      { id: 'navigation', title: 'Навигация', level: 2 },
      { id: 'desktop-and-mobile', title: 'Компьютер и телефон', level: 3 },
      { id: 'global-search', title: 'Поиск по всему сайту', level: 3 },
    ]);
  });

  it('finds help results across questions, data, and site sections', () => {
    const bannerResults = findHelpResults('баннер');
    expect(bannerResults.some(item => item.href === '#event-dates')).toBe(true);

    const cookieResults = findHelpResults('cookie');
    expect(cookieResults.some(item => item.href === '#browser-storage')).toBe(true);

    expect(findHelpResults('а')).toEqual([]);
  });

  it('finds the profile answer from everyday wording', () => {
    expect(findHelpResults('как поменять аватар')[0]?.href).toBe('#profile-changes');
    expect(findHelpResults('сменить аву')[0]?.href).toBe('#profile-changes');
  });

  it.each([
    ['как скачать тирлист', '#download-tierlist'],
    ['показать всех персонажей', '#missing-character'],
    ['как удалить работу', '#fix-data'],
    ['как связаться с админом', '#feedback'],
  ])('returns an actionable answer for «%s»', (query, anchor) => {
    expect(findHelpResults(query)[0]?.href).toBe(anchor);
    const { page, anchorId } = resolveHelpRoute(anchor);
    expect('#' + (anchorId ?? page.id)).toBe(anchor);
  });
});
