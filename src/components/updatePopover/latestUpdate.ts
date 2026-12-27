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

function isRecent(publishedAt: string, now: number, maxAgeDays: number): boolean {
  const publishedMs = parsePublishedMs(publishedAt);
  return !Number.isNaN(publishedMs) && now - publishedMs <= maxAgeDays * DAY_MS;
}

/** Posts that could still be announced on their own: recent ones, newer than the update already seen. */
export function pickAutoCandidates(news: readonly NewsItem[], seenId: string | null, now = Date.now()): NewsItem[] {
  const candidates = pickCandidates(news);
  const seenAt = candidates.findIndex(item => item.id === seenId);
  return (seenAt < 0 ? candidates : candidates.slice(0, seenAt))
    .filter(item => isRecent(item.publishedAt, now, UPDATE_MAX_AGE_DAYS));
}

export async function findLatestUpdate(
  repo: Pick<PaimonRepository, 'listNews' | 'getNews'>,
  signal?: AbortSignal,
  select: (news: readonly NewsItem[]) => NewsItem[] = pickCandidates,
): Promise<NewsDetails | null> {
  if (signal?.aborted) return null;
  const items = await repo.listNews();
  if (signal?.aborted) return null;
  for (const candidate of select(items)) {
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
  return isRecent(post.publishedAt, now, maxAgeDays);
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

/** The automatic check. Unlike the footer button, it never loads posts that cannot be announced. */
export async function findUnseenUpdate(
  repo: Pick<PaimonRepository, 'listNews' | 'getNews'> = repository,
): Promise<NewsDetails | null> {
  const post = await findLatestUpdate(repo, undefined, items => pickAutoCandidates(items, readSeenUpdateId()));
  // Every newer post was checked, so the footer button can reuse the answer.
  if (post) cachedUpdatePromise = Promise.resolve(post);
  return post;
}

export function resetLatestUpdateCache(): void {
  cachedUpdatePromise = null;
}
