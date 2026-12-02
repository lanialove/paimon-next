import { describe, expect, it } from 'vitest';
import type { InsightNode } from '../data/types';
import { graphPositions, visibleLabels } from './InsightGraph';

const node = (word: string, x: number, y: number, count = 1): InsightNode => ({ word, x, y, count, related: [] });

describe('расположение графа', () => {
  it('maps API coordinates to a wide or narrow canvas without changing their order', () => {
    const nodes = [node('а', 10, 10), node('б', 30, 40), node('в', 20, 25)];
    for (const [width, height] of [[1800, 800], [360, 580]]) {
      const result = graphPositions(nodes, width, height);
      expect(result[0].px).toBeLessThan(result[2].px);
      expect(result[2].px).toBeLessThan(result[1].px);
      expect(result[0].py).toBeLessThan(result[1].py);
      expect(result.every(item => item.px > 0 && item.px < width && item.py > 0 && item.py < height)).toBe(true);
    }
  });
  it('prioritizes a selected label and reveals nearby labels when zooming in', () => {
    const positioned = graphPositions([node('первое', 0, 0, 100), node('второе', 10, 0, 1), node('край', 100, 1)], 400, 500);
    const base = visibleLabels(positioned, { x: 0, y: 0, zoom: 1 }, 'второе', null, 400);
    expect(base.has('второе')).toBe(true);
    expect(base.has('первое')).toBe(false);
    const enlarged = visibleLabels(positioned, { x: 0, y: 0, zoom: 5 }, 'второе', null, 400);
    expect(enlarged.has('второе')).toBe(true);
    expect(enlarged.has('первое')).toBe(true);
  });
  it('prefers prioritized neighbor labels over unrelated frequent nodes', () => {
    const positioned = graphPositions([node('частое', 0, 0, 900), node('сосед', 12, 0, 5), node('далеко', 100, 1, 1)], 400, 500);
    const labels = visibleLabels(positioned, { x: 0, y: 0, zoom: 1 }, null, null, 400, new Set(['сосед']));
    expect(labels.has('сосед')).toBe(true);
    expect(labels.has('частое')).toBe(false);
  });
});
