import { expect, it } from 'vitest';
import { mockRepository } from '../data/mockRepository';
import { artworkRow } from './galleryLayout';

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

