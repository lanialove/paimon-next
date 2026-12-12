import { usePublicCharacters } from './usePublicCharacters';
import { PageState } from '../components/PageState';
import { memo, useDeferredValue, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft02Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Compass01Icon,
  Crown02Icon,
  FilterResetIcon,
  GameController01Icon,
  Search01Icon,
  StarAward01Icon,
  SortByDown01Icon,
  UserStar01Icon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import type { PlayerProfile, PlayerSummary } from '../data/types';
import { CatalogPicker, type CatalogPickerOption as CatalogOption } from '../components/CatalogPicker';
import { MediaPreview } from '../components/MediaPreview';
import { measureCard } from '../components/measureCard';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import {
  CARD_SPRING,
  CONTROL_SPRING,
  MEDIA_SPRING,
  backButtonTransition,
  backButtonVariants,
  cardHoverVariants,
  cardReveal,
  clearButtonMotion,
  detailHeroReveal,
  detailPortraitReveal,
  detailSectionReveal,
  dividerReveal,
  emptyStateReveal,
  filterGridReveal,
  mediaZoomVariants,
  sectionHeadingReveal,
  toolbarReveal,
  useHoverNudge,
} from '../components/siteMotion';
import {
  collectCharacters,
  collectGames,
  collectRoles,
  filterAndSortPlayers,
  filterPlayersByGames,
  getTitleTier,
  groupPlayers,
  normalizePlayerSort,
  type PlayerSort,
} from './playersCatalog';
import './players.css';

const MotionLink = motion.create(Link);
const playerCardVariants = cardHoverVariants(-3);
const profileCardVariants = cardHoverVariants(-2);
const workCardVariants = cardHoverVariants(-3);
const avatarZoomVariants = mediaZoomVariants(1.05);
const workMediaVariants = mediaZoomVariants(1.04);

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

function titleTierIcon(role?: string) {
  const tier = getTitleTier(role);
  if (tier === 'archon') return Crown02Icon;
  if (tier === 'elder') return StarAward01Icon;
  return Compass01Icon;
}

function PlayerTitle({ role }: { role: string }) {
  const tier = getTitleTier(role);

  return (
    <span className={'player-title player-title-' + tier}>
      <HugeiconsIcon icon={titleTierIcon(role)} size={15} className="player-title-icon" aria-hidden="true" />
      <span>{role}</span>
    </span>
  );
}

const PlayerCatalogCard = memo(function PlayerCatalogCard({
  player,
  query,
  characterFilter,
  selectedGames,
  catalogSearch,
  eager,
  priority,
  reduced,
}: {
  player: PlayerSummary;
  query: string;
  characterFilter: string;
  selectedGames: readonly string[];
  catalogSearch: string;
  eager: boolean;
  priority: boolean;
  reduced: boolean | null;
}) {
  const term = query.trim().replace(/^@/, '').toLocaleLowerCase('ru');
  const selectedCharacter = characterFilter && characterFilter !== 'with' && characterFilter !== 'without'
    ? player.characters.find(entry => entry.name === characterFilter)
    : undefined;
  const matchedCharacter = term
    ? player.characters.find(entry => entry.name.toLocaleLowerCase('ru').includes(term))
    : undefined;
  const character = selectedCharacter
    ?? matchedCharacter
    ?? player.characters.find(entry => entry.primary)
    ?? player.characters[0];
  const characterMatched = Boolean(selectedCharacter || matchedCharacter);
  const extraCharacters = player.characters.length - 1;
  const games = player.games ?? [];
  const visibleGames = games.slice(0, 4);
  const extraGames = games.length - visibleGames.length;
  const titleTier = player.role ? getTitleTier(player.role) : undefined;
  const hasFooter = Boolean(character || visibleGames.length > 0);

  return (
    <MotionLink
      id={'players-profile-' + player.slug}
      to={'/users/' + encodeURIComponent(player.slug)}
      state={{ catalogSearch }}
      className="player-catalog-card card-surface"
      ref={measureCard}
      initial="rest"
      whileHover={reduced ? undefined : 'hover'}
      whileTap={reduced ? undefined : 'tap'}
      variants={playerCardVariants}
      transition={CARD_SPRING}
      onClick={event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        rememberCatalogPlace(catalogSearch, player.slug);
      }}
    >
      <span className="player-catalog-identity">
        <motion.span className="player-catalog-portrait-wrap" variants={avatarZoomVariants} transition={MEDIA_SPRING}>
          <PlayerPortrait name={player.name} src={player.avatar} eager={eager} priority={priority} />
        </motion.span>
        <span className="player-catalog-copy">
          <strong>{player.name}</strong>
          {player.role && (
            <span className="player-catalog-role" data-tier={titleTier}>
              <HugeiconsIcon icon={titleTierIcon(player.role)} size={13} className="player-catalog-role-icon" aria-hidden="true" />
              <span>{player.role}</span>
            </span>
          )}
        </span>
      </span>
      {hasFooter && (
        <span className="player-catalog-foot">
          {character && (
            <span className="player-catalog-char" data-matched={characterMatched || undefined}>
              <PlayerPortrait name={character.name} src={character.portrait} className="player-catalog-mini" eager={eager} />
              <span className="sr-only">Персонаж </span>
              <span className="player-catalog-char-name">{character.name}</span>
              {extraCharacters > 0 && (
                <span className="player-catalog-more" aria-label={'Ещё персонажей: ' + extraCharacters}>
                  +{extraCharacters}
                </span>
              )}
            </span>
          )}
          {visibleGames.length > 0 && (
            <span className="player-catalog-games" aria-label={'Игры: ' + games.join(', ')}>
              {visibleGames.map(game => {
                const matched = selectedGames.includes(game)
                  || Boolean(term && game.toLocaleLowerCase('ru').includes(term));
                return (
                  <span
                    key={game}
                    className="player-catalog-game"
                    title={game}
                    data-matched={matched || undefined}
                  >
                    <GameAvatar name={game} eager={eager} />
                  </span>
                );
              })}
              {extraGames > 0 && (
                <span className="player-catalog-more" aria-label={'Ещё игр: ' + extraGames}>+{extraGames}</span>
              )}
            </span>
          )}
        </span>
      )}
    </MotionLink>
  );
});

