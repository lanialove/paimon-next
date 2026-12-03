import type { CatalogCharacter, GalleryQuery, GameInfo, MediaItem, NewsItem, PaimonRepository, TagInfo } from './types';
import { listBotCommands } from './botCommands';
import {
  buildGalleryTaxonomy,
  compareMediaItems,
  FALLBACK_GAMES,
  mediaItemMatches,
  normalizeGalleryQuery,
} from './galleryCatalog';
import { galleryAuthor, players } from './mockPlayers';

// Gallery entries and relationships for local development.
const media: MediaItem[] = [
  { id: 'robin', kind: 'photo', image: '/assets/media-01.webp',
    alt: 'Робин среди золотых ветвей', width: 736, height: 1298,
    author: { name: galleryAuthor.name, avatar: galleryAuthor.avatar, href: '/users/' + galleryAuthor.slug },
    tags: ['Робин', 'Хср'], publishedAt: '2026-11-28' },
  { id: 'illustration-05', kind: 'photo', image: '/assets/media-05.webp',
    alt: 'Девушка в вихре света', width: 1039, height: 2048, tags: ['Иллюстрации'], publishedAt: '2026-11-27' },
  { id: 'illustration-08', kind: 'photo', image: '/assets/media-08.webp',
    alt: 'Портрет в серебристом вихре', width: 1200, height: 1650, tags: ['Иллюстрации'], publishedAt: '2026-11-26' },
  { id: 'illustration-12', kind: 'photo', image: '/assets/media-12.webp',
    alt: 'Фиолетовый портрет', width: 736, height: 736, tags: ['Иллюстрации'], publishedAt: '2026-11-25' },
  { id: 'illustration-16', kind: 'photo', image: '/assets/media-16.webp',
    alt: 'Девушка с кошачьими ушами', width: 736, height: 736, tags: ['Иллюстрации'], publishedAt: '2026-11-24' },
  { id: 'illustration-20', kind: 'photo', image: '/assets/media-20.webp',
    alt: 'Героиня в чёрной шапке', width: 736, height: 1308, tags: ['Иллюстрации'], publishedAt: '2026-11-23' },
  { id: 'illustration-23', kind: 'photo', image: '/assets/media-23.webp',
    alt: 'Робин на синем фоне', width: 736, height: 1075, tags: ['Иллюстрации'], publishedAt: '2026-11-22' },
  { id: 'illustration-13', kind: 'photo', image: '/assets/media-13.webp',
    alt: 'Героиня со светлыми волосами', width: 1199, height: 848, tags: ['Иллюстрации'], publishedAt: '2026-11-21' },
  { id: 'illustration-17', kind: 'photo', image: '/assets/media-17.webp',
    alt: 'Героиня на красном диване', width: 736, height: 491, tags: ['Иллюстрации'], publishedAt: '2026-11-20' },
  { id: 'illustration-09', kind: 'photo', image: '/assets/media-09.webp',
    alt: 'Героиня в шляпе со звездой', width: 736, height: 736, tags: ['Иллюстрации'], publishedAt: '2026-11-19' },
  { id: 'illustration-24', kind: 'photo', image: '/assets/media-24.webp',
    alt: 'Две девушки за столом', width: 735, height: 714, tags: ['Иллюстрации'], publishedAt: '2026-11-18' },
  { id: 'illustration-02', kind: 'photo', image: '/assets/media-02.webp',
    alt: 'Голубоволосая героиня в венке', width: 1200, height: 1787, tags: ['Иллюстрации'], publishedAt: '2026-11-17' },
  { id: 'illustration-18', kind: 'photo', image: '/assets/media-18.webp',
    alt: 'Две сцены с персонажами', width: 736, height: 1051, tags: ['Иллюстрации'], publishedAt: '2026-11-16' },
  { id: 'illustration-21', kind: 'photo', image: '/assets/media-21.webp',
    alt: 'Героиня с розовыми волосами', width: 736, height: 736, tags: ['Иллюстрации'], publishedAt: '2026-11-15' },
  { id: 'illustration-14', kind: 'photo', image: '/assets/media-14.webp',
    alt: 'Фигура в луче света', width: 860, height: 1536, tags: ['Иллюстрации'], publishedAt: '2026-11-14' },
  { id: 'illustration-06', kind: 'photo', image: '/assets/media-06.webp',
    alt: 'Робин в вечернем свете', width: 736, height: 1074, tags: ['Иллюстрации'], publishedAt: '2026-11-13' },
  { id: 'illustration-10', kind: 'photo', image: '/assets/media-10.webp',
    alt: 'Девушка с десертом', width: 736, height: 940, tags: ['Иллюстрации'], publishedAt: '2026-11-12' },
  { id: 'illustration-25', kind: 'photo', image: '/assets/media-25.webp',
    alt: 'Чёрно-белый портрет', width: 736, height: 736, tags: ['Иллюстрации'], publishedAt: '2026-11-11' },
  { id: 'illustration-22', kind: 'photo', image: '/assets/media-22.webp',
    alt: 'Портрет в фиолетовом свете', width: 1144, height: 2048, tags: ['Иллюстрации'], publishedAt: '2026-11-10' },
  { id: 'illustration-19', kind: 'photo', image: '/assets/media-19.webp',
    alt: 'Ночная иллюстрация', width: 1200, height: 2016, tags: ['Иллюстрации'], publishedAt: '2026-11-09' },
  { id: 'illustration-07', kind: 'photo', image: '/assets/media-07.webp',
    alt: 'Набросок девушки с бантом', width: 1200, height: 1200, tags: ['Иллюстрации'], publishedAt: '2026-11-07' },
  { id: 'illustration-26', kind: 'photo', image: '/assets/media-26.webp',
    alt: 'Девушка в зелёных тонах', width: 736, height: 736, tags: ['Иллюстрации'], publishedAt: '2026-11-06' },
  { id: 'illustration-15', kind: 'photo', image: '/assets/media-15.webp',
    alt: 'Героиня на тёмном фоне', width: 736, height: 1308, tags: ['Иллюстрации'], publishedAt: '2026-11-05' },
  { id: 'illustration-11', kind: 'photo', image: '/assets/media-11.webp',
    alt: 'Портрет в холодных тонах', width: 1199, height: 1411, tags: ['Иллюстрации'], publishedAt: '2026-11-04' },
  { id: 'illustration-04', kind: 'photo', image: '/assets/media-04.webp',
    alt: 'Портрет в бордовых тонах', width: 736, height: 736, tags: ['Иллюстрации'], publishedAt: '2026-11-03' },
];

