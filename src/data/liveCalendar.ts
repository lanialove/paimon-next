import type {
  CalendarBanner,
  CalendarBannerItem,
  CalendarBannerItemKind,
  CalendarEvent,
  CalendarLoadOptions,
  CalendarVersion,
} from './types';
import { loadZenlessBannerAssets, starRailBannerAssets } from './calendarBannerAssets';
import { publicApiBase } from './publicApiBase';

const sources = [
  ['genshin', 'Genshin Impact', 'ys'],
  ['starrail', 'Honkai: Star Rail', 'sr'],
  ['zenless', 'Zenless Zone Zero', 'zzz'],
  ['petitplanet', 'Petit Planet', ''],
] as const;
export const liveCalendarGames = sources.map(([, game]) => game);
export const calendarStartGame = (requested: string | null): string =>
  liveCalendarGames.find(game => game === requested) ?? liveCalendarGames[0];
export const CALENDAR_REFRESH_MS = 15 * 60 * 1000;
const STALE_LIMIT = 48 * 60 * 60 * 1000;
const ART_RETRY_MS = 30 * 1000;
const API = publicApiBase + '/calendar';
const KEY = 'paimon-calendar-v1';
const CACHE_SCHEMA = 10;
const versionNumber = /^\d+(?:\.\d+)+$/;
const releaseNotice = /^(?:Подробности обновления|Описание обновления|Объявление о(?:б обновлении(?: и начале предварительного скачивания)?)?|Краткий обзор|.+?\|\s*Обзор) версии (\d+(?:\.\d+)+)(?=$|\s|[«:(])/i;
const overviewNotice = /^(?:.+?\|\s*Обзор|Обзор) версии/i;
const previewNotice = /^Краткий обзор версии/i;
const preloadNotice = /^Объявление об обновлении и начале предварительного скачивания/i;

const ENDGAME_ART: Array<{ slug: string; types: string[]; pattern: RegExp; art: string }> = [
  { slug: 'genshin', types: ['ActTypeRoleCombat'], pattern: /театр.*воображариум/i, art: '/assets/calendar/challenge-gi-theater.webp' },
  { slug: 'genshin', types: ['ActTypeTower'], pattern: /витая\s+бездн|лунная\s+спираль/i, art: '/assets/calendar/challenge-gi-abyss.webp' },
  { slug: 'genshin', types: ['ActTypeHardChallenge'], pattern: /мрачный\s+натиск/i, art: '/assets/calendar/challenge-gi-onslaught.webp' },
  { slug: 'starrail', types: ['ChallengeTypeChasm'], pattern: /воспоминан.*хаос|естественный\s+отбор|эхо\s+тьмы/i, art: '/assets/calendar/challenge-hsr-moc.webp' },
  { slug: 'starrail', types: ['ChallengeTypeStory'], pattern: /правдивый\s+вымысел/i, art: '/assets/calendar/challenge-hsr-pf.webp' },
  { slug: 'starrail', types: ['ChallengeTypeBoss'], pattern: /иллюзия\s+конца|упокоение\s+навигатора/i, art: '/assets/calendar/challenge-hsr-as.webp' },
  { slug: 'starrail', types: ['ChallengeTypePeak'], pattern: /арбитраж\s+аномалий|тайный\s+уровень/i, art: '/assets/calendar/challenge-hsr-aa.webp' },
  { slug: 'zenless', types: ['deadly_assault'], pattern: /опасный\s+штурм/i, art: '/assets/calendar/challenge-zzz-da.webp' },
  { slug: 'zenless', types: ['shiyu_defense'], pattern: /оборона\s+шиюй/i, art: '/assets/calendar/challenge-zzz-shiyu.webp' },
];

const RECURRING_EVENT_ART: Array<{ pattern: RegExp; art: string }> = [
  { pattern: /горячая\s+битва/i, art: '/assets/calendar/event-gi-tcg-heated.webp' },
  { pattern: /в\s+пламени\s+горна/i, art: '/assets/calendar/event-gi-tcg-forge.webp' },
];

type Featured = { id?: string | number; name?: string; icon?: string; rarity?: string | number };
type Reward = Featured & { amount?: number };
type Item = {
  rewards?: Reward[];
  special_reward?: Reward | null;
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
  url?: string;
};
type Feed = { events: Item[]; banners: Item[]; challenges: Item[] };
type Entry = { fetchedAt: number; schema?: number; events: CalendarEvent[]; retryArtwork?: boolean };
type Cache = Record<string, Entry>;
type NewsPost = { title?: unknown; description?: unknown; banner?: unknown; url?: unknown; created_at?: unknown };
type CalendarSource = typeof sources[number][0];
type CharacterRecord = { id?: unknown; name?: unknown; birthdaymmdd?: unknown; images?: Record<string, unknown> };
const pendingNews = new Map<string, { started: number; request: Promise<NewsPost[]> }>();
let characterCatalog: { expires: number; request: Promise<CharacterRecord[]> } | undefined;

async function loadGenshinCharacters(): Promise<CharacterRecord[]> {
  const now = Date.now();
  if (characterCatalog && now < characterCatalog.expires) return characterCatalog.request;
  // The full catalog includes character stats and can take longer than a schedule on a cold connection.
  const request = fetch(`${API}/genshin-characters`, { signal: AbortSignal.timeout(10_000) }).then(async response => {
    if (!response.ok) return [];
    const data: unknown = await response.json();
    return Array.isArray(data) ? data.filter(character => character && typeof character === 'object') : [];
  }).catch(() => []);
  characterCatalog = { expires: now + CALENDAR_REFRESH_MS, request };
  void request.then(characters => {
    if (!characters.length && characterCatalog?.request === request) characterCatalog.expires = Date.now() + ART_RETRY_MS;
  });
  return request;
}

export async function listGameBirthdays(now = new Date()): Promise<CalendarEvent[]> {
  const characters = await loadGenshinCharacters();
  const year = now.getFullYear();
  const from = calendarDate(new Date(year, now.getMonth() - 1, 1).getTime());
  const until = calendarDate(new Date(year, now.getMonth() + 2, 1).getTime());
  const birthdays: CalendarEvent[] = [];
  for (const { id, name, birthdaymmdd, images } of characters) {
    if (typeof id !== 'number' || typeof name !== 'string' || typeof birthdaymmdd !== 'string' ||
        !/^\d{1,2}\/\d{1,2}$/.test(birthdaymmdd)) continue;
    const [month, day] = birthdaymmdd.split('/').map(Number);
    for (const occurrenceYear of [year - 1, year, year + 1]) {
      const date = new Date(occurrenceYear, month - 1, day);
      if (date.getMonth() !== month - 1 || date.getDate() !== day) continue;
      const iso = calendarDate(date.getTime());
      if (iso < from || iso >= until) continue;
      birthdays.push({
        id: `genshin:birthday:${id}:${iso}`, kind: 'character_birthday',
        title: name, game: 'Genshin Impact', start: iso, end: iso,
        avatar: safeImage(images?.['mihoyo_icon']),
      });
    }
  }
  return birthdays;
}

function getNews(slug: CalendarSource, category: 'notices' | 'info' | 'events'): Promise<NewsPost[]> {
  const key = slug + '/news/' + category;
  const now = Date.now();
  const cached = pendingNews.get(key);
  if (cached && now >= cached.started && now - cached.started < CALENDAR_REFRESH_MS) return cached.request;
  const request = fetch(`${API}/news/${slug}/${category}`, { signal: AbortSignal.timeout(25000) }).then(async response => {
    if (!response.ok) {
      pendingNews.delete(key);
      return [];
    }
    const json: unknown = await response.json();
    return Array.isArray(json) ? json.filter(item => item && typeof item === 'object') : [];
  }).catch(() => {
    pendingNews.delete(key);
    return [];
  });
  pendingNews.set(key, { started: now, request });
  return request;
}

function safeImage(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : undefined; } catch { return undefined; }
}

