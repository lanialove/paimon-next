import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ScrollToTopButton } from './ScrollToTopButton';

describe('ScrollToTopButton', () => {
  it('renders only the top scroll sentinel before the user scrolls down', () => {
    const html = renderToStaticMarkup(<ScrollToTopButton />);
    expect(html).toContain('class="scroll-top-sentinel"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('scroll-top-btn');
  });
});
