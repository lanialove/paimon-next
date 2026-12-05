import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import Markdown from 'react-markdown';
import type { NewsDetails } from '../data/types';
import { ArticleLink, NewsArticlePage, articleLink, filterNews } from './NewsPage';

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

  it('renders an imported video as an onsite player', () => {
    const markdown = createElement(Markdown, { components: { a: ({ href, children }) => createElement(ArticleLink, { href }, children) } }, '[Видео из публикации](https://example.com/video.mp4)');
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, markdown));
    expect(html).toContain('<video');
    expect(html).toContain('src="https://example.com/video.mp4"');
    expect(html).toContain('controls');
    expect(html).toContain('preload="metadata"');
  });

  it('renders HoYoLAB YouTube videos through the privacy-enhanced player', () => {
    const markdown = createElement(Markdown, { components: { a: ({ href, children }) => createElement(ArticleLink, { href }, children) } }, '[Видео из публикации](https://www.youtube.com/embed/v-8PXQzDsRg?enablejsapi=1)');
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, markdown));
    expect(html).toContain('<iframe');
    expect(html).toContain('src="https://www.youtube-nocookie.com/embed/v-8PXQzDsRg?rel=0"');
    expect(html).toContain('allowFullScreen');
  });

  it('combines game and tag filters', () => {
    const post = (id: string, source: 'community' | 'hoyolab', gameCode: string | undefined, tags: string[]): NewsDetails => ({
      id, title: id, description: '', publishedAt: '2026-12-05', source, gameCode, tags, content: '',
    });
    const posts = [
      post('community', 'community', undefined, ['обновление']),
      post('genshin', 'hoyolab', 'genshin', ['событие']),
      post('hsr', 'hoyolab', 'hsr', ['событие']),
      post('zzz', 'hoyolab', 'zzz', ['событие']),
    ];
    expect(filterNews(posts, 'genshin', '').map(item => item.id)).toEqual(['genshin']);
    expect(filterNews(posts, 'zzz', '').map(item => item.id)).toEqual(['zzz']);
    expect(filterNews(posts, 'community', '').map(item => item.id)).toEqual(['community']);
    expect(filterNews(posts, '', 'событие').map(item => item.id)).toEqual(['genshin', 'hsr', 'zzz']);
    expect(filterNews(posts, 'genshin', 'событие').map(item => item.id)).toEqual(['genshin']);
    expect(filterNews(posts, 'genshin', 'обновление')).toEqual([]);
  });
});
