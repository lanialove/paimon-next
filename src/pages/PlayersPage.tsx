import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  AArrowDownIcon,
  AArrowUpIcon,
  ArrowLeft01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Compass01Icon,
  Crown02Icon,
  FilterIcon,
  FilterResetIcon,
  GameController01Icon,
  Search01Icon,
  StarAward01Icon,
  Tick02Icon,
  UserGroupIcon,
  UserIcon,
  UserRemove01Icon,
  UserStar01Icon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import type { PlayerProfile, PlayerSummary } from '../data/types';
import { MediaPreview } from '../components/MediaPreview';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import {
  collectCharacters,
  collectGames,
  collectSpecialRoles,
  filterAndSortPlayers,
  getTitleTier,
  groupPlayers,
  normalizePlayerSort,
  playerCatalogLine,
  type PlayerSort,
} from './playersCatalog';
import './players.css';

type FilterMenuView = 'root' | 'role' | 'game' | 'character';

const newsDate = new Intl.DateTimeFormat('ru', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});

const GAME_AVATARS: Record<string, string> = {
  'Genshin Impact': '/assets/games/genshin.webp',
  'Honkai: Star Rail': '/assets/games/hsr.webp',
  'Wuthering Waves': '/assets/games/wuwa.webp',
};

function GameAvatar({ name }: { name: string }) {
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
      <SmoothImage src={src} alt="" loading="lazy" skeletonShape="circle" skeletonSurface="subtle" onError={() => setFailedSrc(src)} />
    </span>
  );
}

const ROLE_OPTIONS: { value: string; label: string; icon: IconSvgElement }[] = [
  { value: '', label: 'Все', icon: UserGroupIcon },
  { value: 'special', label: 'Особые титулы', icon: Crown02Icon },
  { value: 'Путник', label: 'Путник', icon: Compass01Icon },
  { value: 'none', label: 'Без титула', icon: UserIcon },
];

const CHAR_PRESENCE_OPTIONS: { value: string; label: string; icon: IconSvgElement }[] = [
  { value: '', label: 'Все', icon: UserGroupIcon },
  { value: 'with', label: 'С персонажами', icon: UserStar01Icon },
  { value: 'without', label: 'Без персонажей', icon: UserRemove01Icon },
];

const SORT_OPTIONS: { value: PlayerSort; label: string; short: string; icon: IconSvgElement }[] = [
  { value: 'name-asc', label: 'По имени, А–Я', short: 'по имени', icon: AArrowDownIcon },
  { value: 'name-desc', label: 'По имени, Я–А', short: 'по имени, Я–А', icon: AArrowUpIcon },
  { value: 'role', label: 'Сначала особые титулы', short: 'по титулу', icon: Crown02Icon },
  { value: 'characters', label: 'Сначала с персонажами', short: 'по числу персонажей', icon: UserStar01Icon },
];

const CATALOG_SCROLL_KEY = 'paimon:users-catalog-scroll';

function peopleCount(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const noun = mod10 === 1 && mod100 !== 11
    ? 'человек'
    : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
      ? 'человека'
      : 'человек';
  return `${count} ${noun}`;
}

function rememberCatalogPlace(search: string) {
  sessionStorage.setItem(CATALOG_SCROLL_KEY, JSON.stringify({ search, y: window.scrollY }));
}

function RowCharacters({ characters }: { characters: PlayerSummary['characters'] }) {
  const ordered = [...characters].sort((left, right) => Number(!!right.primary) - Number(!!left.primary));
  if (!ordered.length) return null;
  const desktopExtra = Math.max(0, ordered.length - 2);
  const phoneExtra = Math.max(0, ordered.length - 1);
  return (
    <span className="player-row-characters">
      <span className="sr-only">Персонажи: {ordered.map(character => character.name).join(', ')}</span>
      {ordered.map(character => (
        <PlayerPortrait
          key={character.href ?? character.name}
          name={character.name}
          src={character.portrait}
          primary={character.primary}
          className="player-mini"
        />
      ))}
      {desktopExtra > 0 && <span className="player-more player-more-desktop">+{desktopExtra}</span>}
      {phoneExtra > 0 && <span className="player-more player-more-phone">+{phoneExtra}</span>}
    </span>
  );
}

