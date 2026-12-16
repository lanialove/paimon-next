import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import Markdown from 'react-markdown';
import type { NewsDetails } from '../data/types';
import { ArticleImage, ArticleLink, articleLink, articleMedia, prepareArticle } from './NewsArticleContent';
import { previewImages } from './NewsPreviewImage';
import { filterNews } from './NewsPage';
import { NewsArticlePage } from './NewsArticlePage';

describe('news article links', () => {
  it('opens transferred sections locally and preserves parameters', () => {
    expect(articleLink('https://murrlestia.ru/calendar?game=genshin#today')).toEqual({ href: '/calendar?game=genshin#today', internal: true });
    expect(articleLink('/news?tag=обновление')?.internal).toBe(true);
    expect(articleLink('#details')).toEqual({ href: '#details', internal: true });
  });

  it('keeps untransferred and external sections on their original sites', () => {
    expect(articleLink('/tierlists/3')).toEqual({ href: '/tierlists/3', internal: true });
    expect(articleLink('/lore#22')).toEqual({ href: '/lore#22', internal: true });
    expect(articleLink('/characters/7')).toEqual({ href: '/character-cards/7', internal: true });
    expect(articleLink('/tierlists/create')?.internal).toBe(false);
    expect(articleLink('/media/files/123')?.internal).toBe(false);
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

  it('offers to play a YouTube video and exposes its direct link before mounting the player', () => {
    const markdown = createElement(Markdown, { components: { a: ({ href, children }) => createElement(ArticleLink, { href }, children) } }, '[Видео из публикации](https://www.youtube.com/embed/v-8PXQzDsRg?enablejsapi=1)');
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, markdown));
    expect(html).toContain('Смотреть видео');
    expect(html).not.toContain('<iframe');
    expect(html).toContain('href="https://www.youtube.com/watch?v=v-8PXQzDsRg"');
  });

  it('moves an imported source link outside the body and keeps the original story and video', () => {
    const body = 'Вступление\r\n\r\n▼YouTube\r\n\r\n[Видео из публикации](https://youtu.be/v-8PXQzDsRg)';
    const result = prepareArticle({
      source: 'hoyolab',
      content: body + '\r\n\r\n---\r\n\r\n[Открыть оригинал на HoYoLAB](https://www.hoyolab.com/article/47663783)',
    });
    expect(result.original?.href).toBe('https://www.hoyolab.com/article/47663783');
    expect(result.content).toContain('Вступление');
    expect(result.content).toContain('[Видео из публикации]');
    expect(result.content).not.toContain('▼YouTube');
    expect(result.content).not.toContain('Открыть оригинал');
  });

  it('recognizes the same cover in relative and absolute URLs and preserves linked images', () => {
    const source = '[![Первое](/media/news/cover.png)](https://example.com/info)\n\n![Второе](/media/news/second.png)';
    const markdown = createElement(Markdown, {
      rehypePlugins: [articleMedia({ coverImage: 'https://murrlestia.ru/media/news/cover.png', description: 'Краткое описание' })],
    }, source);
    const html = renderToStaticMarkup(markdown);
    expect(html.match(/alt="Первое"/g)).toHaveLength(1);
    expect(html).toContain('data-article-priority="true" data-article-linked="true"');
    expect(html).toContain('data-article-priority="false" data-article-linked="false"');
    expect(html).not.toContain('Краткое описание');
  });

  it('keeps the description and cover of a publication whose body cannot be rendered', () => {
    const markdown = createElement(Markdown, {
      skipHtml: true,
      rehypePlugins: [articleMedia({ coverImage: '/media/news/cover.png', description: 'Краткое описание' })],
    }, '<iframe src="https://example.com"></iframe>');
    const html = renderToStaticMarkup(markdown);
    expect(html).toContain('<p>Краткое описание</p>');
    expect(html).toContain('src="https://murrlestia.ru/media/news/cover.png"');
    expect(html).not.toContain('<iframe');
  });

  it('keeps a cover that exists only in metadata after the article lead', () => {
    const markdown = createElement(Markdown, {
      rehypePlugins: [articleMedia({ coverImage: '/media/news/cover.png', description: 'Краткое описание' })],
    }, 'Вступление.\n\nПродолжение.');
    const html = renderToStaticMarkup(markdown);
    expect(html).toMatch(/<p>Вступление\.<\/p>\s*<p><img [^>]+><\/p>\s*<p>Продолжение\.<\/p>/);
    expect(html.match(/src="https:\/\/murrlestia\.ru\/media\/news\/cover\.png"/g)).toHaveLength(1);
  });

  it('reserves known article image dimensions before the file loads', () => {
    const html = renderToStaticMarkup(createElement(ArticleImage, {
      src: '/media/news/cover.webp', alt: 'Обложка', priority: false,
      linked: false, optional: false, width: 1200, height: 600, onZoom: () => undefined,
    }));
    expect(html).toContain('width="1200"');
    expect(html).toContain('height="600"');
    expect(html).toContain('--article-image-width:1200px');
    expect(html).not.toContain('disabled');
  });

  it('uses images from Markdown in order as preview candidates, including linked references', () => {
    const markdown = createElement(Markdown, { skipHtml: true, rehypePlugins: [previewImages] },
      'Вступление\n\n[![Первый кадр][first]](https://example.com)\n\n![Второй кадр](/media/news/second.png)\n\n[first]: /media/news/first.png');
    const html = renderToStaticMarkup(markdown);
    expect(html).toMatch(/<div><img src="\/media\/news\/first\.png" alt="Первый кадр"\/><img src="\/media\/news\/second\.png" alt="Второй кадр"\/><\/div>/);
    expect(html).not.toContain('Вступление');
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
