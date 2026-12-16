import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Root } from 'hast';
import type { NewsDetails } from '../../data/types';
import { articleMedia } from '../../pages/NewsArticleContent';
import { UpdatePopover } from './UpdatePopover';

const samplePost: NewsDetails = {
  id: '87',
  title: 'Альбом дня и расписание событий',
  description: 'Главная страница получила две новые секции и быстрый переход в календарь.',
  publishedAt: '2026-12-12',
  source: 'community',
  coverImage: 'https://cdn.example.com/news-cover.webp',
  coverAlt: 'Обложка новости',
  content: 'Добавили подборку работ дня и список ближайших баннеров.\n\n![скрин](https://cdn.example.com/inline.webp)',
  tags: ['обновление'],
};

describe('UpdatePopover', () => {
  it('renders title, badge, date, description, controls, card-surface, and branded placeholder without middle dot', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <UpdatePopover post={samplePost} onClose={() => {}} />
      </MemoryRouter>,
    );

    expect(html).toContain('modal-dialog--feature');
    expect(html).toContain('card-surface');
    expect(html).toContain('Обновление');
    expect(html).toContain('2026-12-12');
    expect(html).toContain('Альбом дня и расписание событий');
    expect(html).toContain('Главная страница получила две новые секции');
    expect(html).toContain('aria-label="Закрыть"');
    expect(html).toContain('Закрыть');
    expect(html).toContain('Читать в Летописи');
    expect(html).toContain('href="/news/87"');
    expect(html).toContain('/assets/paimon-logo.svg');
    expect(html).not.toContain('·');
  });

  it('strips inline images and omits post coverImage when omitMedia is enabled', () => {
    const makeTree = (): Root => ({
      type: 'root',
      children: [
        { type: 'element', tagName: 'p', properties: {}, children: [{ type: 'text', value: 'Первый абзац' }] },
        {
          type: 'element',
          tagName: 'p',
          properties: {},
          children: [{ type: 'element', tagName: 'img', properties: { src: 'https://cdn.example.com/inline.webp' }, children: [] }],
        },
        {
          type: 'element',
          tagName: 'p',
          properties: {},
          children: [
            {
              type: 'element',
              tagName: 'a',
              properties: { href: 'https://cdn.example.com/link' },
              children: [{ type: 'element', tagName: 'img', properties: { src: 'https://cdn.example.com/linked.webp' }, children: [] }],
            },
          ],
        },
      ],
    });

    const stripped = makeTree();
    articleMedia(samplePost, { omitMedia: true })()(stripped);
    expect(stripped.children).toHaveLength(1);
    expect(JSON.stringify(stripped)).not.toContain('"tagName":"img"');
    expect(JSON.stringify(stripped)).not.toContain('news-cover.webp');

    const regular = makeTree();
    articleMedia(samplePost)()(regular);
    expect(JSON.stringify(regular)).toContain('news-cover.webp');
  });
});
