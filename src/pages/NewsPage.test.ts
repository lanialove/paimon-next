import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import Markdown from 'react-markdown';
import { ArticleLink, NewsArticlePage, articleLink } from './NewsPage';

describe('news article links', () => {
  it('opens transferred sections locally and preserves parameters', () => {
    expect(articleLink('https://murrlestia.ru/calendar?game=genshin#today')).toEqual({ href: '/calendar?game=genshin#today', internal: true });
    expect(articleLink('/news?tag=обновление')?.internal).toBe(true);
    expect(articleLink('#details')).toEqual({ href: '#details', internal: true });
  });

  it('keeps untransferred and external sections on their original sites', () => {
    expect(articleLink('/tierlists/3')).toEqual({ href: 'https://murrlestia.ru/tierlists/3', internal: false });
    expect(articleLink('https://example.com/calendar')?.internal).toBe(false);
    expect(articleLink('javascript:alert(1)')).toBeNull();
  });

  it('renders the calendar call to action as a local pill with an icon', () => {
    const markdown = createElement(Markdown, { components: { a: ({ href, children }) => createElement(ArticleLink, { href }, children) } }, '[Открыть календарь](https://murrlestia.ru/calendar)');
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, markdown));
    expect(html).toContain('href="/calendar"');
    expect(html).toContain('community-article-action');
    expect(html).toContain('<svg');
  });

  it('keeps the return control available while the article is loading', () => {
    const article = createElement(Routes, null, createElement(Route, { path: '/news/:id', element: createElement(NewsArticlePage) }));
    const html = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/news/4'] }, article));
    expect(html).toContain('community-news-back');
    expect(html).toContain('href="/news"');
    expect(html).toContain('Все новости');
  });
});
