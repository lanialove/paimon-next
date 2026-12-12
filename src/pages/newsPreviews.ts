import { repository } from '../data/repository';
import type { NewsDetails } from '../data/types';

// Both the home shelves and the feed share this limit. A direct article
// navigation uses getNews directly and never waits behind preview work.
const waiting = new Set<() => void>();
let active = 0;
const MAX_PREVIEWS = 4;

export function loadNewsPreview(id: string, signal: AbortSignal) {
  return new Promise<NewsDetails | null>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    function cancel() {
      waiting.delete(run);
      reject(signal.reason);
    }
    function run() {
      waiting.delete(run);
      signal.removeEventListener('abort', cancel);
      active++;
      repository.getNews(id, signal).then(resolve, reject).finally(() => {
        active--;
        waiting.values().next().value?.();
      });
    }
    if (active < MAX_PREVIEWS) run();
    else {
      waiting.add(run);
      signal.addEventListener('abort', cancel, { once: true });
    }
  });
}