function PlayerPortrait({ name, src, character = false, primary = false, priority = false, className = '' }: {
  name: string; src?: string; character?: boolean; primary?: boolean; priority?: boolean; className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();

  return (
    <span
      className={
        'player-portrait'
        + (character ? ' player-portrait-character' : '')
        + (primary ? ' player-portrait-primary' : '')
        + (className ? ' ' + className : '')
      }
      aria-hidden="true"
    >
      {src && src !== failedSrc
        ? <SmoothImage
            src={src}
            alt=""
            width="288"
            height="288"
            loading={priority ? 'eager' : 'lazy'}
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

export function PlayersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { search } = useLocation();
  const reduced = useReducedMotion();
  const [players, setPlayers] = useState<PlayerSummary[]>();
  const [failed, setFailed] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [menuView, setMenuView] = useState<FilterMenuView>('root');
  const [charSearch, setCharSearch] = useState('');
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const input = useRef<HTMLInputElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const sortWrap = useRef<HTMLDivElement>(null);
  const restoredScroll = useRef(false);
  const filterButton = useRef<HTMLButtonElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const charSearchInput = useRef<HTMLInputElement>(null);

  const searchId = useId();
  const filtersPanelId = useId();
  const sortGroupId = useId();
  const charSearchId = useId();

  const query = searchParams.get('q') ?? '';
  const roleFilter = searchParams.get('role') ?? '';
  const gameFilter = searchParams.get('game') ?? '';
  const charFilter = searchParams.get('char') ?? searchParams.get('chars') ?? '';
  const sortFilter = normalizePlayerSort(searchParams.get('sort'));

  const specialRoles = useMemo(() => (players ? collectSpecialRoles(players) : []), [players]);
  const games = useMemo(() => (players ? collectGames(players) : []), [players]);
  const characters = useMemo(() => (players ? collectCharacters(players) : []), [players]);

  const matchingCharacters = useMemo(() => {
    const term = charSearch.trim().toLocaleLowerCase('ru');
    if (!term) return characters;
    return characters.filter(character => character.name.toLocaleLowerCase('ru').includes(term));
  }, [characters, charSearch]);

  const catalogFilters = useMemo(() => ({
    query,
    role: roleFilter,
    game: gameFilter,
    character: charFilter,
    sort: sortFilter,
  }), [query, roleFilter, gameFilter, charFilter, sortFilter]);

  const found = useMemo(
    () => (players ? filterAndSortPlayers(players, catalogFilters) : undefined),
    [players, catalogFilters],
  );
  const groups = useMemo(
    () => (found ? groupPlayers(found, catalogFilters) : undefined),
    [found, catalogFilters],
  );

  const hasActiveFilters = Boolean(roleFilter || gameFilter || charFilter);
  const hasQueryOrFilters = Boolean(query.trim()) || hasActiveFilters;
  const sortOption = SORT_OPTIONS.find(option => option.value === sortFilter) ?? SORT_OPTIONS[0];
  const sortCount = found && hasQueryOrFilters ? peopleCount(found.length) : '';
  const sortLabel = sortCount ? sortOption.short : sortOption.label;
  const showLetterIndex = Boolean(groups && !query.trim() && (sortFilter === 'name-asc' || sortFilter === 'name-desc'));
  const letters = showLetterIndex ? groups!.flatMap(group => group.title ? [group.title] : []) : [];

  const roleSummary =
    roleFilter === 'special' ? 'Особые'
      : roleFilter === 'none' ? 'Без титула'
      : roleFilter || 'Все';

  const charSummary =
    charFilter === 'with' ? 'Есть'
      : charFilter === 'without' ? 'Нет'
      : charFilter || 'Все';

  useEffect(() => {
    document.title = 'Игроки — Paimon';
    let active = true;
    repository.listPlayers().then(items => {
      if (active) setPlayers(items);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!filtersOpen && !sortOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!controls.current?.contains(target)) setFiltersOpen(false);
      if (!sortWrap.current?.contains(target)) setSortOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        if (sortOpen) {
          setSortOpen(false);
          return;
        }
        if (menuView !== 'root') {
          setMenuView('root');
          setCharSearch('');
        } else {
          setFiltersOpen(false);
          filterButton.current?.focus();
        }
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [filtersOpen, sortOpen, menuView]);

  useEffect(() => {
    if (!filtersOpen) return;
    if (menuView === 'character') {
      requestAnimationFrame(() => charSearchInput.current?.focus());
    } else if (menuView !== 'root') {
      requestAnimationFrame(() => backButton.current?.focus());
    }
  }, [filtersOpen, menuView]);

  useEffect(() => {
    if (!found || restoredScroll.current) return;
    restoredScroll.current = true;
    const raw = sessionStorage.getItem(CATALOG_SCROLL_KEY);
    sessionStorage.removeItem(CATALOG_SCROLL_KEY);
    if (!raw) return;
    let saved: { search?: string; y?: number };
    try {
      saved = JSON.parse(raw) as { search?: string; y?: number };
    } catch {
      return;
    }
    if (saved.search !== window.location.search || typeof saved.y !== 'number') return;
    const top = saved.y;
    let frame = 0;
    let id = 0;
    const tick = () => {
      window.scrollTo({ top, behavior: 'instant' });
      frame += 1;
      if (frame < 3) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [found]);

  useEffect(() => {
    if (!found || !players) return;
    const message = found.length
      ? `Найдено: ${found.length}`
      : 'Игроки по заданным условиям не найдены';
    const timer = window.setTimeout(() => setStatusAnnouncement(message), 320);
    return () => window.clearTimeout(timer);
  }, [found, players]);

  function updateParams(updates: Partial<Record<'q' | 'role' | 'game' | 'char' | 'sort', string>>) {
    const next = new URLSearchParams(searchParams);
    if ('char' in updates) next.delete('chars');
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setSearchParams(next, { replace: true });
  }

  function resetFilters() {
    updateParams({ role: '', game: '', char: '', sort: '' });
  }

  function resetAll() {
    setSearchParams({}, { replace: true });
  }

  function toggleMenu() {
    setSortOpen(false);
    setFiltersOpen(open => {
      if (!open) {
        setMenuView('root');
        setCharSearch('');
      }
      return !open;
    });
  }

  return (
    <main id="main" className="players-page">
      <h1 className="sr-only">Игроки</h1>

      <search className="players-search-area" aria-label="Поиск и фильтры каталога игроков">
        <form className="players-search-form" onSubmit={event => event.preventDefault()}>
          <div className="players-controls" ref={controls}>
            <div className="players-search-field">
              <HugeiconsIcon icon={Search01Icon} size={22} className="players-search-icon" aria-hidden="true" />
              <label htmlFor={searchId} className="sr-only">Поиск игроков</label>
              <input
                id={searchId}
                ref={input}
                type="search"
                name="q"
                placeholder="Имя, персонаж или игра"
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

            <button
              ref={filterButton}
              type="button"
              className={
                'players-filter-toggle'
                + (filtersOpen ? ' is-open' : '')
                + (hasActiveFilters ? ' has-filter' : '')
              }
              aria-label={hasActiveFilters ? 'Фильтры (активны)' : 'Фильтры'}
              title="Фильтры"
              aria-expanded={filtersOpen}
              aria-controls={filtersPanelId}
              onClick={toggleMenu}
            >
              <HugeiconsIcon icon={FilterIcon} size={21} aria-hidden="true" />
            </button>

            <AnimatePresence>
              {filtersOpen && (
                <motion.div
                  id={filtersPanelId}
                  className="players-filter-popover"
                  initial={reduced ? false : { opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                  transition={reduced ? { duration: 0 } : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
                  {menuView === 'root' && (
                    <>
                      <div className="players-filter-section">
                        <span className="players-menu-heading">Фильтры</span>
                        <div className="players-menu-list">
                          <button type="button" className="players-menu-row" onClick={() => setMenuView('role')}>
                            <HugeiconsIcon icon={Crown02Icon} size={15} className="players-menu-icon" aria-hidden="true" />
                            <span className="players-menu-label">Титул</span>
                            <span className={'players-menu-value' + (roleFilter ? ' is-set' : '')}>{roleSummary}</span>
                            <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="players-menu-chevron" aria-hidden="true" />
                          </button>

                          <button type="button" className="players-menu-row" onClick={() => setMenuView('game')}>
                            {gameFilter
                              ? <GameAvatar name={gameFilter} />
                              : <HugeiconsIcon icon={GameController01Icon} size={15} className="players-menu-icon" aria-hidden="true" />}
                            <span className="players-menu-label">Игра</span>
                            <span className={'players-menu-value' + (gameFilter ? ' is-set' : '')}>{gameFilter || 'Все'}</span>
                            <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="players-menu-chevron" aria-hidden="true" />
                          </button>

                          <button type="button" className="players-menu-row" onClick={() => setMenuView('character')}>
                            <HugeiconsIcon icon={UserStar01Icon} size={15} className="players-menu-icon" aria-hidden="true" />
                            <span className="players-menu-label">Персонаж</span>
                            <span className={'players-menu-value' + (charFilter ? ' is-set' : '')}>{charSummary}</span>
                            <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="players-menu-chevron" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {hasActiveFilters && (
                        <div className="players-popover-reset-wrap">
                          <button type="button" className="players-popover-reset" onClick={resetFilters}>
                            <HugeiconsIcon icon={FilterResetIcon} size={15} className="players-menu-icon" aria-hidden="true" />
                            <span>Сбросить фильтры</span>
                          </button>
                        </div>
                      )}
                    </>
                  )}

                  {menuView === 'role' && (
                    <>
                      <button
                        ref={backButton}
                        type="button"
                        className="players-menu-back"
                        onClick={() => setMenuView('root')}
                      >
                        <HugeiconsIcon icon={ArrowLeft01Icon} size={15} className="players-menu-icon" aria-hidden="true" />
                        <span>Титул</span>
                      </button>

                      <div className="players-filter-section">
                        <div className="players-menu-list">
                          {ROLE_OPTIONS.map(option => {
                            const active = roleFilter === option.value;
                            return (
                              <button
                                key={option.value || 'all'}
                                type="button"
                                className={'players-menu-row' + (active ? ' is-selected' : '')}
                                aria-pressed={active}
                                onClick={() => updateParams({ role: option.value })}
                              >
                                <HugeiconsIcon icon={option.icon} size={15} className="players-menu-icon" aria-hidden="true" />
                                <span className="players-menu-label">{option.label}</span>
                                {active && <HugeiconsIcon icon={Tick02Icon} size={15} className="players-menu-tick" aria-hidden="true" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {specialRoles.length > 0 && (
                        <div className="players-filter-section">
                          <span className="players-menu-heading">Особые титулы</span>
                          <div className="players-menu-list">
                            {specialRoles.map(role => {
                              const active = roleFilter === role;
                              return (
                                <button
                                  key={role}
                                  type="button"
                                  className={'players-menu-row' + (active ? ' is-selected' : '')}
                                  aria-pressed={active}
                                  onClick={() => updateParams({ role })}
                                >
                                  <HugeiconsIcon icon={Crown02Icon} size={15} className="players-menu-icon" aria-hidden="true" />
                                  <span className="players-menu-label">{role}</span>
                                  {active && <HugeiconsIcon icon={Tick02Icon} size={15} className="players-menu-tick" aria-hidden="true" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {menuView === 'game' && (
                    <>
                      <button
                        ref={backButton}
                        type="button"
                        className="players-menu-back"
                        onClick={() => setMenuView('root')}
                      >
                        <HugeiconsIcon icon={ArrowLeft01Icon} size={15} className="players-menu-icon" aria-hidden="true" />
                        <span>Игра</span>
                      </button>

                      <div className="players-filter-section">
                        <div className="players-menu-list">
                          <button
                            type="button"
                            className={'players-menu-row' + (!gameFilter ? ' is-selected' : '')}
                            aria-pressed={!gameFilter}
                            onClick={() => updateParams({ game: '' })}
                          >
                            <HugeiconsIcon icon={GameController01Icon} size={15} className="players-menu-icon" aria-hidden="true" />
                            <span className="players-menu-label">Все игры</span>
                            {!gameFilter && <HugeiconsIcon icon={Tick02Icon} size={15} className="players-menu-tick" aria-hidden="true" />}
                          </button>
                          {games.map(game => {
                            const active = gameFilter === game;
                            return (
                              <button
                                key={game}
                                type="button"
                                className={'players-menu-row' + (active ? ' is-selected' : '')}
                                aria-pressed={active}
                                onClick={() => updateParams({ game })}
                              >
                                <GameAvatar name={game} />
                                <span className="players-menu-label">{game}</span>
                                {active && <HugeiconsIcon icon={Tick02Icon} size={15} className="players-menu-tick" aria-hidden="true" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}

                  {menuView === 'character' && (
                    <>
                      <button
                        ref={backButton}
                        type="button"
                        className="players-menu-back"
                        onClick={() => { setMenuView('root'); setCharSearch(''); }}
                      >
                        <HugeiconsIcon icon={ArrowLeft01Icon} size={15} className="players-menu-icon" aria-hidden="true" />
                        <span>Персонаж</span>
                      </button>

                      <div className="players-submenu-search">
                        <HugeiconsIcon icon={Search01Icon} size={14} className="players-menu-icon" aria-hidden="true" />
                        <label htmlFor={charSearchId} className="sr-only">Найти персонажа</label>
                        <input
                          id={charSearchId}
                          ref={charSearchInput}
                          type="search"
                          placeholder="Найти персонажа…"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          value={charSearch}
                          onChange={event => setCharSearch(event.target.value)}
                        />
                        {charSearch && (
                          <button
                            type="button"
                            className="players-submenu-clear"
                            aria-label="Очистить поиск персонажа"
                            onClick={() => {
                              setCharSearch('');
                              charSearchInput.current?.focus();
                            }}
                          >
                            <HugeiconsIcon icon={Cancel01Icon} size={14} aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {!charSearch.trim() && (
                        <div className="players-filter-section">
                          <div className="players-menu-list">
                            {CHAR_PRESENCE_OPTIONS.map(option => {
                              const active = charFilter === option.value;
                              return (
                                <button
                                  key={option.value || 'all'}
                                  type="button"
                                  className={'players-menu-row' + (active ? ' is-selected' : '')}
                                  aria-pressed={active}
                                  onClick={() => updateParams({ char: option.value })}
                                >
                                  <HugeiconsIcon icon={option.icon} size={15} className="players-menu-icon" aria-hidden="true" />
                                  <span className="players-menu-label">{option.label}</span>
                                  {active && <HugeiconsIcon icon={Tick02Icon} size={15} className="players-menu-tick" aria-hidden="true" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="players-filter-section">
                        {!charSearch.trim() && <span className="players-menu-heading">Конкретный персонаж</span>}
                        <div className="players-menu-list players-menu-scroll">
                          {matchingCharacters.length > 0 ? matchingCharacters.map(character => {
                            const active = charFilter === character.name;
                            return (
                              <button
                                key={character.name}
                                type="button"
                                className={'players-menu-row' + (active ? ' is-selected' : '')}
                                aria-pressed={active}
                                onClick={() => updateParams({ char: character.name })}
                              >
                                <span className="players-menu-avatar" aria-hidden="true">
                                  {character.portrait
                                    ? <SmoothImage src={character.portrait} alt="" width="24" height="24" skeletonShape="circle" skeletonSurface="subtle" />
                                    : <span>{Array.from(character.name)[0]}</span>}
                                </span>
                                <span className="players-menu-label">{character.name}</span>
                                {active && <HugeiconsIcon icon={Tick02Icon} size={15} className="players-menu-tick" aria-hidden="true" />}
                              </button>
                            );
                          }) : (
                            <p className="players-menu-empty">Персонажи не найдены</p>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </form>
        <div className="players-sort-wrap" ref={sortWrap}>
          <button
            type="button"
            className="players-sort"
            aria-expanded={sortOpen}
            aria-controls={sortGroupId}
            onClick={() => {
              setFiltersOpen(false);
              setSortOpen(open => !open);
            }}
          >
            {sortCount ? <span className="players-sort-count">{sortCount}</span> : null}
            <span>{sortLabel}</span>
          </button>
          <AnimatePresence>
            {sortOpen && (
              <motion.div
                id={sortGroupId}
                className="players-sort-menu"
                role="group"
                aria-label="Сортировка"
                initial={reduced ? false : { opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
                transition={reduced ? { duration: 0 } : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              >
                {SORT_OPTIONS.map(option => {
                  const optionId = `${sortGroupId}-${option.value}`;
                  const active = sortFilter === option.value;
                  return (
                    <span key={option.value} className="players-menu-option">
                      <input
                        id={optionId}
                        className="visually-hidden"
                        type="radio"
                        name="sort"
                        value={option.value}
                        checked={active}
                        onChange={() => {
                          updateParams({ sort: option.value === 'name-asc' ? '' : option.value });
                          setSortOpen(false);
                        }}
                      />
                      <label htmlFor={optionId}>
                        <HugeiconsIcon icon={option.icon} size={15} className="players-menu-icon" aria-hidden="true" />
                        <span className="players-menu-label">{option.label}</span>
                        {active && <HugeiconsIcon icon={Tick02Icon} size={15} className="players-menu-tick" aria-hidden="true" />}
                      </label>
                    </span>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </search>

      {failed ? (
        <p className="players-message" role="alert">Не удалось загрузить список игроков.</p>
      ) : !found ? (
        <PlayersDirectorySkeleton />
      ) : (
        <>
          <p role="status" className="sr-only">{statusAnnouncement}</p>
          {found.length ? (
            <div className="players-directory">
              <div className="players-directory-main">
                {groups?.map(group => (
                  <section
                    key={group.title || 'results'}
                    className="players-section"
                    id={group.title ? 'players-letter-' + group.title : undefined}
                    aria-labelledby={group.title ? 'players-letter-label-' + group.title : undefined}
                  >
                    {group.title ? (
                      <h2 className="players-section-title" id={'players-letter-label-' + group.title}>{group.title}</h2>
                    ) : null}
                    <ul className="players-list">
                      {group.players.map(player => {
                        const line = playerCatalogLine(player, query);
                        return (
                          <li key={player.slug}>
                            <Link
                              to={'/users/' + player.slug}
                              state={{ catalogSearch: search }}
                              className="player-row"
                              onClick={event => {
                                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                                rememberCatalogPlace(search);
                              }}
                            >
                              <PlayerPortrait name={player.name} src={player.avatar} />
                              <span className="player-row-identity">
                                <strong className="player-row-name">{player.name}</strong>
                                {line.character || line.role ? (
                                  <span className="player-row-meta">
                                    {line.character ? <span className="player-row-character">{line.character}</span> : null}
                                    {line.role ? (
                                      <span className={'player-row-role' + (line.titled ? ' is-titled' : '')}>{line.role}</span>
                                    ) : null}
                                  </span>
                                ) : null}
                              </span>
                              <RowCharacters characters={player.characters} />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
              {letters.length > 0 && (
                <nav className="players-index" aria-label="Алфавитный указатель">
                  {letters.map(letter => (
                    <button
                      key={letter}
                      type="button"
                      onClick={() => {
                        document.getElementById('players-letter-' + letter)?.scrollIntoView({
                          behavior: reduced ? 'auto' : 'smooth',
                          block: 'start',
                        });
                      }}
                    >
                      {letter}
                    </button>
                  ))}
                </nav>
              )}
            </div>
          ) : (
            <div className="players-message players-empty">
              <h2>{hasQueryOrFilters ? 'Никого не нашли' : 'В каталоге пока нет игроков'}</h2>
              {hasQueryOrFilters && (
                <>
                  <p>Попробуйте изменить запрос или снять часть фильтров.</p>
                  <button type="button" className="players-empty-reset" onClick={resetAll}>
                    Показать всех
                  </button>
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
                      <PlayerPortrait name={character.name} src={character.portrait} character />
                      <span className="player-character-info">
                        {character.primary && <span className="player-character-label">Основной</span>}
                        <strong>{character.name}</strong>
                        {character.description && <span className="player-card-meta">{character.description}</span>}
                      </span>
                    </ProfileItem>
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
  const sections = [5, 4];
  return (
    <div className="players-directory" aria-busy="true">
      <span className="sr-only" role="status">Загружаем игроков…</span>
      <div className="players-directory-main">
        {sections.map((rows, groupIndex) => (
          <div className="players-section" key={groupIndex} aria-hidden="true">
            <Skeleton className="players-section-title" width="1rem" height="0.75rem" />
            <ul className="players-list">
              {Array.from({ length: rows }, (_, rowIndex) => (
                <li className="player-row player-row--skeleton" key={rowIndex}>
                  <span className="player-portrait"><Skeleton fill shape="circle" /></span>
                  <span className="player-row-identity">
                    <Skeleton width={`${52 + ((rowIndex * 19 + groupIndex * 11) % 34)}%`} height="0.95rem" />
                    <Skeleton width={`${36 + ((rowIndex * 13) % 28)}%`} height="0.72rem" />
                  </span>
                  <span className="player-row-characters">
                    <Skeleton width="22px" height="22px" shape="circle" />
                    <Skeleton width="22px" height="22px" shape="circle" />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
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
