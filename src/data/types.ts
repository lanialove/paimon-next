export type MediaKind = 'photo' | 'video' | 'link';

export interface MediaItem {
  id: string;
  kind: MediaKind;
  image: string;
  thumbnailUrl?: string;
  alt: string;
  width?: number;
  height?: number;
  author?: { name: string; href: string; avatar?: string };
  tags: string[];
  publishedAt: string;
  sourceUrl?: string;
  gameCodes?: string[];
}

export interface CatalogCharacter {
  id: string;
  name: string;
  game: string;
  image: string;
}

export interface TagInfo {
  id: number;
  name: string;
  aliases: string[];
  characterIds: string[];
}

export interface GameInfo {
  code: string;
  name: string;
}

export interface GalleryQuery {
  kind?: MediaKind;
  kinds?: MediaKind[];
  tag?: string;
  tags?: string[];
  game?: string;
  games?: string[];
  characters?: string[];
  from?: string;
  to?: string;
  sort: 'newest' | 'oldest';
}

export interface Page<T> {
  items: T[];
  page: number;
  pages: number;
  total: number;
}

export type SearchResultKind = 'media' | 'player' | 'character' | 'tag' | 'news' | 'tierlist';

export interface SearchResult {
  kind: SearchResultKind;
  id: string;
  title: string;
  subtitle?: string | null;
  href: string;
}

export interface SearchResponse {
  query: string;
  groups: Record<string, SearchResult[]>;
}

export type CalendarKind = 'event' | 'banner' | 'stream' | 'player_birthday' | 'character_birthday';

export type CalendarBannerItemKind = 'character' | 'weapon' | 'light_cone' | 'w_engine';

export interface CalendarBannerItem {
  id: string;
  name: string;
  kind: CalendarBannerItemKind;
  rarity?: string;
  image?: string;
  imageFallback?: string;
  illustration?: string;
  illustrationFallback?: string;
  signatureId?: string;
}

export interface CalendarBanner {
  id?: string;
  category: 'character' | 'weapon' | 'other';
  bannerType?: string;
  title?: string;
  version?: string;
  artwork?: string;
  featured: CalendarBannerItem[];
  items: CalendarBannerItem[];
}

export interface CalendarVersion {
  version: string;
  title?: string;
  image?: string;
  imageFallback?: string;
  sourceUrl?: string;
  summary?: string;
  // The version source supplies calendar dates without a time zone.
  start?: string;
  end?: string;
}

export interface CalendarEvent {
  id: string;
  kind: CalendarKind;
  title: string;
  game?: string;
  typeName?: string;
  start: string;
  end: string;
  startsAt?: number;
  endsAt?: number;
  banner?: CalendarBanner;
  description?: string;
  image?: string;
  cycle?: boolean;
  rewards?: Array<{ id: string; name: string; image?: string; amount?: number }>;
  playerSlug?: string;
  href?: string;
  avatar?: string;
  /** Set on an early answer: artwork for this entry may still arrive. */
  artPending?: boolean;
}

export interface CalendarProgress {
  events: CalendarEvent[];
  /** Games whose schedule has not arrived yet. */
  pendingGames: string[];
}

export interface CalendarLoadOptions {
  /** The game on screen: its schedule is requested before the others. */
  firstGame?: string;
  /** Receives what has arrived so far, before the complete list is ready. */
  onProgress?: (progress: CalendarProgress) => void;
}

export interface NewsItem {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
  href?: string;
  authorSlug?: string;
  source?: 'community' | 'hoyolab';
  gameCode?: string;
  gameName?: string;
}

export interface NewsMediaItem {
  url: string;
  width: number;
  height: number;
}

export interface NewsDetails extends NewsItem {
  content: string;
  coverImage?: string | null;
  coverAlt?: string | null;
  tags: string[];
  media?: NewsMediaItem[];
}

export interface PlayerCharacter {
  name: string;
  catalogId?: string;
  gameCode?: string;
  gameName?: string;
  birthMonth?: number;
  birthDay?: number;
  href?: string;
  portrait?: string;
  description?: string;
  primary?: boolean;
}

export interface PlayerSummary {
  slug: string;
  name: string;
  avatar?: string;
  role?: string;
  games?: string[];
  characters: PlayerCharacter[];
}

export interface PlayerTierlist {
  title: string;
  game?: string;
  href?: string;
}

export interface CatalogMetadata {
  id: string;
  name: string;
}

export type CharacterAvailability = 'playable' | 'upcoming' | 'npc';

export interface CanonicalCharacter {
  id: string;
  name: string;
  game: string;
  birthMonth?: number;
  birthDay?: number;
  region: CatalogMetadata;
  element: CatalogMetadata;
  gender: CatalogMetadata;
  rarity?: number;
  release?: number;
  image: string;
  availability: CharacterAvailability;
  affiliations: CatalogMetadata[];
}

