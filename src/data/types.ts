export type MediaKind = 'photo' | 'video' | 'link';

export interface MediaItem {
  id: string;
  kind: MediaKind;
  image: string;
  alt: string;
  width?: number;
  height?: number;
  author?: { name: string; href: string; avatar?: string };
  tags: string[];
  publishedAt: string;
  sourceUrl?: string;
}

export interface GalleryQuery {
  kind?: MediaKind;
  tag?: string;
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

export type CalendarKind = 'event' | 'banner' | 'stream' | 'player_birthday' | 'character_birthday';

export interface CalendarBanner {
  category: 'character' | 'weapon' | 'other';
  version?: string;
  artwork?: string;
  featured: Array<{ name: string; image?: string }>;
}

export interface CalendarVersionNote {
  title: string;
  href: string;
}

export interface CalendarEvent {
  id: string;
  kind: CalendarKind;
  title: string;
  game?: string;
  start: string;
  end: string;
  startsAt?: number;
  endsAt?: number;
  banner?: CalendarBanner;
  description?: string;
  image?: string;
  cycle?: boolean;
  playerSlug?: string;
  href?: string;
  avatar?: string;
}

export interface NewsItem {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
  href?: string;
  authorSlug?: string;
}

export interface PlayerCharacter {
  name: string;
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
  listMediaPage(query: GalleryQuery, page?: number): Promise<Page<MediaItem>>;
  listMedia(query: GalleryQuery): Promise<MediaItem[]>;
  getMedia(id: string): Promise<MediaItem | null>;
  listNews(): Promise<NewsItem[]>;
  listPlayers(): Promise<PlayerSummary[]>;
  getPlayer(slug: string): Promise<PlayerProfile | null>;
  listCalendarEvents(): Promise<CalendarEvent[]>;
  getCalendarVersionNote(game: string, version: string): Promise<CalendarVersionNote | null>;
  listBotCommands(): Promise<BotCommand[]>;
}
