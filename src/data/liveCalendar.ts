import type { CalendarEvent } from './types';
import { calendarEvents } from './mockCalendar';

const sources = [
  ['genshin', 'Genshin Impact'],
  ['starrail', 'Honkai: Star Rail'],
  ['zenless', 'Zenless Zone Zero'],
] as const;
const TTL = 24 * 60 * 60 * 1000;
const KEY = 'paimon-calendar-v1';
type Item = { id?: string | number; name?: string; icon?: string; image_url?: string; description?: string; start_time?: number | null; end_time?: number | null; type_name?: string; banner_type?: string; characters?: Item[]; weapons?: Item[]; light_cones?: Item[]; agents?: Item[]; w_engines?: Item[] };
type Feed = { events: Item[]; banners: Item[]; challenges: Item[] };
type Entry = { fetchedAt: number; events: CalendarEvent[] };
type Cache = Record<string, Entry>;

function safeImage(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : undefined; } catch { return undefined; }
}
function calendarDate(value: unknown): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  const date = new Date(value * 1000);
  if (Number.isNaN(date.getTime())) return null;
  // The API does not expose a region selector. Until it is agreed, display dates in the visitor's time zone.
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function convertFeed(feed: Feed, slug: string, game: string): CalendarEvent[] {
  if (!feed || !Array.isArray(feed.events) || !Array.isArray(feed.banners) || !Array.isArray(feed.challenges)) throw new Error('Invalid calendar response');
  return (['events', 'banners', 'challenges'] as const).flatMap(category => feed[category].flatMap((item, index) => {
    if (!item || typeof item !== 'object') return [];
    const start = calendarDate(item.start_time), end = calendarDate(item.end_time);
    if (!start || !end || end < start) return [];
    const featured = [...(Array.isArray(item.characters) ? item.characters : []), ...(Array.isArray(item.agents) ? item.agents : []), ...(Array.isArray(item.weapons) ? item.weapons : []), ...(Array.isArray(item.light_cones) ? item.light_cones : []), ...(Array.isArray(item.w_engines) ? item.w_engines : [])];
    const featuredNames = featured.filter(person => person && typeof person.name === 'string' && person.name.trim()).slice(0, 3).map(person => person.name);
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const title = category === 'banners' ? [name || 'Баннер', featuredNames.join(', ')].filter(Boolean).join(' · ') : name;
    if (!title) return [];
    const identity = item.id ?? item.banner_type ?? item.type_name ?? index;
    const image = safeImage(item.image_url) ?? safeImage(featured[0]?.icon);
    return [{ id: `${slug}:${category}:${identity}:${item.start_time}:${featured[0]?.id ?? ''}`, kind: category === 'banners' ? 'banner' as const : 'event' as const, title, game, start, end, image, description: typeof item.description === 'string' ? item.description : undefined, cycle: category === 'challenges' }];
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
    if (old && Array.isArray(old.events) && now >= old.fetchedAt && now - old.fetchedAt < TTL) return old.events;
    try {
      const response = await fetch(`https://api.ennead.cc/mihoyo/${slug}/calendar?lang=ru`, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error(`Calendar HTTP ${response.status}`);
      const events = convertFeed(await response.json(), slug, game);
      cache[slug] = { fetchedAt: now, events };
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
