import { memo, useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { Popover } from '@base-ui/react/popover';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Compass01Icon,
  Crown02Icon,
  GameController01Icon,
  Search01Icon,
  StarAward01Icon,
  Tick02Icon,
  SortByDown01Icon,
  UserStar01Icon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import type { PlayerProfile, PlayerSummary } from '../data/types';
import { MediaPreview } from '../components/MediaPreview';
import { measureCard } from '../components/measureCard';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import {
  collectCharacters,
  collectGames,
  collectRoles,
  filterAndSortPlayers,
  getTitleTier,
  groupPlayers,
  normalizePlayerSort,
  playerCatalogLine,
  type PlayerSort,
} from './playersCatalog';
import './players.css';

const newsDate = new Intl.DateTimeFormat('ru', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});

const GAME_AVATARS: Record<string, string> = {
  'Genshin Impact': '/assets/games/genshin.webp',
  'Honkai: Star Rail': '/assets/games/hsr.webp',
  'Zenless Zone Zero': '/assets/games/zzz.webp',
  'Wuthering Waves': '/assets/games/wuwa.webp',
};

function GameAvatar({ name, eager = false }: { name: string; eager?: boolean }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = GAME_AVATARS[name];
  if (!src || failedSrc === src) {
    return (
      <span className="players-menu-avatar" aria-hidden="true">
        <HugeiconsIcon icon={GameController01Icon} size={13} />
      </span>
    );
  }
  return (
    <span className="players-menu-avatar" aria-hidden="true">
      <SmoothImage src={src} alt="" loading={eager ? "eager" : "lazy"} skeletonShape="circle" skeletonSurface="subtle" onError={() => setFailedSrc(src)} />
    </span>
  );
}

type CatalogOption = { value: string; label: string; leading?: ReactNode };

const ROLE_OPTIONS: CatalogOption[] = [
  { value: '', label: 'Любой титул' },
  { value: 'special', label: 'Особые титулы' },
  { value: 'none', label: 'Без титула' },
];

const CHARACTER_OPTIONS: CatalogOption[] = [
  { value: '', label: 'Все игроки' },
  { value: 'with', label: 'С персонажами' },
  { value: 'without', label: 'Без персонажей' },
];

const SORT_OPTIONS: { value: PlayerSort; label: string }[] = [
  { value: 'name-asc', label: 'По имени, А–Я' },
  { value: 'name-desc', label: 'По имени, Я–А' },
  { value: 'role', label: 'Сначала особые титулы' },
  { value: 'characters', label: 'По числу персонажей' },
];

const CATALOG_SCROLL_KEY = 'paimon:users-catalog-scroll';
const playerPlural = new Intl.PluralRules('ru');
const playerNouns = { one: 'игрок', few: 'игрока', many: 'игроков', other: 'игроков' } as const;

function peopleCount(count: number) {
  const form = playerPlural.select(count);
  return count + ' ' + playerNouns[form === 'one' || form === 'few' || form === 'many' ? form : 'other'];
}

function rememberCatalogPlace(search: string, slug: string) {
  sessionStorage.setItem(CATALOG_SCROLL_KEY, JSON.stringify({ search, slug, y: window.scrollY }));
}