function isHoYoLABArticle(post: NewsPost): boolean {
  return /^https:\/\/www\.hoyolab\.com\/article\/\d+(?:[?#]|$)/.test(safeImage(post.url) ?? '');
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

function fallbackBannerItemName(kind: CalendarBannerItemKind): string {
  if (kind === 'light_cone') return 'Световой конус';
  if (kind === 'w_engine') return 'Амплификатор';
  if (kind === 'weapon') return 'Оружие';
  return 'Персонаж';
}

function toBannerItems(list: Featured[] | undefined, kind: CalendarBannerItemKind, fallbackName = fallbackBannerItemName(kind)): CalendarBannerItem[] {
  if (!Array.isArray(list)) return [];
  const items: CalendarBannerItem[] = [];
  for (let index = 0; index < list.length; index += 1) {
    const entry = list[index];
    if (!entry || typeof entry !== 'object') continue;
    const id = entry.id !== undefined && entry.id !== null ? String(entry.id).trim() : '';
    const rawName = typeof entry.name === 'string' ? entry.name.trim() : '';
    const image = safeImage(entry.icon);
    if (!id && !rawName && !image) continue;
    const name = rawName || fallbackName;
    const rarity = entry.rarity !== undefined && entry.rarity !== null ? String(entry.rarity).trim() : undefined;
    items.push({
      id: id || `${kind}:${index}:${name}`,
      name,
      kind,
      rarity: rarity || undefined,
      image,
    });
  }
  return items;
}

function isTopRarity(item: CalendarBannerItem): boolean {
  return item.rarity === '5' || item.rarity === 'S';
}

function isChallengeEntry(category: string, typeName: string, name: string): boolean {
  if (category === 'challenges') return true;
  if (typeName === 'ActTypeHardChallenge') return true;
  return /мрачный\s+натиск/i.test(name);
}

function pinnedEndgameArt(slug: string, typeName: string, name: string): string | undefined {
  for (const rule of ENDGAME_ART) {
    if (rule.slug !== slug) continue;
    if ((typeName && rule.types.includes(typeName)) || rule.pattern.test(name)) return rule.art;
  }
  return undefined;
}

function recurringEventArt(slug: string, name: string): string | undefined {
  if (slug !== 'genshin') return undefined;
  for (const rule of RECURRING_EVENT_ART) {
    if (rule.pattern.test(name)) return rule.art;
  }
  return undefined;
}

function bannerDetails(
  item: Item,
  characters: CalendarBannerItem[],
  weapons: CalendarBannerItem[],
  artwork?: string,
): CalendarBanner {
  let category: CalendarBanner['category'] = 'other';
  if (characters.length && !weapons.length) category = 'character';
  if (weapons.length && !characters.length) category = 'weapon';
  if (!characters.length && !weapons.length) {
    if (item.banner_type === 'GACHA_TYPE_CHARACTER_UP') category = 'character';
    if (item.banner_type === 'GACHA_TYPE_WEAPON_UP') category = 'weapon';
  }
  if (item.banner_type === 'GACHA_TYPE_CHRONICLE' || /хроник/i.test(item.name ?? '')) {
    category = 'other';
  }
  const allItems = [...characters, ...weapons];
  const top = allItems.filter(isTopRarity);
  const version = typeof item.version === 'string' && versionNumber.test(item.version) ? item.version : undefined;
  const rawTitle = typeof item.name === 'string' && item.name.trim() ? item.name.trim() : undefined;
  const title = category === 'other' && (item.banner_type === 'GACHA_TYPE_CHRONICLE' || /хроник/i.test(rawTitle ?? ''))
    ? 'Молитва хроник'
    : rawTitle;
  return {
    id: item.id !== undefined && item.id !== null ? String(item.id) : undefined,
    category,
    bannerType: typeof item.banner_type === 'string' && item.banner_type ? item.banner_type : undefined,
    title,
    version,
    artwork,
    featured: top.length ? top : allItems,
    items: allItems,
  };
}

function eventRewards(item: Item): CalendarEvent['rewards'] {
  const rewards = new Map<string, NonNullable<CalendarEvent['rewards']>[number]>();
  for (const reward of [item.special_reward, ...(Array.isArray(item.rewards) ? item.rewards : [])]) {
    if (!reward || typeof reward.name !== 'string' || !reward.name.trim()) continue;
    const id = String(reward.id ?? reward.name);
    if (!rewards.has(id)) rewards.set(id, {
      id, name: reward.name.trim(), image: safeImage(reward.icon),
      amount: typeof reward.amount === 'number' && reward.amount > 0 ? reward.amount : undefined,
    });
  }
  return rewards.size ? [...rewards.values()] : undefined;
}

function bannerFeedTitle(banner: CalendarBanner): string {
  if (banner.category === 'other' && banner.title) return banner.title;
  const names = [...new Set(banner.featured.map(item => item.name))].slice(0, 3).join(', ');
  return [banner.title, names].filter(Boolean).join(': ') || 'Баннер';
}

export function convertFeed(feed: Feed, slug: string, game: string): CalendarEvent[] {
  if (!feed || !Array.isArray(feed.events) || !Array.isArray(feed.banners) || !Array.isArray(feed.challenges)) throw new Error('Invalid calendar response');
  return (['events', 'banners', 'challenges'] as const).flatMap(category => feed[category].flatMap((item, index) => {
    if (!item || typeof item !== 'object') return [];
    const startsAt = timestamp(item.start_time);
    const endsAt = timestamp(item.end_time);
    if (startsAt === null || endsAt === null || endsAt < startsAt) return [];
    const characters = [
      ...toBannerItems(item.characters, 'character'),
      ...toBannerItems(item.agents, 'character', 'Агент'),
    ];
    const weapons = [
      ...toBannerItems(item.weapons, 'weapon'),
      ...toBannerItems(item.light_cones, 'light_cone'),
      ...toBannerItems(item.w_engines, 'w_engine'),
    ];
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const typeName = typeof item.type_name === 'string' ? item.type_name.trim() : '';
    const artwork = safeImage(item.image_url);
    const banner = category === 'banners' ? bannerDetails(item, characters, weapons, artwork) : undefined;
    const title = banner ? bannerFeedTitle(banner) : name;
    if (!title) return [];
    const cycle = category === 'banners' ? false : isChallengeEntry(category, typeName, title);
    const identity = item.id ?? item.banner_type ?? item.type_name ?? index;
    const firstFeatured = banner?.featured[0] ?? banner?.items[0];
    const image = category === 'banners'
      ? (artwork ?? firstFeatured?.image)
      : cycle
        ? (pinnedEndgameArt(slug, typeName, title) ?? artwork)
        : (artwork ?? recurringEventArt(slug, title));
    return [{
      id: `${slug}:${category}:${identity}:${item.start_time}:${firstFeatured?.id ?? ''}`,
      kind: category === 'banners' ? 'banner' : 'event',
      title,
      game,
      typeName: typeName || undefined,
      start: calendarDate(startsAt),
      end: calendarDate(endsAt),
      startsAt,
      endsAt,
      image,
      banner,
      rewards: category === 'banners' ? undefined : eventRewards(item),
      description: typeof item.description === 'string' ? item.description : undefined,
      href: safeImage(item.url),
      cycle,
    }];
  }));
}

function normalizedName(value: string) {
  return value.toLocaleLowerCase('ru').replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function matchAnnouncementBanner(event: CalendarEvent, posts: NewsPost[]): string | undefined {
  const hero = event.banner?.category === 'character' && event.banner.featured.length === 1
    ? event.banner.featured[0].name : undefined;
  if (event.kind === 'banner' && !hero) return;
  const subject = normalizedName(hero ?? event.title);
  if (!subject) return;
  for (const post of posts) {
    if (!isHoYoLABArticle(post) || typeof post.title !== 'string' ||
        /конкурс|обсуждени|галерея|серия обоев|обзор событий|twitch|демо|досье/i.test(post.title)) continue;
    if (hero && !/молитва|прыжок|поиск сигнала/i.test(post.title)) continue;
    const posted = timestamp(post.created_at);
    if (!posted || !event.startsAt || !event.endsAt ||
        posted < event.startsAt - 14 * 86400000 || posted > event.endsAt) continue;
    if (!(` ${normalizedName(post.title)} `).includes(` ${subject} `)) continue;
    const image = safeImage(post.banner);
    if (image) return image;
  }
}

const needsArt = (event: CalendarEvent) => !event.cycle && (
  event.banner ? !event.banner.artwork && event.banner.category === 'character'
    : !event.image || event.image.startsWith('/assets/calendar/event-'));

/** The schedule as it is shown while the rest of the artwork is still loading. */
function draftEvents(slug: CalendarSource, events: CalendarEvent[]): CalendarEvent[] {
  return events.map(event => {
    if (!needsArt(event) && !event.banner?.featured.some(item => item.kind === 'character')) return event;
    // Honkai: Star Rail portraits need no request, so they are final from the start.
    const banner = event.banner && slug === 'starrail'
      ? { ...event.banner, featured: event.banner.featured.map(starRailBannerAssets), items: event.banner.items.map(starRailBannerAssets) }
      : event.banner;
    return { ...event, banner, artPending: true };
  });
}

async function enrichArtwork(slug: CalendarSource, events: CalendarEvent[]): Promise<{ events: CalendarEvent[]; retryArtwork: boolean }> {
  const needsCharacters = slug === 'genshin' && events.some(event => event.banner?.featured.some(item => item.kind === 'character'));
  const [posts, characters, zenless] = await Promise.all([
    events.some(needsArt)
      ? Promise.all([getNews(slug, 'info'), getNews(slug, 'notices'), getNews(slug, 'events')]).then(results => results.flat())
      : [],
    needsCharacters ? loadGenshinCharacters() : [],
    slug === 'zenless' ? loadZenlessBannerAssets(events.flatMap(event => event.banner?.items ?? [])) : undefined,
  ]);
  const genshinImages = new Map(characters.map(character => [String(character.id), character.images?.filename_gachaSplash]));
  const enriched = events.map(event => {
    const artwork = needsArt(event) ? matchAnnouncementBanner(event, posts) : undefined;
    if (!event.banner) return artwork ? { ...event, image: artwork } : event;
    const enrichItem = (item: CalendarBannerItem): CalendarBannerItem => {
      if (zenless) return zenless.enrich(item);
      if (slug === 'starrail') return starRailBannerAssets(item);
      if (item.kind !== 'character') return item;
      const filename = genshinImages.get(item.id);
      return typeof filename === 'string' && /^UI_Gacha_AvatarImg_\w+$/.test(filename)
        ? { ...item, illustration: `https://enka.network/ui/${filename}.webp` } : item;
    };
    const banner = {
      ...event.banner,
      artwork: artwork ?? event.banner.artwork,
      featured: event.banner.featured.map(enrichItem),
      items: slug === 'genshin' ? event.banner.items : event.banner.items.map(enrichItem),
    };
    return {
      ...event,
      title: bannerFeedTitle(banner),
      image: artwork ?? event.image,
      banner,
    };
  });
  return { events: enriched, retryArtwork: !!zenless?.retry || (needsCharacters && !characters.length) };
}

function preserveArtwork(events: CalendarEvent[], previous: CalendarEvent[]): CalendarEvent[] {
  const byId = new Map(previous.map(event => [event.id, event]));
  const previousCast = new Map(previous.flatMap(event => (event.banner?.featured ?? [])
    .filter(item => item.kind === 'character')
    .map(item => [item.id, item] as const)));
  return events.map(event => {
    if (!event.banner) return event;
    const old = byId.get(event.id)?.banner;
    const preserveItem = (item: CalendarBannerItem): CalendarBannerItem => {
      const saved = item.kind === 'character' ? previousCast.get(item.id) : undefined;
      if (!saved) return item;
      return {
        ...item,
        name: item.name === 'Агент' ? saved.name : item.name,
        signatureId: item.signatureId ?? saved.signatureId,
        illustration: item.illustration ?? saved.illustration,
        illustrationFallback: item.illustrationFallback ?? saved.illustrationFallback,
      };
    };
    const banner = { ...event.banner, artwork: event.banner.artwork ?? old?.artwork,
      featured: event.banner.featured.map(preserveItem),
      items: event.game === 'Zenless Zone Zero' ? event.banner.items.map(preserveItem) : event.banner.items };
    return { ...event, title: bannerFeedTitle(banner), banner };
  });
}

function readCache(): Cache {
  try { const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return value && typeof value === 'object' && !Array.isArray(value) ? value as Cache : {}; } catch { return {}; }
}

const calendarRequests = new Map<string, { draft: Promise<CalendarEvent[]>; result: Promise<CalendarEvent[]> }>();

export async function listLiveCalendarEvents({ firstGame, onProgress }: CalendarLoadOptions = {}): Promise<CalendarEvent[]> {
  const shown = new Map<string, CalendarEvent[]>();
  const pending = new Set<string>(liveCalendarGames);
  // A failed game stays pending: only the complete answer can say it has no schedule.
  const report = (game: string, events: CalendarEvent[]) => {
    shown.set(game, events);
    pending.delete(game);
    onProgress?.({ events: liveCalendarGames.flatMap(name => shown.get(name) ?? []), pendingGames: [...pending] });
  };
  const load = (game: string, arrived?: () => void) => listLiveCalendarGameEvents(game, draft => {
    report(game, draft);
    arrived?.();
  }).then(
    events => { report(game, events); arrived?.(); return events; },
    error => { arrived?.(); throw error; },
  );

  // The other games wait until the one on screen has something to show.
  const lead = liveCalendarGames.find(game => game === firstGame);
  let release = () => {};
  const turn = new Promise<void>(resolve => { release = resolve; });
  const leading = lead ? load(lead, release) : undefined;
  if (!leading) release();
  const entries = await Promise.allSettled(liveCalendarGames.map(game =>
    leading && game === lead ? leading : turn.then(() => load(game))));
  const available = entries.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
  if (!available.length) throw new Error('All calendar feeds unavailable');
  return available.flat();
}

export function listLiveCalendarGameEvents(game: string, onDraft?: (events: CalendarEvent[]) => void): Promise<CalendarEvent[]> {
  const source = sources.find(([, name]) => name === game);
  if (!source) return Promise.reject(new Error('Unknown calendar game'));
  const [slug] = source;
  let request = calendarRequests.get(slug);
  if (!request) {
    let publish: (events: CalendarEvent[]) => void = () => {};
    const draft = new Promise<CalendarEvent[]>(resolve => { publish = resolve; });
    const result = fetchCalendar(slug, game, publish).finally(() => { calendarRequests.delete(slug); });
    request = { draft, result };
    calendarRequests.set(slug, request);
  }
  // Stays silent when the answer is complete at once, for example from a fresh cache.
  if (onDraft) void request.draft.then(onDraft);
  return request.result;
}

async function fetchCalendar(slug: CalendarSource, game: string, publish: (events: CalendarEvent[]) => void): Promise<CalendarEvent[]> {
  const cache = readCache();
  const now = Date.now();
  const old = cache[slug];
  const age = now - (old?.fetchedAt ?? 0);
  const usable = old?.schema === CACHE_SCHEMA && Array.isArray(old.events) && age >= 0;
  const retryArtwork = usable && (old.retryArtwork ?? (slug === 'genshin' && old.events.some(event =>
    event.banner?.category === 'character' && event.banner.featured.some(item => item.kind === 'character' && !item.illustration))));
  if (usable && age < (retryArtwork ? ART_RETRY_MS : CALENDAR_REFRESH_MS)) return old.events;
  // A recent earlier schedule is worth showing while the new one loads.
  const previous = usable && age < STALE_LIMIT ? old.events : undefined;
  if (previous) publish(previous);
  try {
    const response = await fetch(`${API}/feeds/${slug}`, { signal: AbortSignal.timeout(25000) });
    if (!response.ok) throw new Error(`Calendar HTTP ${response.status}`);
    const converted = convertFeed(await response.json(), slug, game);
    if (!previous) publish(draftEvents(slug, converted));
    const enriched = await enrichArtwork(slug, converted);
    const events = previous ? preserveArtwork(enriched.events, previous) : enriched.events;
    // Merge against the latest cache so parallel feeds cannot overwrite one another.
    const latest = readCache();
    latest[slug] = { fetchedAt: now, schema: CACHE_SCHEMA, events, retryArtwork: enriched.retryArtwork };
    try { localStorage.setItem(KEY, JSON.stringify(latest)); } catch { /* storage is optional */ }
    return events;
  } catch (error) {
    if (previous) return previous;
    throw error;
  }
}

function versionDate(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value)) return;
  const date = value.slice(0, 10);
  const parsed = new Date(date + 'T00:00:00Z');
  if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date) return date;
}

const schedules = new Map<string, { date: string; started: number; request: Promise<CalendarVersion | null> }>();

function versionSchedule(code: string, date: string) {
  const started = Date.now();
  const cached = schedules.get(code);
  if (cached?.date === date && started >= cached.started && started - cached.started < CALENDAR_REFRESH_MS) {
    return cached.request;
  }
  const request = fetchSchedule(code, date);
  schedules.set(code, { date, started, request });
  void request.then(value => {
    if (!value && schedules.get(code)?.request === request) schedules.delete(code);
  });
  return request;
}

async function fetchSchedule(code: string, date: string): Promise<CalendarVersion | null> {
  try {
    const response = await fetch(`${API}/versions/${code}`, { signal: AbortSignal.timeout(4500) });
    if (!response.ok) return null;
    const value = await response.json();
    const start = versionDate(value?.startTime);
    const end = versionDate(value?.endTime);
    if (!start || !end || date < start || date >= end ||
        typeof value.version !== 'string' || !versionNumber.test(value.version)) return null;
    return {
      version: value.version, start, end,
      title: typeof value.versionName === 'string' ? value.versionName.trim() || undefined : undefined,
      image: safeImage(value.cover),
    };
  } catch {
    return null;
  }
}

function versionRelease(posts: NewsPost[], version: string) {
  const matching = posts.filter(post =>
    typeof post.title === 'string' && post.title.trim().match(releaseNotice)?.[1] === version
    && isHoYoLABArticle(post));
  const detail = matching.find(post =>
    typeof post.title === 'string'
    && !overviewNotice.test(post.title.trim())
    && !previewNotice.test(post.title.trim())
    && !preloadNotice.test(post.title.trim()));
  const overview = matching.find(post => typeof post.title === 'string' && overviewNotice.test(post.title.trim()));
  const preview = matching.find(post => typeof post.title === 'string' && previewNotice.test(post.title.trim()));
  const title = [detail, ...matching]
    .map(post => {
      if (typeof post?.title !== 'string') return undefined;
      return post.title.match(/«([^»]+)»/)?.[1]
        ?? post.title.match(/^([^|]+?)\s*\|\s*Обзор версии/i)?.[1]?.trim();
    })
    .find(Boolean);
  const image = [detail, overview, preview, ...matching].map(post => safeImage(post?.banner)).find(Boolean);
  // Only an excerpt in the calendar. Show it as plain text, never as external HTML.
  const source = [overview, preview, detail].find(post => typeof post?.description === 'string' && post.description.trim());
  const description = typeof source?.description === 'string' ? source.description : '';
  const content = description.match(/〓\s*Подробности обновления\s*〓\s*([^〓]+)/i)?.[1];
  const excerpt = content?.match(/◇\s*(.+)/s)?.[1] ?? content ?? description;
  const firstParagraph = excerpt.trim().split(/\n\s*\n|※/u)[0].replace(/\s+/g, ' ').trim();
  const sentences = firstParagraph.match(/.*?[.!?…]+(?=\s|$)|.+$/gu) ?? [];
  let summary = '';
  for (const sentence of sentences) {
    if (summary && summary.length + sentence.length > 420) break;
    summary += sentence;
  }
  return { title, image, summary: summary.trim() || undefined, sourceUrl: safeImage((source ?? detail ?? overview ?? preview)?.url) };
}

export async function getCalendarVersion(game: string, date: string, bannerVersion?: string): Promise<CalendarVersion | null> {
  const source = sources.find(([, name]) => name === game);
  if (!source) return null;
  const [slug, , code] = source;
  if (!code) return null;
  const [schedule, notices, info] = await Promise.all([versionSchedule(code, date), getNews(slug, 'notices'), getNews(slug, 'info')]);
  // Active banners can lead a delayed version schedule on patch day.
  const version = schedule && (!bannerVersion || compareVersions(schedule.version, bannerVersion) >= 0)
    ? schedule.version : bannerVersion;
  if (!version || !versionNumber.test(version)) return null;
  const period = schedule?.version === version ? schedule : null;
  if (schedule && !period && schedules.get(code)?.date === date) schedules.delete(code);
  const release = versionRelease([...notices, ...info], version);
  // The announcement thumbnail and the poster have different proportions and resolution.
  const image = period?.image ?? release.image;
  return {
    ...period,
    version,
    title: release.title ?? period?.title,
    image,
    ...(release.image && release.image !== image ? { imageFallback: release.image } : {}),
    summary: release.summary,
    sourceUrl: release.sourceUrl,
  };
}

function compareVersions(left: string, right: string) {
  const a = left.split('.').map(Number);
  const b = right.split('.').map(Number);
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference) return difference;
  }
  return 0;
}
