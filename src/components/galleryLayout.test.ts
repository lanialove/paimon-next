import { expect, it } from 'vitest';
import { mockRepository } from '../data/mockRepository';
import { artworkRow, layoutGallery, visibleGalleryPositions } from './galleryLayout';
import type { MediaItem } from '../data/types';

it('keeps the gallery fixture in its display order', async () => {
  const items = await mockRepository.listMedia({sort:'newest'});
  expect(items.slice(0, 7).map(item => item.id)).toEqual([
    'robin', 'illustration-05', 'illustration-08', 'illustration-12',
    'illustration-16', 'illustration-20', 'illustration-23'
  ]);
  expect(items).toHaveLength(25);
  expect(new Set(items.map(item => item.id)).size).toBe(items.length);
});

it('anchors a selected artwork at its place in the wall at each width', async () => {
  const items = await mockRepository.listMedia({ sort: 'newest' });
  const desktopRow = artworkRow(items, 'illustration-26', 7, 1200, 16);
  const mobileRow = artworkRow(items, 'illustration-26', 2, 358, 10);
  expect(desktopRow).toBeGreaterThan(1);
  expect(mobileRow).toBeGreaterThan(desktopRow);
  expect(artworkRow(items, 'robin', 7, 1200, 16)).toBe(1);
  expect(artworkRow(items, 'unknown', 2, 358, 10)).toBe(1);
});



function fixture(id: number, width?: number, height?: number): MediaItem {
  return { id: String(id), kind: 'photo', image: '', alt: String(id), tags: [], publishedAt: '2026-01-01', width, height };
}

it('places tall and unknown media in the earliest column, with ties on the left', () => {
  const result = layoutGallery([fixture(0, 100, 500), fixture(1), fixture(2, 100, 100), fixture(3, 100, 100)], 2, 210, 10);
  expect(result.positions.map(({ x, y, height }) => [x, y, height])).toEqual([
    [0, 0, 500], [110, 0, 75], [110, 85, 100], [110, 195, 100],
  ]);
  expect(layoutGallery([fixture(0), fixture(1), fixture(2)], 2, 210, 10).positions[2].x).toBe(0);
  expect(layoutGallery([fixture(0, 800)], 2, 210, 10).positions[0].height).toBe(75);
});

it('reserves the expanded panel at the original position without covering other works', () => {
  const items = Array.from({ length: 30 }, (_, i) => fixture(i, 100, 100 + i * 3));
  const layout = layoutGallery(items, 6, 1200, 12, { id: '10', span: 3, height: 420, normalColumns: 7 });
  const panel = layout.positions[10];
  expect(panel.y).toBe(layoutGallery(items, 7, 1200, 12).positions[10].y);
  expect(panel.width).toBeCloseTo((1200 - 5 * 12) / 2 + 24);
  for (const card of layout.positions.filter(position => position.id !== '10')) {
    expect(card.x >= panel.x + panel.width || card.x + card.width <= panel.x || card.y >= panel.y + panel.height || card.y + card.height <= panel.y).toBe(true);
  }
});

it('keeps the first page coordinates when appending up to 1000 works and limits the window', () => {
  const items = Array.from({ length: 1000 }, (_, i) => fixture(i, 100, 50 + i % 180));
  const first = layoutGallery(items.slice(0, 500), 7, 1400, 12);
  const all = layoutGallery(items, 7, 1400, 12);
  expect(all.positions.slice(0, 500)).toEqual(first.positions);
  const middle = visibleGalleryPositions(all.positions, all.height / 2, all.height / 2 + 900);
  expect(middle.length).toBeGreaterThan(0);
  expect(middle.length).toBeLessThan(100);
  expect(middle.some(item => item.index === 0 || item.index === 999)).toBe(false);
});