export function PlayersPage() {
  const reduced = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();
  const { search } = useLocation();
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
  const selectedGames = useMemo(
    () => searchParams.getAll('game').filter((value, index, all) => Boolean(value) && all.indexOf(value) === index),
    [searchParams],
  );
  const charFilter = searchParams.get('char') ?? searchParams.get('chars') ?? '';
  const sortFilter = normalizePlayerSort(searchParams.get('sort'));
  const filterTransitionKey = [roleFilter, selectedGames.join(','), charFilter, sortFilter].join('|');
  const hasActiveFilters = Boolean(roleFilter || selectedGames.length > 0 || charFilter);
  const hasQueryOrFilters = Boolean(query.trim()) || hasActiveFilters;
  const hasResettableState = hasQueryOrFilters || sortFilter !== 'name-asc';

  const playersForFilters = useMemo(
    () => filterPlayersByGames(players ?? [], selectedGames),
    [players, selectedGames],
  );
  const roleOptions = useMemo<CatalogOption[]>(() => {
    const roles = collectRoles(playersForFilters);
    return [
      ...ROLE_OPTIONS,
      ...roles.map((role, index) => ({ value: role, label: role, dividerBefore: index === 0 })),
    ];
  }, [playersForFilters]);
  const gameOptions = useMemo<CatalogOption[]>(() => [
    { value: '', label: 'Все игры' },
    ...collectGames(players ?? []).map(game => ({ value: game, label: game, leading: <GameAvatar name={game} eager /> })),
  ], [players]);
  const characterOptions = useMemo<CatalogOption[]>(() => {
    const characters = collectCharacters(playersForFilters);
    return [
      ...CHARACTER_OPTIONS,
      ...characters.map((character, index) => ({
        value: character.name,
        label: character.name,
        leading: <PlayerPortrait className="player-picker-avatar" name={character.name} src={character.portrait} />,
        dividerBefore: index === 0,
      })),
    ];
  }, [playersForFilters]);

  const catalogFilters = useMemo(() => ({
    query: deferredQuery, role: roleFilter, games: selectedGames, character: charFilter, sort: sortFilter,
  }), [deferredQuery, roleFilter, selectedGames, charFilter, sortFilter]);

  const found = useMemo(
    () => (players ? filterAndSortPlayers(players, catalogFilters) : undefined),
    [players, catalogFilters],
  );
  const sections = useMemo(
    () => (found ? groupPlayers(found, catalogFilters) : []),
    [found, catalogFilters],
  );
  const groups = sections.length ? sections : [{ title: '', players: found ?? [] }];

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

  function updateParams(updates: Partial<{ q: string; role: string; game: string[]; char: string; sort: string }>) {
    const next = new URLSearchParams(searchParams);
    if ('char' in updates) next.delete('chars');
    if (updates.game !== undefined) {
      next.delete('game');
      for (const value of updates.game) {
        if (value) next.append('game', value);
      }
    }
    for (const key of ['q', 'role', 'char', 'sort'] as const) {
      if (!(key in updates)) continue;
      const value = updates[key];
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setSearchParams(next, { replace: true });
  }

  function toggleGame(value: string) {
    const next = new URLSearchParams(searchParams);
    const nextGames = selectedGames.includes(value)
      ? selectedGames.filter(item => item !== value)
      : [...selectedGames, value];
    next.delete('game');
    for (const game of nextGames) next.append('game', game);

    if (players) {
      const nextPool = filterPlayersByGames(players, nextGames);
      if (charFilter && charFilter !== 'with' && charFilter !== 'without') {
        const validCharacters = new Set(collectCharacters(nextPool).map(character => character.name));
        if (!validCharacters.has(charFilter)) {
          next.delete('char');
          next.delete('chars');
        }
      }
      if (roleFilter && roleFilter !== 'special' && roleFilter !== 'none') {
        const validRoles = new Set(collectRoles(nextPool));
        if (!validRoles.has(roleFilter)) {
          next.delete('role');
        }
      }
    }

    setSearchParams(next, { replace: true });
  }

  function resetAll() {
    updateParams({ q: '', role: '', game: [], char: '', sort: '' });
    input.current?.focus();
  }

  return (
    <main id="main" className="players-page players-catalog">
      <h1 className="sr-only">Игроки</h1>
      <search className="players-search-area" aria-label="Поиск и фильтры каталога игроков">
        <motion.form className="players-search-form" onSubmit={event => event.preventDefault()} {...toolbarReveal(reduced, 0)}>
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
            <AnimatePresence initial={false}>
              {query && (
                <motion.button
                  type="button"
                  className="players-search-clear"
                  aria-label="Очистить поиск игроков"
                  onClick={() => {
                    updateParams({ q: '' });
                    input.current?.focus();
                  }}
                  {...clearButtonMotion(reduced)}
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </motion.form>
        <motion.div className="players-filters" aria-label="Фильтры и сортировка" role="group" {...toolbarReveal(reduced, 0.06)}>
          <div className="players-filter-controls">
            <CatalogPicker
              label="Титул"
              value={roleFilter}
              options={roleOptions}
              icon={Crown02Icon}
              disabled={!players}
              searchable={roleOptions.length > 8}
              searchPlaceholder="Найти титул"
              emptyText="Титулы не найдены"
              onChange={role => updateParams({ role })}
              onClear={() => updateParams({ role: '' })}
            />
            <CatalogPicker
              label="Персонаж"
              value={charFilter}
              options={characterOptions}
              icon={UserStar01Icon}
              disabled={!players}
              searchable
              searchPlaceholder="Найти персонажа"
              emptyText="Персонажи не найдены"
              onChange={char => updateParams({ char })}
              onClear={() => updateParams({ char: '' })}
            />
            <CatalogPicker
              label="Игра"
              values={selectedGames}
              options={gameOptions}
              icon={GameController01Icon}
              disabled={!players}
              onChange={() => updateParams({ game: [] })}
              onToggle={toggleGame}
              onClear={() => updateParams({ game: [] })}
            />
            <AnimatePresence initial={false}>
              {hasResettableState && (
                <motion.button
                  type="button"
                  className="players-reset"
                  onClick={resetAll}
                  initial={reduced ? false : { opacity: 0, scale: 0.88, x: -6 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={reduced ? undefined : { opacity: 0, scale: 0.88, x: -6 }}
                  transition={CONTROL_SPRING}
                >
                  <HugeiconsIcon icon={FilterResetIcon} size={17} aria-hidden="true" />
                  <span>Сбросить</span>
                </motion.button>
              )}
            </AnimatePresence>
          </div>
          <div className="players-sort-control">
            <CatalogPicker
              label="Сортировка"
              value={sortFilter}
              options={SORT_OPTIONS}
              icon={SortByDown01Icon}
              sort
              disabled={!players}
              onChange={sort => updateParams({ sort: sort === 'name-asc' ? '' : sort })}
            />
          </div>
        </motion.div>
      </search>

      <motion.hr className="players-divider" aria-hidden="true" {...dividerReveal(reduced)} />

      {failed ? (
        <PageState kind="error" heading="h2" onRetry={() => { setFailed(false); setAttempt(value => value + 1); }} />
      ) : !found ? (
        <PlayersDirectorySkeleton />
      ) : (
        <>
          <p className="sr-only" role="status">{statusAnnouncement}</p>
          {found.length ? (
            <motion.div key={filterTransitionKey} {...filterGridReveal(reduced)}>
              {groups.map((group, groupIndex) => (
                <section className="players-group" key={group.title || 'results'} aria-label={group.title || 'Каталог игроков'}>
                  {group.title && <motion.h2 {...sectionHeadingReveal(reduced)}>{group.title}</motion.h2>}
                  <ul className="players-list">
                    {group.players.map((player, index) => (
                      <motion.li
                        key={player.slug}
                        {...cardReveal(reduced, index, 3)}
                      >
                        <PlayerCatalogCard
                          player={player}
                          query={deferredQuery}
                          characterFilter={charFilter}
                          selectedGames={selectedGames}
                          catalogSearch={search}
                          eager={groupIndex === 0 && index < 6}
                          priority={groupIndex === 0 && index === 0}
                          reduced={reduced}
                        />
                      </motion.li>
                    ))}
                  </ul>
                </section>
              ))}
            </motion.div>
          ) : (
            <motion.div className="players-message players-empty" {...emptyStateReveal(reduced)}>
              <h2>{hasQueryOrFilters ? 'Никого не нашли' : 'В каталоге пока нет игроков'}</h2>
              {hasQueryOrFilters && (
                <>
                  <p>Попробуйте другое имя или снимите фильтры.</p>
                  <button type="button" className="players-empty-reset" onClick={resetAll}>Показать всех</button>
                </>
              )}
            </motion.div>
          )}
        </>
      )}
    </main>
  );
}

function ProfileItem({ href, className, reduced, children }: {
  href?: string;
  className?: string;
  reduced?: boolean | null;
  children: ReactNode;
}) {
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced ?? null, 3);
  if (!href) return <div className={className}>{children}</div>;
  return (
    <MotionLink
      to={href}
      className={className}
      initial="rest"
      whileHover={reduced ? undefined : 'hover'}
      whileTap={reduced || !className ? undefined : 'tap'}
      variants={className ? profileCardVariants : undefined}
      transition={CARD_SPRING}
      {...hoverProps}
    >
      {children}
      <motion.span className="player-icon-nudge" animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
        <HugeiconsIcon icon={ArrowRight01Icon} size={18} aria-hidden="true" />
      </motion.span>
    </MotionLink>
  );
}

function PlayerCharacterItem({
  canonical,
  character,
  index,
  reduced,
}: {
  canonical: boolean;
  character: PlayerProfile['characters'][number];
  index: number;
  reduced: boolean | null;
}) {
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced, 3);
  return (
    <motion.li {...cardReveal(reduced, index, 2)}>
      <ProfileItem href={character.href} reduced={reduced} className={'player-character' + (character.primary ? ' player-character-primary' : '')}>
        <PlayerPortrait name={character.name} src={character.portrait} />
        <span className="player-character-info">
          {character.primary && <span className="player-character-label">Основной</span>}
          <strong>{character.name}</strong>
          {character.description && <span className="player-card-meta">{character.description}</span>}
        </span>
      </ProfileItem>
      {canonical && character.catalogId && (
        <MotionLink
          className="player-canonical-link"
          to={'/characters/' + encodeURIComponent(character.catalogId)}
          {...hoverProps}
        >
          Каноническая страница
          <motion.span className="player-icon-nudge" animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
            <HugeiconsIcon icon={ArrowRight01Icon} size={15} aria-hidden="true" />
          </motion.span>
        </MotionLink>
      )}
    </motion.li>
  );
}

function PlayerWorkCard({
  item,
  index,
  reduced,
}: {
  item: PlayerProfile['media'][number];
  index: number;
  reduced: boolean | null;
}) {
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced, 3);
  return (
    <motion.li {...cardReveal(reduced, index, 2)}>
      <MotionLink
        to={'/media/' + item.id}
        className="player-work"
        initial="rest"
        whileHover={reduced ? undefined : 'hover'}
        whileTap={reduced ? undefined : 'tap'}
        variants={workCardVariants}
        transition={CARD_SPRING}
        {...hoverProps}
      >
        <span className="player-work-media">
          <motion.span
            className="player-work-media-inner"
            variants={workMediaVariants}
            transition={MEDIA_SPRING}
          >
            <MediaPreview item={item} decorative eager={index < 4} />
          </motion.span>
        </span>
        <span>
          {item.alt}
          <motion.span className="player-icon-nudge" animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
            <HugeiconsIcon icon={ArrowRight01Icon} size={18} aria-hidden="true" />
          </motion.span>
        </span>
      </MotionLink>
    </motion.li>
  );
}

function ProfileContent({ profile }: { profile: PlayerProfile }) {
  const reduced = useReducedMotion();
  const { name, avatar, role, bio, birthday, games, characters, tierlists, media, news } = profile;
  const publicIds = usePublicCharacters(characters.some(character => Boolean(character.catalogId && character.gameCode)));
  const orderedCharacters = [...characters].sort((a, b) => Number(!!b.primary) - Number(!!a.primary));
  const hasContent = characters.length > 0 || media.length > 0 || tierlists.length > 0 || news.length > 0;

  return (
    <div>
      <header className="player-identity">
        <motion.div {...detailPortraitReveal(reduced)}>
          <PlayerPortrait name={name} src={avatar} priority />
        </motion.div>
        <motion.div className="player-identity-copy" {...detailHeroReveal(reduced, 0.06)}>
          <h1>{name}</h1>
          {role && <PlayerTitle role={role} />}
        </motion.div>
      </header>

      {(bio || birthday || games?.length) ? (
        <motion.div className="player-about" {...detailHeroReveal(reduced, 0.12)}>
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
        </motion.div>
      ) : null}

      {hasContent ? (
        <div className="player-content">
          {orderedCharacters.length > 0 && (
            <motion.section aria-labelledby="player-characters" {...detailSectionReveal(reduced)}>
              <h2 id="player-characters">Персонажи</h2>
              <ul className="player-characters">
                {orderedCharacters.map((character, index) => (
                  <PlayerCharacterItem
                    canonical={Boolean(character.gameCode && character.catalogId && publicIds?.has(character.catalogId))}
                    key={character.href ?? character.name}
                    character={character}
                    index={index}
                    reduced={reduced}
                  />
                ))}
              </ul>
            </motion.section>
          )}
          {media.length > 0 && (
            <motion.section aria-labelledby="player-media" {...detailSectionReveal(reduced, 0.04)}>
              <h2 id="player-media">Работы в галерее</h2>
              <ul className="player-works">
                {media.map((item, index) => (
                  <PlayerWorkCard key={item.id} item={item} index={index} reduced={reduced} />
                ))}
              </ul>
            </motion.section>
          )}
          {tierlists.length > 0 && (
            <motion.section aria-labelledby="player-tierlists" {...detailSectionReveal(reduced, 0.04)}>
              <h2 id="player-tierlists">Тирлисты</h2>
              <ul className="player-related">
                {tierlists.map(tierlist => (
                  <li key={tierlist.href ?? tierlist.title}>
                    <ProfileItem href={tierlist.href} reduced={reduced}>
                      <span>
                        <strong>{tierlist.title}</strong>
                        {tierlist.game && <span className="player-card-meta">{tierlist.game}</span>}
                      </span>
                    </ProfileItem>
                  </li>
                ))}
              </ul>
            </motion.section>
          )}
          {news.length > 0 && (
            <motion.section aria-labelledby="player-news" {...detailSectionReveal(reduced, 0.04)}>
              <h2 id="player-news">Новости</h2>
              <ul className="player-related">
                {news.map(post => (
                  <li key={post.id}>
                    <ProfileItem href={'/news/' + encodeURIComponent(post.id)} reduced={reduced}>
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
            </motion.section>
          )}
        </div>
      ) : (
        <motion.p className="player-profile-empty" {...emptyStateReveal(reduced)}>Пока нет персонажей и публикаций.</motion.p>
      )}
    </div>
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
                  <Skeleton width="72%" height="1.15rem" />
                  <Skeleton width="52%" height="1.35rem" shape="pill" />
                </span>
              </span>
              <span className="player-catalog-foot">
                <span className="player-catalog-char">
                  <Skeleton width="24px" height="24px" shape="circle" />
                  <Skeleton width="5.2rem" height="0.85rem" />
                </span>
                <span className="player-catalog-games">
                  <Skeleton width="22px" height="22px" shape="circle" />
                  <Skeleton width="22px" height="22px" shape="circle" />
                </span>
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
  const reduced = useReducedMotion();
  const { hoverProps: backHoverProps, nudgeAnimate: backNudgeAnimate } = useHoverNudge(reduced, -3);
  const { state } = useLocation();
  const [profile, setProfile] = useState<PlayerProfile | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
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
  }, [slug, attempt]);

  useEffect(() => {
    document.title = (profile?.name ?? (profile === null ? 'Игрок не найден' : 'Игрок')) + ' — Paimon';
  }, [profile]);

  return (
    <main id="main" className="players-page player-profile">
      <MotionLink
        className="player-back"
        to={'/users' + catalogSearch}
        initial={reduced ? 'rest' : 'hidden'}
        animate="rest"
        whileTap={reduced ? undefined : 'tap'}
        variants={backButtonVariants}
        transition={backButtonTransition(reduced)}
        {...backHoverProps}
      >
        <motion.span className="player-icon-nudge" animate={backNudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
          <HugeiconsIcon icon={ArrowLeft02Icon} size={19} aria-hidden="true" />
        </motion.span>
        Игроки
      </MotionLink>
      {failed ? (
        <PageState kind="error" onRetry={() => { setFailed(false); setAttempt(value => value + 1); }} />
      ) : profile === undefined ? (
        <PlayerProfileSkeleton />
      ) : profile === null ? (
        <PageState kind="missing" destination={{ to: "/users" + catalogSearch, label: "К игрокам" }} />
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
