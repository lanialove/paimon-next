import { describe, expect, it } from 'vitest';
import { articleLink } from './NewsPage';

describe('news article links', () => {
  it('opens transferred sections locally and preserves parameters', () => {
    expect(articleLink('https://murrlestia.ru/calendar?game=genshin#today')).toEqual({ href: '/calendar?game=genshin#today', internal: true });
    expect(articleLink('/news?tag=обновление')?.internal).toBe(true);
    expect(articleLink('#details')).toEqual({ href: '#details', internal: true });
  });

  it('keeps untransferred and external sections on their original sites', () => {
    expect(articleLink('/tierlists/3')).toEqual({ href: 'https://murrlestia.ru/tierlists/3', internal: false });
    expect(articleLink('https://example.com/calendar')?.internal).toBe(false);
    expect(articleLink('javascript:alert(1)')).toBeNull();
  });
});
