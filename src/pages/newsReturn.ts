import { useEffect } from 'react';

// Keep a single place for the current tab. The feed and article have distinct history entries.
let place: { path: string; key: string; id: string; top: number } | undefined;

export function rememberNewsCard(key: string, id: string) {
  place = { key, path: location.pathname + location.search, id, top: window.scrollY };
}

export function hasNewsReturn(key: string) {
  return place?.key === key;
}

export function useNewsReturn(ready: boolean, key: string, returnId?: string) {
  useEffect(() => {
    if (!ready || !place || place.path !== location.pathname + location.search) return;
    if (key !== place.key && returnId !== place.id) return;
    const target = place;
    const frame = requestAnimationFrame(() => {
      place = undefined;
      const link = document.getElementById('news-link-' + target.id);
      if (!link) return;
      window.scrollTo({ top: target.top, behavior: 'instant' });
      link.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, key, returnId]);
}