function CatalogPicker({ label, value, options, icon, searchable = false, disabled = false, sort = false, onChange }: {
  label: string;
  value: string;
  options: CatalogOption[];
  icon: IconSvgElement;
  searchable?: boolean;
  disabled?: boolean;
  sort?: boolean;
  onChange: (value: string) => void;
}) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const term = deferredQuery.trim().toLocaleLowerCase('ru');
  const selection = value ? options.find(option => option.value === value)?.label ?? value : '';
  const visibleOptions = useMemo(
    () => (term ? options.filter(option => option.label.toLocaleLowerCase('ru').includes(term)) : options),
    [options, term],
  );

  return (
    <Popover.Root onOpenChange={open => { if (open) setQuery(''); }}>
      <Popover.Trigger
        className="players-picker"
        data-active={(!sort && Boolean(value)) || undefined}
        disabled={disabled}
        aria-label={selection ? label + ': ' + selection : label}
      >
        <HugeiconsIcon icon={icon} size={17} aria-hidden="true" />
        <span>{selection || label}</span>
        <HugeiconsIcon icon={ArrowDown01Icon} size={15} className="players-picker-chevron" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="players-picker-position" sideOffset={8} align={sort ? 'end' : 'start'} collisionPadding={16}>
          <Popover.Popup className="players-picker-popup">
            <Popover.Title className="players-picker-heading">{label}</Popover.Title>
            {searchable && (
              <div className="players-submenu-search">
                <HugeiconsIcon icon={Search01Icon} size={17} aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Найти персонажа"
                  placeholder="Найти персонажа"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                />
              </div>
            )}
            <div className="players-picker-options">
              {visibleOptions.map(option => (
                <Popover.Close
                  key={option.value}
                  className="players-picker-option"
                  aria-pressed={option.value === value}
                  onClick={() => onChange(option.value)}
                >
                  {option.leading}
                  <span>{option.label}</span>
                  {option.value === value && <HugeiconsIcon icon={Tick02Icon} size={17} aria-hidden="true" />}
                </Popover.Close>
              ))}
              {!visibleOptions.length && <p className="players-picker-empty">Персонажи не найдены</p>}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function PlayerPortrait({ name, src, eager = false, priority = false, className = '' }: {
  name: string; src?: string; eager?: boolean; priority?: boolean; className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();

  return (
    <span
      className={'player-portrait' + (className ? ' ' + className : '')}
      aria-hidden="true"
    >
      {src && src !== failedSrc
        ? <SmoothImage
            src={src}
            alt=""
            width="288"
            height="288"
            loading={eager || priority ? 'eager' : 'lazy'}
            priority={priority}
            skeletonShape="circle"
            onError={() => setFailedSrc(src)}
          />
        : <span>{Array.from(name)[0]?.toLocaleUpperCase('ru')}</span>}
    </span>
  );
}

function PlayerTitle({ role }: { role: string }) {
  const tier = getTitleTier(role);
  const icon = tier === 'archon' ? Crown02Icon : tier === 'elder' ? StarAward01Icon : Compass01Icon;

  return (
    <span className={'player-title player-title-' + tier}>
      <HugeiconsIcon icon={icon} size={15} className="player-title-icon" aria-hidden="true" />
      <span>{role}</span>
    </span>
  );
}

const PlayerCatalogCard = memo(function PlayerCatalogCard({ player, query, characterFilter, gameFilter, catalogSearch, eager, priority }: {
  player: PlayerSummary;
  query: string;
  characterFilter: string;
  gameFilter: string;
  catalogSearch: string;
  eager: boolean;
  priority: boolean;
}) {
  const line = playerCatalogLine(player, query);
  const selectedCharacter = player.characters.find(entry => entry.name === characterFilter);
  const term = query.trim().replace(/^@/, '').toLocaleLowerCase('ru');
  const matchingGame = term ? player.games?.find(name => name.toLocaleLowerCase('ru').includes(term)) : undefined;
  const character = selectedCharacter ?? (!gameFilter && !matchingGame
    ? player.characters.find(entry => entry.name === line.character) ?? player.characters[0]
    : undefined);
  const game = gameFilter || matchingGame || player.games?.[0];
  const extra = player.characters.length - 1;
  const titleTier = player.role ? getTitleTier(player.role) : undefined;

  return (
    <Link
      id={'players-profile-' + player.slug}
      to={'/users/' + encodeURIComponent(player.slug)}
      state={{ catalogSearch }}
      className="player-catalog-card card-surface"
      ref={measureCard}
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        rememberCatalogPlace(catalogSearch, player.slug);
      }}
    >
      <span className="player-catalog-identity">
        <PlayerPortrait name={player.name} src={player.avatar} eager={eager} priority={priority} />
        <span className="player-catalog-copy">
          <strong>{player.name}</strong>
          {player.role && <span className="player-catalog-title" data-tier={titleTier}>{player.role}</span>}
        </span>
        <HugeiconsIcon icon={ArrowRight01Icon} size={19} className="player-catalog-arrow" aria-hidden="true" />
      </span>
      {(character || game) && (
        <span className="player-catalog-context">
          {character ? (
            <>
              <PlayerPortrait name={character.name} src={character.portrait} className="player-catalog-mini" eager={eager} />
              <span className="sr-only">Персонаж </span>
              <span>{character.name}</span>
              {extra > 0 && <span className="player-catalog-more" aria-label={'Ещё персонажей: ' + extra}>+{extra}</span>}
            </>
          ) : game && (
            <>
              <GameAvatar name={game} eager={eager} />
              <span>{game}</span>
            </>
          )}
        </span>
      )}
    </Link>
  );
});

