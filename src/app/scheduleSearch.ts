import type { SearchResponse } from '../data/types';

// Cancel both the pending timer and the right to publish an in-flight response.
export function scheduleSearch(term: string, search: (term: string) => Promise<SearchResponse>,
  onResult: (response: SearchResponse) => void, onError: () => void) {
  let active = true;
  if (term.length < 2) return () => { active = false; };
  const timer = setTimeout(() => {
    search(term).then(response => { if (active) onResult(response); }, () => { if (active) onError(); });
  }, 300);
  return () => { active = false; clearTimeout(timer); };
}
