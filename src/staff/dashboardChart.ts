import type { StaffTagCount, StaffUsageBucket } from './staffApi';

export const USAGE_SERIES = [
  { key: 'total', label: 'Все публикации', color: 'var(--accent)' },
  { key: 'photo', label: 'Фото', color: '#79c7c0' },
  { key: 'video', label: 'Видео', color: '#9caee8' },
  { key: 'videoLink', label: 'Ссылки', color: '#d99aa9' },
] as const;

export function buildUsageChart(buckets: StaffUsageBucket[], width = 920, height = 300) {
  const padding = { left: 44, right: 18, top: 20, bottom: 38 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const maximum = Math.max(1, ...buckets.map(bucket => bucket.total));
  const denominator = Math.max(1, buckets.length - 1);
  const point = (value: number, index: number) => ({
    x: padding.left + index * innerWidth / denominator,
    y: padding.top + innerHeight - value * innerHeight / maximum,
  });
  const lines = USAGE_SERIES.map(series => {
    const points = buckets.map((bucket, index) => point(bucket[series.key], index));
    const path = points.map((item, index) => `${index ? 'L' : 'M'}${item.x.toFixed(1)},${item.y.toFixed(1)}`).join(' ');
    return { ...series, points, path };
  });
  const total = lines[0];
  const first = total.points[0];
  const last = total.points.at(-1);
  const areaPath = first && last
    ? `${total.path} L${last.x.toFixed(1)},${(padding.top + innerHeight).toFixed(1)} L${first.x.toFixed(1)},${(padding.top + innerHeight).toFixed(1)} Z`
    : '';
  const labelStep = Math.max(1, Math.ceil(buckets.length / 6));
  return {
    width, height, padding, maximum, lines, areaPath,
    gridValues: [...new Set([maximum, Math.round(maximum / 2), 0])],
    labels: buckets.flatMap((bucket, index) => (
      index % labelStep === 0 || index === buckets.length - 1
        ? [{ timestamp: bucket.timestamp, ...point(0, index) }]
        : []
    )),
  };
}

const DONUT_COLORS = ['var(--accent)', '#79c7c0', '#9caee8', '#d99aa9', '#a8d5a2', '#c5a3e0'];

export function buildSubscriptionSegments(tags: StaffTagCount[], limit = 5) {
  const visible = tags.slice(0, limit).map(tag => ({ ...tag }));
  const remaining = tags.slice(limit).reduce((sum, tag) => sum + tag.count, 0);
  if (remaining) visible.push({ id: 0, name: 'Остальные', count: remaining });
  const total = visible.reduce((sum, tag) => sum + tag.count, 0);
  let offset = 0;
  return visible.map((tag, index) => {
    const percent = total ? tag.count * 100 / total : 0;
    const segment = {
      ...tag, percent, start: offset, end: offset + percent,
      color: DONUT_COLORS[index % DONUT_COLORS.length],
    };
    offset += percent;
    return segment;
  });
}

export function subscriptionGradient(tags: StaffTagCount[]) {
  const segments = buildSubscriptionSegments(tags);
  if (!segments.length) return 'var(--surface-sunken)';
  return `conic-gradient(${segments.map(segment => `${segment.color} ${segment.start}% ${segment.end}%`).join(', ')})`;
}