export function PlayersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { search } = useLocation();
  const reduced = useReducedMotion();
  const [players, setPlayers] = useState<PlayerSummary[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const restoredScroll = useRef(false);
  const searchId = useId();

  const query = searchParams.get('q') ?? '';
  const deferredQuery = useDeferredValue(query);
  const roleFilter = searchParams.get('role') ?? '';
  const gameFilter = searchParams.get('game') ?? '';
  const charFilter = searchParams.get('char') ?? searchParams.get('chars') ?? '';
  const sortFilter = normalizePlayerSort(searchParams.get('sort'));
  const hasActiveFilters = Boolean(roleFilter || gameFilter || charFilter);
  const hasQueryOrFilters = Boolean(query.trim()) || hasActiveFilters;

  const roleOptions = useMemo(() => [
    ...ROLE_OPTIONS,
    ...collectRoles(players ?? []).map(role => ({ value: role, label: role })),
  ], [players]);
  const gameOptions = useMemo(() => [
    { value: '', label: 'Все игры' },
    ...collectGames(players ?? []).map(game => ({ value: game, label: game, leading: <GameAvatar name={game} eager /> })),
  ], [players]);
  const characterOptions = useMemo(() => [
    ...CHARACTER_OPTIONS,
    ...collectCharacters(players ?? []).map(character => ({
      value: character.name,
      label: character.name,
      leading: <PlayerPortrait className="player-picker-avatar" name={character.name} src={character.portrait} />,
    })),
  ], [players]);

  const catalogFilters = useMemo(() => ({
    query: deferredQuery, role: roleFilter, game: gameFilter, character: charFilter, sort: sortFilter,
  }), [deferredQuery, roleFilter, gameFilter, charFilter, sortFilter]);

  const found = useMemo(
    () => (players ? filterAndSortPlayers(players, catalogFilters) : undefined),
    [players, catalogFilters],
  );
  const alphabetical = sortFilter === 'name-asc' || sortFilter === 'name-desc';
  const sections = useMemo(
    () => found && !deferredQuery.trim() ? groupPlayers(found, catalogFilters) : [],
    [found, catalogFilters, deferredQuery],
  );
  const groups = sortFilter === 'role' && !deferredQuery.trim() ? sections : [{ title: '', players: found ?? [] }];
  const letters = alphabetical && sections.length > 1 ? sections.filter(section => section.title) : [];

  useEffect(() => {
    document.title = 'Игроки — Paimon';
    let active = true;
    repository.listPlayers().then(items => {
      if (active) setPlayers(items);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (!found || restoredScroll.current) return;
    restoredScroll.current = true;
    const raw = sessionStorage.getItem(CATALOG_SCROLL_KEY);
    sessionStorage.removeItem(CATALOG_SCROLL_KEY);
    if (!raw) return;
    let saved: { search?: string; slug?: string; y?: number };
    try {
      saved = JSON.parse(raw) as typeof saved;
    } catch {
      return;
    }
    if (!saved || saved.search !== window.location.search || typeof saved.y !== 'number') return;
    const top = saved.y;
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top, behavior: 'instant' });
      if (saved.slug) document.getElementById('players-profile-' + saved.slug)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [found]);

  useEffect(() => {
    if (!found) return;
    const message = found.length ? peopleCount(found.length) : 'Игроки не найдены';
    const timer = window.setTimeout(() => setStatusAnnouncement(message), 250);
    return () => window.clearTimeout(timer);
  }, [found]);

  function updateParams(updates: Partial<Record<'q' | 'role' | 'game' | 'char' | 'sort', string>>) {
    const next = new URLSearchParams(searchParams);
    if ('char' in updates) next.delete('chars');
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setSearchParams(next, { replace: true });
  }

  return (
    <main id="main" className="players-page players-catalog">
      <search className="players-search-area" aria-label="Поиск и фильтры каталога игроков">
        <div className="players-intro">
          <div>
            <h1>Игроки</h1>
            <p>Участники сообщества и их персонажи</p>
          </div>
          <form className="players-search-form" onSubmit={event => event.preventDefault()}>
            <div className="players-search-field">
              <HugeiconsIcon icon={Search01Icon} size={22} aria-hidden="true" />
              <label htmlFor={searchId} className="sr-only">Поиск игроков</label>
              <input
                id={searchId}
                ref={input}
                type="search"
                name="q"
                placeholder="Имя, персонаж, игра или титул"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                value={query}
                onChange={event => updateParams({ q: event.target.value })}
              />
              {query && (
                <button
                  type="button"
                  className="players-search-clear"
                  aria-label="Очистить поиск игроков"
                  onClick={() => {
                    updateParams({ q: '' });
                    input.current?.focus();
                  }}
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
                </button>
              )}
            </div>
          </form>
        </div>
        <div className="players-filters" aria-label="Фильтры" role="group">
          <CatalogPicker label="Титул" value={roleFilter} options={roleOptions} icon={Crown02Icon} disabled={!players}
            onChange={role => updateParams({ role })} />
          <CatalogPicker label="Персонаж" value={charFilter} options={characterOptions} icon={UserStar01Icon} disabled={!players} searchable
            onChange={char => updateParams({ char })} />
          <CatalogPicker label="Игра" value={gameFilter} options={gameOptions} icon={GameController01Icon} disabled={!players}
            onChange={game => updateParams({ game })} />
          {hasActiveFilters && (
            <button type="button" className="players-reset" onClick={() => {
              updateParams({ role: '', game: '', char: '' });
              input.current?.focus();
            }}>
              Сбросить фильтры
            </button>
          )}
        </div>
      </search>

      <div className="players-results-bar">
        <p className="players-count">
          {found ? peopleCount(found.length) : !failed && <Skeleton width="6rem" height="1.125rem" />}
        </p>
        <div className="players-results-controls">
          {letters.length > 0 && (
            <label className="players-jump">
              <span className="sr-only">Перейти к букве</span>
              <select value="" onChange={event => {
                const card = document.getElementById('players-profile-' + event.target.value);
                card?.focus({ preventScroll: true });
                card?.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' });
              }}>
                <option value="" disabled>Буква</option>
                {letters.map(section => <option key={section.title} value={section.players[0].slug}>{section.title}</option>)}
              </select>
              <HugeiconsIcon icon={ArrowDown01Icon} size={14} aria-hidden="true" />
            </label>
          )}
          <CatalogPicker label="Сортировка" value={sortFilter} options={SORT_OPTIONS} icon={SortByDown01Icon} sort disabled={!players}
            onChange={sort => updateParams({ sort: sort === 'name-asc' ? '' : sort })} />
        </div>
      </div>

      {failed ? (
        <div className="players-message players-empty">
          <h2 role="alert">Не удалось загрузить игроков</h2>
          <button type="button" className="players-empty-reset" onClick={() => {
            setFailed(false);
            setAttempt(value => value + 1);
          }}>Повторить</button>
        </div>
      ) : !found ? (
        <PlayersDirectorySkeleton />
      ) : (
        <>
          <p className="sr-only" role="status">{statusAnnouncement}</p>
          {found.length ? groups.map((group, groupIndex) => (
            <section className="players-group" key={group.title || 'results'} aria-label={group.title || 'Каталог игроков'}>
              {group.title && <h2>{group.title}</h2>}
              <ul className="players-list">
                {group.players.map((player, index) => (
                  <li key={player.slug}>
                    <PlayerCatalogCard player={player} query={deferredQuery} characterFilter={charFilter} gameFilter={gameFilter}
                      catalogSearch={search} eager={groupIndex === 0 && index < 6} priority={groupIndex === 0 && index === 0} />
                  </li>
                ))}
              </ul>
            </section>
          )) : (
            <div className="players-message players-empty">
              <h2>{hasQueryOrFilters ? 'Никого не нашли' : 'В каталоге пока нет игроков'}</h2>
              {hasQueryOrFilters && (
                <>
                  <p>Попробуйте другое имя или снимите фильтры.</p>
                  <button type="button" className="players-empty-reset" onClick={() => {
                    updateParams({ q: '', role: '', game: '', char: '' });
                    input.current?.focus();
                  }}>Показать всех</button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}

function ProfileItem({ href, className, children }: { href?: string; className?: string; children: ReactNode }) {
  if (!href) return <div className={className}>{children}</div>;
  return <Link to={href} className={className}>
    {children}
    <HugeiconsIcon icon={ArrowRight01Icon} size={18} aria-hidden="true" />
  </Link>;
}

function ProfileContent({ profile }: { profile: PlayerProfile }) {
  const reduced = useReducedMotion();
  const { name, avatar, role, bio, birthday, games, characters, tierlists, media, news } = profile;
  const orderedCharacters = [...characters].sort((a, b) => Number(!!b.primary) - Number(!!a.primary));
  const hasContent = characters.length > 0 || media.length > 0 || tierlists.length > 0 || news.length > 0;

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: .22, ease: 'easeOut' }}
    >
      <header className="player-identity">
        <PlayerPortrait name={name} src={avatar} priority />
        <div className="player-identity-copy">
          <h1>{name}</h1>
          {role && <PlayerTitle role={role} />}
        </div>
      </header>

      {(bio || birthday || games?.length) ? (
        <div className="player-about">
          {(birthday || games?.length) ? (
            <dl>
              {birthday && <div><dt>День рождения</dt><dd>{birthday}</dd></div>}
              {!!games?.length && (
                <div>
                  <dt>Игры</dt>
                  <dd className="player-games">
                    {games.map(game => (
                      <span key={game} className="player-game">
                        <GameAvatar name={game} />
                        <span>{game}</span>
                      </span>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          ) : null}
          {bio && <p>{bio}</p>}
        </div>
      ) : null}

      {hasContent ? (
        <div className="player-content">
          {orderedCharacters.length > 0 && (
            <section aria-labelledby="player-characters">
              <h2 id="player-characters">Персонажи</h2>
              <ul className="player-characters">
                {orderedCharacters.map(character => (
                  <li key={character.href ?? character.name}>
                    <ProfileItem href={character.href} className={'player-character' + (character.primary ? ' player-character-primary' : '')}>
                      <PlayerPortrait name={character.name} src={character.portrait} />
                      <span className="player-character-info">
                        {character.primary && <span className="player-character-label">Основной</span>}
                        <strong>{character.name}</strong>
                        {character.description && <span className="player-card-meta">{character.description}</span>}
                      </span>
                    </ProfileItem>
                    {character.catalogId && character.gameCode && <Link className="player-canonical-link" to={'/characters/' + encodeURIComponent(character.catalogId)}>
                      Каноническая страница<HugeiconsIcon icon={ArrowRight01Icon} size={15} aria-hidden="true" />
                    </Link>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {media.length > 0 && (
            <section aria-labelledby="player-media">
              <h2 id="player-media">Работы в галерее</h2>
              <ul className="player-works">
                {media.map((item, index) => (
                  <li key={item.id}>
                    <Link to={'/media/' + item.id} className="player-work">
                      <span className="player-work-media">
                        <MediaPreview item={item} decorative eager={index < 4} />
                      </span>
                      <span>{item.alt}<HugeiconsIcon icon={ArrowRight01Icon} size={18} aria-hidden="true" /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {tierlists.length > 0 && (
            <section aria-labelledby="player-tierlists">
              <h2 id="player-tierlists">Тирлисты</h2>
              <ul className="player-related">
                {tierlists.map(tierlist => (
                  <li key={tierlist.href ?? tierlist.title}>
                    <ProfileItem href={tierlist.href}>
                      <span>
                        <strong>{tierlist.title}</strong>
                        {tierlist.game && <span className="player-card-meta">{tierlist.game}</span>}
                      </span>
                    </ProfileItem>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {news.length > 0 && (
            <section aria-labelledby="player-news">
              <h2 id="player-news">Новости</h2>
              <ul className="player-related">
                {news.map(post => (
                  <li key={post.id}>
                    <ProfileItem href={'/news/' + encodeURIComponent(post.id)}>
                      <span>
                        <strong>{post.title}</strong>
                        <time className="player-card-meta" dateTime={post.publishedAt}>
                          {newsDate.format(new Date(post.publishedAt))}
                        </time>
                      </span>
                    </ProfileItem>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <p className="player-profile-empty">Пока нет персонажей и публикаций.</p>
      )}
    </motion.div>
  );
}

function PlayersDirectorySkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">Загружаем игроков…</span>
      <ul className="players-list" aria-hidden="true">
        {Array.from({ length: 9 }, (_, index) => (
          <li key={index}>
            <div className="player-catalog-card card-surface player-catalog-skeleton" ref={measureCard}>
              <span className="player-catalog-identity">
                <span className="player-portrait"><Skeleton fill shape="circle" /></span>
                <span className="player-catalog-copy">
                  <Skeleton width="72%" height="1.1rem" />
                  <Skeleton width="48%" height="0.75rem" />
                </span>
              </span>
              <span className="player-catalog-context">
                <Skeleton width="26px" height="26px" shape="circle" />
                <Skeleton width="41%" height="0.85rem" />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PlayerProfileSkeleton() {
  return (
    <div className="player-profile-skeleton" aria-busy="true">
      <span className="sr-only" role="status">Загружаем профиль…</span>
      <div className="player-identity" aria-hidden="true">
        <span className="player-portrait"><Skeleton fill shape="circle" /></span>
        <div className="player-identity-copy">
          <Skeleton width="min(16rem, 62vw)" height="clamp(2.5rem, 5vw, 4rem)" />
          <Skeleton width="7.5rem" height="1.8rem" shape="pill" />
        </div>
      </div>
      <div className="player-about player-about--skeleton" aria-hidden="true">
        <Skeleton width="min(20rem, 78%)" height="1rem" />
        <Skeleton width="min(32rem, 92%)" height="1rem" />
      </div>
      <div className="player-content" aria-hidden="true">
        <section>
          <Skeleton width="9.5rem" height="1.7rem" className="player-skeleton-heading" />
          <div className="player-characters">
            <Skeleton height="6.5rem" />
            <Skeleton height="5.5rem" />
          </div>
        </section>
      </div>
    </div>
  );
}

function PlayerPage({ slug }: { slug: string }) {
  const { state } = useLocation();
  const [profile, setProfile] = useState<PlayerProfile | null>();
  const [failed, setFailed] = useState(false);
  const catalogSearch = typeof state?.catalogSearch === 'string' && state.catalogSearch.startsWith('?')
    ? state.catalogSearch : '';

  useEffect(() => {
    let active = true;
    repository.getPlayer(slug).then(player => {
      if (active) setProfile(player);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    document.title = (profile?.name ?? (profile === null ? 'Игрок не найден' : 'Игрок')) + ' — Paimon';
  }, [profile]);

  return (
    <main id="main" className="players-page player-profile">
      <Link className="player-back" to={'/users' + catalogSearch}>
        <HugeiconsIcon icon={ArrowLeft02Icon} size={19} aria-hidden="true" />Игроки
      </Link>
      {failed ? (
        <p className="players-message" role="alert">Не удалось загрузить профиль.</p>
      ) : profile === undefined ? (
        <PlayerProfileSkeleton />
      ) : profile === null ? (
        <h1>Игрок не найден</h1>
      ) : (
        <ProfileContent profile={profile} />
      )}
    </main>
  );
}

export function PlayerRoute() {
  const { slug = '' } = useParams();
  return <PlayerPage key={slug} slug={slug} />;
}
