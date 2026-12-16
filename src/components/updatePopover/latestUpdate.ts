import { repository } from '../../data/repository';
import type { NewsDetails, NewsItem, PaimonRepository } from '../../data/types';

export const UPDATE_SEEN_STORAGE_KEY = 'paimon-update-seen';
export const UPDATE_MAX_AGE_DAYS = 14;
export const UPDATE_CANDIDATE_LIMIT = 5;

const DAY_MS = 86_400_000;

export function isUpdateTag(tag: string): boolean {
  return tag.trim().replace(/^#+/, '').toLowerCase() === 'обновление';
}

function parsePublishedMs(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) return Number.NaN;
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) return parsed;
  return Date.parse(`${trimmed.slice(0, 10)}T00:00:00Z`);
}

export function pickCandidates(news: readonly NewsItem[], limit = UPDATE_CANDIDATE_LIMIT): NewsItem[] {
  return news
    .filter(item => item.source !== 'hoyolab')
    .slice()
    .sort((left, right) => {
      const rightMs = parsePublishedMs(right.publishedAt);
      const leftMs = parsePublishedMs(left.publishedAt);
      if (!Number.isNaN(rightMs) && !Number.isNaN(leftMs) && rightMs !== leftMs) {
        return rightMs - leftMs;
      }
      return right.publishedAt.localeCompare(left.publishedAt);
    })
    .slice(0, Math.max(0, limit));
}

export async function findLatestUpdate(
  repo: Pick<PaimonRepository, 'listNews' | 'getNews'>,
  signal?: AbortSignal,
): Promise<NewsDetails | null> {
  if (signal?.aborted) return null;
  const items = await repo.listNews();
  if (signal?.aborted) return null;
  const candidates = pickCandidates(items);
  for (const candidate of candidates) {
    if (signal?.aborted) return null;
    try {
      const detail = await repo.getNews(candidate.id, signal);
      if (detail && detail.tags.some(isUpdateTag)) {
        return detail;
      }
    } catch (error) {
      if (signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
        return null;
      }
    }
  }
  return null;
}

export function shouldAutoShow(
  post: Pick<NewsItem, 'id' | 'publishedAt'>,
  seenId: string | null,
  now = Date.now(),
  maxAgeDays = UPDATE_MAX_AGE_DAYS,
): boolean {
  if (!post.id || seenId === post.id) return false;
  const publishedMs = parsePublishedMs(post.publishedAt);
  if (Number.isNaN(publishedMs)) return false;
  return now - publishedMs <= maxAgeDays * DAY_MS;
}

export function readSeenUpdateId(): string | null {
  try {
    return localStorage.getItem(UPDATE_SEEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function markUpdateSeen(id: string): void {
  if (!id) return;
  try {
    localStorage.setItem(UPDATE_SEEN_STORAGE_KEY, id);
  } catch {
    /* storage is optional */
  }
}

export function pickCover(id: string, covers: readonly string[]): string | null {
  if (!covers.length) return null;
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return covers[(hash >>> 0) % covers.length];
}

let cachedUpdatePromise: Promise<NewsDetails | null> | null = null;

export function getLatestUpdate(
  repo: Pick<PaimonRepository, 'listNews' | 'getNews'> = repository,
): Promise<NewsDetails | null> {
  if (!cachedUpdatePromise) {
    cachedUpdatePromise = findLatestUpdate(repo).catch(error => {
      cachedUpdatePromise = null;
      throw error;
    });
  }
  return cachedUpdatePromise;
}

export function resetLatestUpdateCache(): void {
  cachedUpdatePromise = null;
}
