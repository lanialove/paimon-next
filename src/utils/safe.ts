const SAFE_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Validates an API-supplied URL before binding it to `<a href>`.
 * Allows relative paths (`/` without protocol-relative `//`) and `http:` / `https:` URLs.
 * Rejects `javascript:`, `data:`, `vbscript:`, or malformed values.
 */
export function safeExternalHref(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? undefined : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return SAFE_PROTOCOLS.has(parsed.protocol) ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

/**
 * Safely parses a date value, returning `null` if missing or invalid instead of an Invalid Date
 * that would throw `RangeError` inside `Intl.DateTimeFormat#format`.
 */
export function safeDate(value?: string | number | Date | null): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateSafe(
  value: string | number | Date | null | undefined,
  formatter: Intl.DateTimeFormat,
  fallback = '—',
): string {
  const date = safeDate(value);
  if (!date) return fallback;
  return formatter.format(date);
}

/**
 * Safely invokes `window.matchMedia` when running in environments without it.
 */
export function safeMatchMedia(query: string): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  try {
    return window.matchMedia(query);
  } catch {
    return null;
  }
}
