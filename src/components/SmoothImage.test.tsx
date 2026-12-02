import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Skeleton } from './Skeleton';
import { SmoothImage } from './SmoothImage';

describe('Skeleton', () => {
  it('renders decorative placeholder with requested shape and dimensions', () => {
    const html = renderToStaticMarkup(
      <Skeleton shape="pill" surface="subtle" width="120px" height="24px" />,
    );
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('skeleton--pill');
    expect(html).toContain('skeleton--subtle');
    expect(html).toContain('width:120px');
    expect(html).toContain('height:24px');
  });
});

describe('SmoothImage', () => {
  it('renders skeleton behind unloaded image and elevates priority when requested', () => {
    const html = renderToStaticMarkup(
      <SmoothImage src="/assets/test.webp" alt="Тест" priority skeletonShape="circle" />,
    );
    expect(html).toContain('skeleton--circle');
    expect(html).toContain('skeleton--fill');
    expect(html).toContain('data-loading="true"');
    expect(html).toContain('loading="eager"');
    expect(html.toLowerCase()).toContain('fetchpriority="high"');
  });

  it('wraps image in a relative frame when framed is enabled', () => {
    const html = renderToStaticMarkup(
      <SmoothImage framed frameClassName="avatar-wrap" src="/assets/avatar.webp" alt="" />,
    );
    expect(html).toContain('class="smooth-img-frame avatar-wrap"');
    expect(html).toContain('decoding="async"');
  });
});
