import { expect, it, vi } from 'vitest';
import { repository } from '../data/repository';
import { loadNewsPreview } from './newsPreviews';

it('limits preview concurrency and removes queued cards after navigation', async () => {
  const finishes: Array<() => void> = [];
  const get = vi.spyOn(repository, 'getNews').mockImplementation(() =>
    new Promise(resolve => finishes.push(() => resolve(null))));
  try {
    const controller = new AbortController();
    const results = Promise.allSettled(Array.from({ length: 10 }, (_, i) =>
      loadNewsPreview(String(i), controller.signal)));
    expect(get).toHaveBeenCalledTimes(4);
    finishes.shift()!();
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(5));
    controller.abort();
    finishes.forEach(finish => finish());
    expect((await results).filter(item => item.status === 'rejected')).toHaveLength(5);
    expect(get).toHaveBeenCalledTimes(5);
  } finally { get.mockRestore(); }
});
