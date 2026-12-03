import type { MediaItem } from '../data/types';

// Find where a work sits in the unexpanded masonry wall.
export function artworkRow(items: MediaItem[], id: string, columns: number, width: number, gap: number) {
  const position = layoutGallery(items, columns, width, gap).positions.find(item => item.id === id);
  return Math.round(position?.y ?? 0) + 1;
}


export type GalleryPosition = { id: string; index: number; x: number; y: number; width: number; height: number };

/** Layout in source order, always choosing the earliest available column. */
export function layoutGallery(items: MediaItem[], columns: number, width: number, gap: number,
  selected?: { id: string; height: number; span: number; normalColumns?: number }): { positions: GalleryPosition[]; height: number } {
  const columnWidth = Math.max(0, (width - gap * (columns - 1)) / columns);
  const heights = Array<number>(columns).fill(0);
  const positions: GalleryPosition[] = [];
  const selectedIndex = selected ? items.findIndex(item => item.id === selected.id) : -1;
  // The expanded panel starts at the work's unexpanded position, even when it
  // spans several columns. Cards may occupy the space above and beside it.
  const anchor = selectedIndex < 0 ? 0 : layoutGallery(items, selected!.normalColumns ?? columns, width, gap).positions[selectedIndex].y;
  const span = Math.min(columns, Math.max(1, selected?.span ?? 1));
  const panelBottom = anchor + Math.max(0, selected?.height ?? 0) + gap;
  for (const [index, item] of items.entries()) {
    if (item.id === selected?.id) {
      positions.push({ id: item.id, index, x: 0, y: anchor, width: columnWidth * span + gap * (span - 1), height: Math.max(0, selected.height) });
      continue;
    }
    const ratio = item.width && item.height && item.width > 0 && item.height > 0 ? item.height / item.width : 3 / 4;
    const height = columnWidth * ratio;
    let column = 0;
    let top = Infinity;
    for (let i = 0; i < columns; i++) {
      let candidate = heights[i];
      if (selected && i < span && candidate < panelBottom && candidate + height + gap > anchor) candidate = panelBottom;
      if (candidate < top) { top = candidate; column = i; }
    }
    positions.push({ id: item.id, index, x: column * (columnWidth + gap), y: top, width: columnWidth, height });
    heights[column] = top + height + gap;
  }
  return { positions, height: Math.max(0, ...heights.map(h => h ? h - gap : 0), selected ? panelBottom - gap : 0) };
}

export function visibleGalleryPositions(positions: GalleryPosition[], top: number, bottom: number, overscan = 700) {
  return positions.filter(position => position.y + position.height >= top - overscan && position.y <= bottom + overscan);
}
