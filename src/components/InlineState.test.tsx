import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InlineState } from './InlineState';

describe('InlineState', () => {
  it('renders alert role and default retry label for error with onRetry', () => {
    const html = renderToStaticMarkup(
      <InlineState
        kind="error"
        title="Не удалось загрузить события"
        description="Проверьте подключение и попробуйте ещё раз."
        onRetry={() => {}}
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain('data-kind="error"');
    expect(html).toContain('Не удалось загрузить события');
    expect(html).toContain('Проверьте подключение и попробуйте ещё раз.');
    expect(html).toContain('<button');
    expect(html).toContain('Попробовать снова');
  });

  it('renders status role and omits button for empty state without onRetry', () => {
    const html = renderToStaticMarkup(
      <InlineState kind="empty" title="Пока нет новостей." />,
    );

    expect(html).toContain('role="status"');
    expect(html).toContain('data-kind="empty"');
    expect(html).toContain('Пока нет новостей.');
    expect(html).not.toContain('<button');
  });

  it('supports compact layout and custom retryLabel', () => {
    const html = renderToStaticMarkup(
      <InlineState
        kind="error"
        compact
        title="Не удалось догрузить материалы"
        onRetry={() => {}}
        retryLabel="Повторить"
      />,
    );

    expect(html).toContain('data-compact="true"');
    expect(html).toContain('Повторить');
  });
});