export interface CharacterTag {
  id: number;
  name: string;
  aliases: string[];
  characterIds: string[];
}

export interface CharacterOwner {
  id: number;
  name: string;
  href: string;
}

export interface CanonicalCharacterOwner extends CharacterOwner {
  characterId?: number;
  characterHref?: string;
  roleName?: string;
  isPrimary?: boolean;
}

export interface CanonicalCharacterDetails extends CanonicalCharacter {
  owners: CanonicalCharacterOwner[];
  tags: CharacterTag[];
  media: MediaItem[];
}

export interface PlayerCharacterCard {
  id: number;
  name: string;
  catalogId?: string;
  gameCode?: string;
  gameName?: string;
  birthMonth?: number;
  birthDay?: number;
  birthDate?: string;
  photo?: string;
  description?: string;
  isPrimary: boolean;
  position?: string;
  affiliations: string[];
  owner: CharacterOwner;
  wikiUrl?: string;
  tags: CharacterTag[];
  media?: MediaItem[];
}

export interface TierListPreviewRow {
  tier: string;
  characters: CanonicalCharacter[];
}

export interface TierListSummary {
  id: number;
  title: string;
  authorNote?: string;
  owner: CharacterOwner;
  games: string[];
  rankedCount: number;
  totalCount: number;
  updatedAt: string;
  href: string;
  previewRows: TierListPreviewRow[];
}

export interface TierListEntry {
  characterId: string;
  tier: string;
  position: number;
  character?: CanonicalCharacter;
}

export interface TierList extends TierListSummary {
  entries: TierListEntry[];
  tierDescriptions: Record<string, string>;
}

export interface PlayerProfile extends PlayerSummary {
  bio?: string;
  birthday?: string;
  tierlists: PlayerTierlist[];
  media: MediaItem[];
  news: NewsItem[];
}

export type BotCommandCategory = 'tags' | 'profile' | 'games';

export interface BotCommand {
  name: string;
  title: string;
  arguments?: string;
  description: string;
  category: BotCommandCategory;
  example: {
    value?: string;
    reply: string;
    hint?: string;
  };
}

export interface PaimonRepository {
  getInsights(period: string): Promise<InsightsResponse>;
  getLore(signal?: AbortSignal): Promise<LorePage>;
  listMediaPage(query: GalleryQuery, page?: number, signal?: AbortSignal): Promise<Page<MediaItem>>;
  listMedia(query: GalleryQuery): Promise<MediaItem[]>;
  getMedia(id: string): Promise<MediaItem | null>;
  listCharacterCatalog(): Promise<CatalogCharacter[]>;
  listTags(): Promise<TagInfo[]>;
  listGames(): Promise<GameInfo[]>;
  listNews(): Promise<NewsItem[]>;
  getNews(id: string, signal?: AbortSignal): Promise<NewsDetails | null>;
  listPlayers(): Promise<PlayerSummary[]>;
  getPlayer(slug: string): Promise<PlayerProfile | null>;
  listCanonicalCharacters(): Promise<CanonicalCharacter[]>;
  getCanonicalCharacter(id: string): Promise<CanonicalCharacterDetails | null>;
  getCharacterCard(id: string): Promise<PlayerCharacterCard | null>;
  listTierlists(): Promise<TierListSummary[]>;
  getTierlist(id: string): Promise<TierList | null>;
  search(query: string, signal?: AbortSignal): Promise<SearchResponse>;
  listCalendarEvents(options?: CalendarLoadOptions): Promise<CalendarEvent[]>;
  getCalendarVersion(game: string, date: string, bannerVersion?: string): Promise<CalendarVersion | null>;
  listBotCommands(): Promise<BotCommand[]>;
}

export interface InsightRelation { word: string; count: number; score: number }
export interface InsightNode {
  word: string;
  count: number;
  x: number;
  y: number;
  radius?: number;
  font_size?: number;
  community?: number;
  related: InsightRelation[];
}
export interface InsightEdge {
  source: string;
  target: string;
  count: number;
  score: number;
  strength?: number;
}
export interface InsightsResponse {
  years: string[];
  selected_period: string;
  insights: {
    messages?: number;
    words?: number;
    authors?: number;
    date_range: string;
    first_date: string | null;
    last_date: string | null;
    map: { nodes: InsightNode[]; edges: InsightEdge[] };
  };
}

export interface LoreGame {
  key: string;
  name: string;
  title: string;
  description: string;
  entryCount: number;
}

export interface LoreEntry {
  game: string;
  date: string;
  title: string;
  text: string;
  source: number;
  sourceUrl: string;
}

export interface LorePage {
  games: LoreGame[];
  selectedGame: string;
  selectedGameName: string;
  entries: LoreEntry[];
}
