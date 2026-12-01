import type { MediaItem } from '../data/types';

// Find where a work sits in the unexpanded masonry wall, regardless of viewport width.
export function artworkRow(items: MediaItem[], id: string, columns: number, width: number, gap: number) {
  const columnWidth = Math.max(0, (width - gap * (columns - 1)) / columns);
  const heights = Array<number>(columns).fill(0);
  for (const item of items) {
    const index = heights.indexOf(Math.min(...heights));
    if (item.id === id) return Math.round(heights[index]) + 1;
    heights[index] += Math.ceil(columnWidth * (item.height ?? 900) / (item.width ?? 1200) + gap);
  }
  return 1;
}