const news: NewsItem[] = [
  { id: 'calendar', title: 'Календарь событий уже на сайте!', description: 'Ивенты, баннеры и дни рождения игроков и персонажей — в одном календаре.', publishedAt: '2026-11-22', authorSlug: 'north' },
  { id: 'gallery', title: 'Новые работы в галерее', description: 'В галерее появились иллюстрации с героями Тейвата и Звёздного экспресса.', publishedAt: '2026-11-20', authorSlug: 'lyra' },
];

const mockGames: GameInfo[] = [...FALLBACK_GAMES];

const mockCharacters: CatalogCharacter[] = [
  { id: 'furina', name: 'Фурина', game: 'genshin', image: '/assets/games/genshin.webp' },
  { id: 'yae_miko', name: 'Яэ Мико', game: 'genshin', image: '/assets/players/yae-miko.webp' },
  { id: 'hsr-1309', name: 'Робин', game: 'hsr', image: '/assets/media-01.webp' },
  { id: 'hsr-1408', name: 'Фаенон', game: 'hsr', image: '/assets/games/hsr.webp' },
  { id: 'hsr-1407', name: 'Кастория', game: 'hsr', image: '/assets/players/castorice.webp' },
  { id: 'zzz-1031', name: 'Николь', game: 'zzz', image: '/assets/players/nicole.webp' },
];

const mockTags: TagInfo[] = [
  { id: 1, name: 'Робин', aliases: [], characterIds: ['hsr-1309'] },
  { id: 2, name: 'фурина', aliases: [], characterIds: ['furina'] },
  { id: 3, name: 'фаенон', aliases: [], characterIds: ['hsr-1408'] },
  { id: 4, name: 'Иллюстрации', aliases: [], characterIds: [] },
  { id: 5, name: 'мем', aliases: [], characterIds: [] },
];

const mockTaxonomy = buildGalleryTaxonomy(mockCharacters, mockTags, mockGames);

function filterMedia(query: GalleryQuery) {
  const normalized = normalizeGalleryQuery(query);
  return media
    .filter(item => mediaItemMatches(item, normalized, mockTaxonomy))
    .sort((a, b) => compareMediaItems(a, b, normalized.sort));
}

export const mockRepository: Omit<PaimonRepository,
  'listCalendarEvents' | 'getCalendarVersion' | 'getInsights' | 'getLore' | 'listCanonicalCharacters' |
  'getCanonicalCharacter' | 'getCharacterCard' | 'listTierlists' | 'getTierlist'
> = {
  async listMediaPage(query: GalleryQuery, page = 1) {
    const items = filterMedia(query);
    return { items: items.slice((page - 1) * 24, page * 24), page, pages: Math.max(Math.ceil(items.length / 24), 1), total: items.length };
  },
  async listMedia(query: GalleryQuery) {
    return filterMedia(query);
  },
  async getMedia(id) { return media.find(item => item.id === id) ?? null; },
  async listCharacterCatalog() { return mockCharacters.map(item => ({ ...item })); },
  async listTags() { return mockTags.map(item => ({ ...item, aliases: [...item.aliases], characterIds: [...item.characterIds] })); },
  async listGames() { return mockGames.map(item => ({ ...item })); },
  async listNews() { return news; },
  async getNews(id) {
    const item = news.find(post => post.id === id);
    return item ? { ...item, content: item.description, tags: [] } : null;
  },
  async listPlayers() {
    return players.map(({ slug, name, avatar, role, games, characters }) => ({
      slug, name, avatar, role, games,
      characters: [...characters].sort((a, b) => Number(!!b.primary) - Number(!!a.primary)),
    })).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  },
  async getPlayer(slug) {
    const player = players.find(entry => entry.slug === slug);
    if (!player) return null;

    return {
      ...player,
      media: media.filter(item => item.author?.href === '/users/' + slug),
      news: news.filter(post => post.authorSlug === slug),
    };
  },
  async search(query) {
    return { query, groups: {} };
  },
  listBotCommands,
};
