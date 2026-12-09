import { expect, it } from 'vitest';
import { buildSubscriptionSegments, buildUsageChart, subscriptionGradient } from './dashboardChart';

it('builds finite chart paths and sparse labels from real buckets', () => {
  const buckets = Array.from({ length: 14 }, (_, index) => ({
    timestamp: `2026-12-${String(index + 1).padStart(2, '0')}T00:00:00+00:00`,
    total: index + 1, photo: index, video: index % 3, videoLink: index % 2,
  }));
  const chart = buildUsageChart(buckets);

  expect(chart.maximum).toBe(14);
  expect(chart.lines).toHaveLength(4);
  expect(chart.lines[0].path).toContain('M44.0,244.7');
  expect(chart.lines[0].path).toContain('L902.0,20.0');
  expect(chart.areaPath).toContain('Z');
  expect(chart.labels.length).toBeLessThan(buckets.length);
  expect(chart.labels.at(-1)?.timestamp).toBe(buckets.at(-1)?.timestamp);
});

it('handles a single empty bucket without division by zero', () => {
  const chart = buildUsageChart([{ timestamp: '2026-12-01T00:00:00Z', total: 0, photo: 0, video: 0, videoLink: 0 }]);

  expect(chart.maximum).toBe(1);
  expect(chart.gridValues).toEqual([1, 0]);
  expect(new Set(chart.gridValues).size).toBe(chart.gridValues.length);
  expect(chart.lines[0].path).toBe('M44.0,262.0');
  expect(chart.areaPath).toContain('Z');
});

it('groups subscription tail and produces a complete gradient', () => {
  const tags = Array.from({ length: 7 }, (_, index) => ({ id: index + 1, name: `tag${index + 1}`, count: 7 - index }));
  const segments = buildSubscriptionSegments(tags);

  expect(segments).toHaveLength(6);
  expect(segments.at(-1)).toMatchObject({ id: 0, name: 'Остальные', count: 3 });
  expect(segments.at(-1)?.end).toBe(100);
  expect(subscriptionGradient(tags)).toContain('conic-gradient');
  expect(subscriptionGradient([])).toBe('var(--surface-sunken)');
});
