import { describe, expect, it } from 'vitest';
import { formatDateSafe, isExternalHref, safeDate, safeExternalHref, safeMatchMedia } from './safe';

describe('safeExternalHref', () => {
  it('accepts http, https, and single-slash relative paths', () => {
    expect(safeExternalHref('https://murrlestia.ru/news/1')).toBe('https://murrlestia.ru/news/1');
    expect(safeExternalHref('http://example.com/a?b=1')).toBe('http://example.com/a?b=1');
    expect(safeExternalHref(' /users/amber ')).toBe('/users/amber');
  });

  it('rejects javascript, data, protocol-relative, and malformed URLs', () => {
    expect(safeExternalHref('javascript:alert(1)')).toBeUndefined();
    expect(safeExternalHref('JAVASCRIPT:void(0)')).toBeUndefined();
    expect(safeExternalHref('data:text/html,<script>alert(1)</script>')).toBeUndefined();
    expect(safeExternalHref('vbscript:msgbox(1)')).toBeUndefined();
    expect(safeExternalHref('//evil.example/phish')).toBeUndefined();
    expect(safeExternalHref('not a url')).toBeUndefined();
    expect(safeExternalHref('')).toBeUndefined();
    expect(safeExternalHref(null)).toBeUndefined();
    expect(safeExternalHref(undefined)).toBeUndefined();
  });

  it('detects external absolute URLs', () => {
    expect(isExternalHref('https://t.me/channel')).toBe(true);
    expect(isExternalHref('http://example.com')).toBe(true);
    expect(isExternalHref('/media/12')).toBe(false);
  });
});

describe('safeDate & formatDateSafe', () => {
  const fmt = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  it('formats valid ISO strings and falls back gracefully on invalid input', () => {
    expect(safeDate('2026-12-15T12:00:00Z')).toBeInstanceOf(Date);
    expect(formatDateSafe('2026-12-15T12:00:00Z', fmt)).toContain('2026');
    expect(safeDate('not-a-date')).toBeNull();
    expect(formatDateSafe('not-a-date', fmt)).toBe('—');
    expect(formatDateSafe('', fmt, '')).toBe('');
    expect(formatDateSafe(null, fmt, 'нет даты')).toBe('нет даты');
  });
});

describe('safeMatchMedia', () => {
  it('returns null when window.matchMedia is unavailable', () => {
    expect(safeMatchMedia('(max-width: 960px)')).toBeNull();
  });
});
