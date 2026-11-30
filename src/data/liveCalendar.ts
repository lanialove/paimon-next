import type { CalendarBanner, CalendarEvent, CalendarVersionNote } from './types';
import { calendarEvents } from './mockCalendar';

const sources = [
  ['genshin', 'Genshin Impact'],
  ['starrail', 'Honkai: Star Rail'],
  ['zenless', 'Zenless Zone Zero'],
] as const;
const TTL = 24 * 60 * 60 * 1000;
const API = 'https://api.ennead.cc/mihoyo';
const KEY = 'paimon-calendar-v1';
const CACHE_SCHEMA = 2;
const versionNumber = /^\d+(?:\.\d+)+$/;
const releaseNotice = /^(?:Подробности обновления|Описание обновления|Объявление об обновлении(?: и начале предварительного скачивания)?|Краткий обзор) версии (\d+(?:\.\d+)+)(?=$|\s|[«:])/i;
const versionNotes = new Map<string, { fetchedAt: number; note: Promise<CalendarVersionNote | null> }>();
type Featured = { id?: string | number; name?: string; icon?: string; rarity?: string | number };
type Item = {
  id?: string | number;
  name?: string;
  image_url?: string;
  description?: string;
  start_time?: number | null;
  end_time?: number | null;
  type_name?: string;
  banner_type?: string;
  version?: string;
  characters?: Featured[];
  weapons?: Featured[];
  light_cones?: Featured[];
  agents?: Featured[];
  w_engines?: Featured[];
};
type Feed = { events: Item[]; banners: Item[]; challenges: Item[] };
type Entry = { fetchedAt: number; schema?: number; events: CalendarEvent[] };
type Cache = Record<string, Entry>;

function safeImage(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : undefined; } catch { return undefined; }
}
function timestamp(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  const ms = value * 1000;
  return Number.isNaN(new Date(ms).getTime()) ? null : ms;
}

function calendarDate(ms: number): string {
  const date = new Date(ms);
  // The API does not expose a region selector. Until it is agreed, display dates in the visitor's time zone.
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function featuredItems(...lists: Array<Featured[] | undefined>): Featured[] {
  return lists.flatMap(arr => Array.isArray(arr) ? arr.filter(item => item && typeof item === 'object') : []);
}

function bannerDetails(item: Item, characters: Featured[], weapons: Featured[], artwork?: string): CalendarBanner {
  let category: CalendarBanner['category'] = 'other';
  if (characters.length && !weapons.length) category = 'character';
  if (weapons.length && !characters.length) category = 'weapon';
  if (!characters.length && !weapons.length) {
    if (item.banner_type === 'GACHA_TYPE_CHARACTER_UP') category = 'character';
    if (item.banner_type === 'GACHA_TYPE_WEAPON_UP') category = 'weapon';
  }
  const named = [...characters, ...weapons].filter((person): person is Featured & { name: string } => typeof person.name === 'string' && !!person.name.trim());
  const featured = named.filter(person => String(person.rarity) === '5' || person.rarity === 'S');
  const version = typeof item.version === 'string' && versionNumber.test(item.version) ? item.version : undefined;
  return {
    category,
    version,
    artwork,
    featured: (featured.length ? featured : named).slice(0, 3).map(person => ({
      name: person.name.trim(),
      image: safeImage(person.icon),
    })),
  };
}

export function convertFeed(feed: Feed, slug: string, game: string): CalendarEvent[] {
  if (!feed || !Array.isArray(feed.events) || !Array.isArray(feed.banners) || !Array.isArray(feed.challenges)) throw new Error('Invalid calendar response');
  return (['events', 'banners', 'challenges'] as const).flatMap(category => feed[category].flatMap((item, index) => {
    if (!item || typeof item !== 'object') return [];
    const startsAt = timestamp(item.start_time);
    const endsAt = timestamp(item.end_time);
    if (startsAt === null || endsAt === null || endsAt < startsAt) return [];
    const characters = featuredItems(item.characters, item.agents);
    const weapons = featuredItems(item.weapons, item.light_cones, item.w_engines);
    const featured = [...characters, ...weapons];
    const featuredNames = featured.filter(person => person && typeof person.name === 'string' && person.name.trim()).slice(0, 3).map(person => person.name);
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const title = category === 'banners' ? [name || 'Баннер', featuredNames.join(', ')].filter(Boolean).join(' · ') : name;
    if (!title) return [];
    const identity = item.id ?? item.banner_type ?? item.type_name ?? index;
    const artwork = safeImage(item.image_url);
    const image = artwork ?? safeImage(featured[0]?.icon);
    return [{
      id: `${slug}:${category}:${identity}:${item.start_time}:${featured[0]?.id ?? ''}`,
      kind: category === 'banners' ? 'banner' : 'event',
      title,
      game,
      start: calendarDate(startsAt),
      end: calendarDate(endsAt),
      startsAt,
      endsAt,
      image,
      banner: category === 'banners' ? bannerDetails(item, characters, weapons, artwork) : undefined,
      description: typeof item.description === 'string' ? item.description : undefined,
      cycle: category === 'challenges',
    }];
  }));
}
function readCache(): Cache {
  try { const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value as Cache : {}; } catch { return {}; }
}
export async function listLiveCalendarEvents(): Promise<CalendarEvent[]> {
  const cache = readCache();
  const now = Date.now();
  const entries = await Promise.all(sources.map(async ([slug, game]) => {
    const old = cache[slug];
    if (old?.schema === CACHE_SCHEMA && Array.isArray(old.events) && now >= old.fetchedAt && now - old.fetchedAt < TTL) return old.events;
    try {
      const response = await fetch(`${API}/${slug}/calendar?lang=ru`, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error(`Calendar HTTP ${response.status}`);
      const events = convertFeed(await response.json(), slug, game);
      cache[slug] = { fetchedAt: now, schema: CACHE_SCHEMA, events };
      try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* storage is optional */ }
      return events;
    } catch (error) {
      if (old && Array.isArray(old.events)) return old.events;
      throw error;
    }
  }));
  const birthdays = calendarEvents.filter(event => event.kind === 'player_birthday' || event.kind === 'character_birthday');
  return [...birthdays, ...entries.flat()];
}

export async function getCalendarVersionNote(game: string, version: string): Promise<CalendarVersionNote | null> {
  const source = sources.find(([, name]) => name === game);
  if (!source || !versionNumber.test(version)) return null;
  const [slug] = source;
  const key = `${slug}:${version}`;
  const now = Date.now();
  const cached = versionNotes.get(key);
  if (cached && now >= cached.fetchedAt && now - cached.fetchedAt < 15 * 60 * 1000) return cached.note;
  const note = fetchCalendarVersionNote(slug, version);
  versionNotes.set(key, { fetchedAt: now, note });
  return note;
}

async function fetchCalendarVersionNote(slug: string, version: string): Promise<CalendarVersionNote | null> {
  for (const category of ['notices', 'info']) {
    try {
      const response = await fetch(`${API}/${slug}/news/${category}?lang=ru`, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) continue;
      const posts: unknown = await response.json();
      if (!Array.isArray(posts)) continue;
      for (const post of posts) {
        if (typeof post?.title !== 'string' || post.title.trim().match(releaseNotice)?.[1] !== version) continue;
        const href = safeImage(post.url);
        if (!href || !/^https:\/\/www\.hoyolab\.com\/article\/\d+(?:[?#]|$)/.test(href)) continue;
        return { title: post.title.match(/«([^»]+)»/)?.[1] ?? 'Обзор обновления', href };
      }
    } catch { /* The version number is available independently of news. */ }
  }
  return null;
}
