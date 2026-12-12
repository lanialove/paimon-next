import type { InsightNode, LoreEntry, MediaItem } from '../data/types';

// Use the same calendar day for everyone comparing results in the chat.
const communityDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' });

export function homeDay(now = new Date()) {
  return communityDate.format(now);
}

export function dayNumber(day: string) {
  return Date.parse(day) / 86_400_000;
}

// A seeded shuffle keeps the draw stable across visits and independent of API order.
function dailyOrder<T>(items: T[], day: string, key: (item: T) => string) {
  const result = [...items].sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
  let seed = dayNumber(day);
  for (let i = result.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((seed / 2 ** 32) * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function dailyAlbum(items: MediaItem[], day: string) {
  const photos = items.filter(item => item.kind === 'photo' && item.image);
  const unique = [...new Map(photos.map(item => [item.id, item])).values()];
  const pool = dailyOrder(unique, day, item => item.id);
  const picks: MediaItem[] = [];
  const authors = new Set<string>();
  const tags = new Set<string>();
  // Avoid a run of uploads from the same series taking over the entire spread.
  while (pool.length && picks.length < 7) {
    const newAuthor = (item: MediaItem) => !authors.has(item.author?.href ?? '');
    const newSubject = (item: MediaItem) => !item.tags.some(tag => tags.has(tag));
    let index = pool.findIndex(item => newAuthor(item) && newSubject(item));
    if (index < 0) index = pool.findIndex(newSubject);
    if (index < 0) index = pool.findIndex(newAuthor);
    const [item] = pool.splice(Math.max(0, index), 1);
    authors.add(item.author?.href ?? '');
    item.tags.forEach(tag => tags.add(tag));
    picks.push(item);
  }
  return picks;
}

type Word = Pick<InsightNode, 'word' | 'count'>;
export type WordPair = [Word, Word];

export function dailyPairs(nodes: Word[], day: string): WordPair[] {
  const words = nodes.filter(node => node.word.trim() && node.count > 0);
  const unique = [...new Map(words.map(node => [node.word.toLowerCase(), node])).values()];
  const pool = dailyOrder(unique, day, node => node.word);
  const pairs: WordPair[] = [];
  while (pool.length > 1 && pairs.length < 3) {
    const left = pool.shift()!;
    const index = pool.findIndex(other => other.count !== left.count);
    if (index < 0) break;
    pairs.push([left, pool.splice(index, 1)[0]]);
  }
  return pairs;
}

export function storyOfDay(entries: LoreEntry[], day: string) {
  if (!entries.length) return undefined;
  const anniversaries = entries.filter(entry => entry.date < day && entry.date.slice(5) === day.slice(5));
  const options = anniversaries.length ? anniversaries : entries;
  return options[dayNumber(day) % options.length];
}
