import { PageState } from '../components/PageState';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Popover } from '@base-ui/react/popover';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowUpRight01Icon,
  Cancel01Icon,
  Download01Icon,
  FilterResetIcon,
  GameController01Icon,
  Search01Icon,
  Tick02Icon,
  UserCircleIcon,
} from '@hugeicons/core-free-icons';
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
  emptyStateReveal,
  filterGridReveal,
  listRowReveal,
  mediaZoomVariants,
  popoverMotion,
  tapMotion,
  toolbarReveal,
  useHoverNudge,
} from '../components/siteMotion';
import { repository } from '../data/repository';
import type { PlayerSummary, TierList, TierListEntry, TierListSummary } from '../data/types';
import { CharacterElementIcon } from '../components/CharacterElementIcon';
import { measureCard } from '../components/measureCard';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { GameMark } from './CalendarGameMark';
import { AVAILABILITY_LABELS, characterGameName, knownMetadata } from './characterCatalog';
import { TierListFilterMenu } from './TierListFilters';
import {
  buildOwnerAvatarLookup,
  filterTierListSummaries,
  groupTierListEntries,
  hasTierListFilters,
  type TierListFilters,
} from './tierlistCatalog';
import { exportTierListAsPng } from './tierlistExport';
import './tierlists.css';

const MotionLink = motion.create(Link);
const tierlistCardVariants = cardHoverVariants(-3);
const tierCharVariants = {
  rest: { y: 0, scale: 1 },
  hover: { y: -2, scale: 1 },
  tap: { y: 0, scale: 0.965 },
};
const tierCharImageVariants = mediaZoomVariants(1.05);

const updatedDate = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function OwnerAvatar({ name, avatar, size, eager }: { name: string; avatar?: string; size?: number; eager?: boolean }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const initial = Array.from(name.trim())[0]?.toLocaleUpperCase('ru') ?? '?';
  const dimensions = size ? { width: size, height: size } : undefined;
  if (!avatar || failedSrc === avatar) {
    return (
      <span className="tierlist-avatar tierlist-avatar--fallback" style={dimensions} aria-hidden="true">
        <span>{initial}</span>
      </span>
    );
  }
  return (
    <span className="tierlist-avatar" style={dimensions} aria-hidden="true">
      <SmoothImage
        src={avatar}
        alt=""
        width={size}
        height={size}
        loading={eager ? 'eager' : 'lazy'}
        skeletonShape="circle"
        skeletonSurface="subtle"
        onError={() => setFailedSrc(avatar)}
      />
    </span>
  );
}

function TierListPreview({ tierlist }: { tierlist: TierListSummary }) {
  const rows = (tierlist.previewRows ?? []).slice(0, 3);
  if (!rows.length) return <div className="tierlist-preview tierlist-preview-empty">Персонажи пока не расставлены</div>;
  return <div className="tierlist-preview" aria-hidden="true">
    {rows.map(row => <div className="tierlist-preview-row" key={row.tier}>
      <b>{row.tier}</b><span>{row.characters.map(character => <SmoothImage key={character.id} src={character.image} alt="" width={32} height={32} loading="lazy" skeletonShape="circle" />)}</span>
    </div>)}
  </div>;
}

function TierListsSkeleton() {
  return <div aria-busy="true"><span className="sr-only" role="status">Загружаем тирлисты…</span><ul className="tierlist-grid" aria-hidden="true">
    {Array.from({ length: 4 }, (_, index) => <li key={index} className="tierlist-card card-surface">
      <div className="tierlist-card-head">
        <div className="tierlist-card-title-group">
          <Skeleton width="72%" height="1.45rem" />
          <Skeleton width="42%" height="1.75rem" />
        </div>
        <Skeleton width="2.25rem" height="2.25rem" shape="circle" />
      </div>
      <Skeleton height="6.5rem" />
    </li>)}
  </ul></div>;
}

export function TierListsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<TierListSummary[]>();
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [playerQuery, setPlayerQuery] = useState('');
  const reduced = useReducedMotion();
  const searchId = useId();
  const playerPopoverId = useId();
  const playerSearchId = useId();
  const playerPickerRef = useRef<HTMLDivElement>(null);
  const playerBtnRef = useRef<HTMLButtonElement>(null);
  const playerInputRef = useRef<HTMLInputElement>(null);

  const query = searchParams.get('q') ?? '';
  const selectedGames = useMemo(
    () => searchParams.getAll('game').filter((value, index, all) => Boolean(value) && all.indexOf(value) === index),
    [searchParams],
  );
  const player = searchParams.get('player') ?? '';
  const found = useMemo(() => items ? filterTierListSummaries(items, query, selectedGames, player) : undefined, [items, query, selectedGames, player]);
  const games = useMemo(() => [...new Set((items ?? []).flatMap(item => item.games))].sort((a, b) => a.localeCompare(b, 'ru')), [items]);
  const owners = useMemo(() => [...new Map((items ?? []).map(item => [item.owner.id, item.owner])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'ru')), [items]);
  const getOwnerAvatar = useMemo(() => buildOwnerAvatarLookup(players), [players]);
  const selectedOwner = useMemo(() => owners.find(owner => String(owner.id) === player), [owners, player]);
  const filteredOwners = useMemo(() => {
    const term = playerQuery.trim().toLocaleLowerCase('ru');
    if (!term) return owners;
    return owners.filter(owner => owner.name.toLocaleLowerCase('ru').includes(term));
  }, [owners, playerQuery]);
  const hasFilters = Boolean(query.trim() || selectedGames.length || player);

  useEffect(() => {
    document.title = 'Тирлисты — Paimon';
    let active = true;
    Promise.allSettled([repository.listTierlists(), repository.listPlayers()]).then(([tierlistsRes, playersRes]) => {
      if (!active) return;
      if (tierlistsRes.status === 'fulfilled') {
        setItems(tierlistsRes.value);
        setFailed(false);
      } else {
        setFailed(true);
      }
      if (playersRes.status === 'fulfilled') {
        setPlayers(playersRes.value);
      }
    });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (!playerOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!playerPickerRef.current?.contains(event.target as Node)) {
        setPlayerOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      setPlayerOpen(false);
      playerBtnRef.current?.focus();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    const focusTimer = window.setTimeout(() => playerInputRef.current?.focus(), 0);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [playerOpen]);

  function update(key: 'q' | 'player', value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next, { replace: true });
  }

  function toggleGame(value: string) {
    const next = new URLSearchParams(searchParams);
    const updated = selectedGames.includes(value)
      ? selectedGames.filter(item => item !== value)
      : [...selectedGames, value];
    next.delete('game');
    for (const entry of updated) next.append('game', entry);
    setSearchParams(next, { replace: true });
  }

  function clearGames() {
    const next = new URLSearchParams(searchParams);
    next.delete('game');
    setSearchParams(next, { replace: true });
  }

  function selectPlayer(value: string) {
    update('player', value);
    setPlayerOpen(false);
    setPlayerQuery('');
  }

  function reset() {
    setSearchParams({}, { replace: true });
    setPlayerOpen(false);
    setPlayerQuery('');
  }

  return <main id="main" className="tierlists-page tierlists-catalog">
    <h1 className="sr-only">Тирлисты</h1>
    <search className="tierlists-controls" aria-label="Поиск и фильтры тирлистов">
      {games.length > 0 && (
        <motion.div className="tierlists-game-picker" role="group" aria-label="Выбор игры" {...toolbarReveal(reduced, 0)}>
          <motion.button
            type="button"
            className={'tierlists-game-choice' + (!selectedGames.length ? ' is-selected' : '')}
            aria-pressed={!selectedGames.length}
            onClick={clearGames}
            {...tapMotion(reduced)}
          >
            <HugeiconsIcon icon={GameController01Icon} size={18} className="tierlists-game-icon" aria-hidden="true" />
            <span>Все игры</span>
          </motion.button>
          {games.map(value => {
            const active = selectedGames.includes(value);
            return (
              <motion.button
                key={value}
                type="button"
                className={'tierlists-game-choice' + (active ? ' is-selected' : '')}
                aria-pressed={active}
                onClick={() => toggleGame(value)}
                {...tapMotion(reduced)}
              >
                <GameMark name={value} />
                <span>{value}</span>
              </motion.button>
            );
          })}
        </motion.div>
      )}
      <motion.div className="tierlists-toolbar" {...toolbarReveal(reduced, 0.06)}>
        <div className="tierlists-search-field"><HugeiconsIcon icon={Search01Icon} size={21} aria-hidden="true" />
          <label className="sr-only" htmlFor={searchId}>Поиск тирлистов</label>
          <input id={searchId} type="search" value={query} placeholder="Название, автор или игра" autoComplete="off" onChange={event => update('q', event.target.value)} />
          <AnimatePresence initial={false}>
            {query && <motion.button type="button" aria-label="Очистить поиск тирлистов" onClick={() => update('q', '')} {...clearButtonMotion(reduced)}><HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" /></motion.button>}
          </AnimatePresence>
        </div>
        <div className="tierlists-player-picker" ref={playerPickerRef}>
          <motion.button
            ref={playerBtnRef}
            type="button"
            className={'tierlists-player-trigger' + (selectedOwner ? ' is-active' : '')}
            aria-expanded={playerOpen}
            aria-haspopup="dialog"
            aria-controls={playerPopoverId}
            disabled={!items}
            onClick={() => setPlayerOpen(open => !open)}
            {...tapMotion(reduced, !items)}
          >
            {selectedOwner ? (
              <OwnerAvatar name={selectedOwner.name} avatar={getOwnerAvatar(selectedOwner)} size={24} />
            ) : (
              <HugeiconsIcon icon={UserCircleIcon} size={20} aria-hidden="true" />
            )}
            <span>{selectedOwner ? selectedOwner.name : 'Все игроки'}</span>
            <motion.span
              className="tierlists-player-chevron"
              animate={{ rotate: playerOpen ? 180 : 0 }}
              transition={reduced ? { duration: 0 } : CONTROL_SPRING}
              aria-hidden="true"
            >
              <HugeiconsIcon icon={ArrowDown01Icon} size={16} aria-hidden="true" />
            </motion.span>
          </motion.button>
          <AnimatePresence>
            {playerOpen && (
              <motion.div
                id={playerPopoverId}
                role="dialog"
                aria-label="Выбор игрока"
                className="tierlists-player-popover surface-panel"
                {...popoverMotion(reduced, -6)}
              >
                <div className="tierlists-popover-header">
                  <span className="tierlists-popover-title">Игрок</span>
                  {player && (
                    <button type="button" className="tierlists-popover-clear" onClick={() => selectPlayer('')}>
                      <HugeiconsIcon icon={FilterResetIcon} size={15} aria-hidden="true" />
                      Сбросить
                    </button>
                  )}
                </div>
                <div className="tierlists-popover-search">
                  <HugeiconsIcon icon={Search01Icon} size={18} aria-hidden="true" />
                  <label htmlFor={playerSearchId} className="sr-only">Найти игрока</label>
                  <input
                    id={playerSearchId}
                    ref={playerInputRef}
                    type="search"
                    placeholder="Найти игрока…"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={playerQuery}
                    onChange={event => setPlayerQuery(event.target.value)}
                  />
                  {playerQuery && (
                    <button
                      type="button"
                      className="tierlists-popover-search-clear"
                      aria-label="Очистить поиск игрока"
                      onClick={() => { setPlayerQuery(''); playerInputRef.current?.focus(); }}
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <div className="tierlists-popover-list">
                  {!playerQuery.trim() && (
                    <button
                      type="button"
                      className={'tierlists-choice-row' + (!player ? ' is-selected' : '')}
                      onClick={() => selectPlayer('')}
                    >
                      <span className="tierlist-avatar tierlist-avatar--icon" style={{ width: 36, height: 36 }} aria-hidden="true">
                        <HugeiconsIcon icon={UserCircleIcon} size={19} />
                      </span>
                      <span className="tierlists-choice-label">Все игроки</span>
                      {!player && <HugeiconsIcon icon={Tick02Icon} size={18} className="tierlists-choice-tick" aria-hidden="true" />}
                    </button>
                  )}
                  {filteredOwners.length > 0 ? filteredOwners.map(owner => {
                    const selected = String(owner.id) === player;
                    return (
                      <button
                        key={owner.id}
                        type="button"
                        className={'tierlists-choice-row' + (selected ? ' is-selected' : '')}
                        onClick={() => selectPlayer(selected ? '' : String(owner.id))}
                      >
                        <OwnerAvatar name={owner.name} avatar={getOwnerAvatar(owner)} size={36} />
                        <span className="tierlists-choice-label">{owner.name}</span>
                        {selected && <HugeiconsIcon icon={Tick02Icon} size={18} className="tierlists-choice-tick" aria-hidden="true" />}
                      </button>
                    );
                  }) : (
                    <p className="tierlists-popover-empty">Игроки не найдены</p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <AnimatePresence initial={false}>
          {hasFilters && (
            <motion.button
              type="button"
              className="tierlists-reset"
              onClick={reset}
              initial={reduced ? false : { opacity: 0, scale: 0.88, x: -6 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.88, x: -6 }}
              transition={reduced ? { duration: 0 } : CONTROL_SPRING}
              whileTap={reduced ? undefined : { scale: 0.96 }}
            >
              Сбросить
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>
    </search>
    {failed ? <PageState kind="error" heading="h2" onRetry={() => setAttempt(value => value + 1)} />
      : !found ? <TierListsSkeleton />
      : found.length ? <motion.ul key={`${selectedGames.join(',')}|${player}`} className="tierlist-grid" {...filterGridReveal(reduced)}>{found.map((tierlist, index) => (
        <motion.li key={tierlist.id} {...cardReveal(reduced, index, 2)}>
          <motion.article
            className="tierlist-card card-surface"
            ref={measureCard}
            initial="rest"
            whileHover={reduced ? undefined : 'hover'}
            whileTap={reduced ? undefined : 'tap'}
            variants={tierlistCardVariants}
            transition={CARD_SPRING}
          >
            <div className="tierlist-card-head">
              <div className="tierlist-card-title-group">
                <h2><Link to={tierlist.href || `/tierlists/${tierlist.id}`} title={tierlist.title}>{tierlist.title}</Link></h2>
                <Link to={tierlist.owner.href} className="tierlist-owner">
                  <OwnerAvatar name={tierlist.owner.name} avatar={getOwnerAvatar(tierlist.owner)} size={30} />
                  <span>{tierlist.owner.name}</span>
                </Link>
              </div>
              {tierlist.games.length > 0 && (
                <div className="tierlist-card-games" aria-label={tierlist.games.join(', ')}>
                  {tierlist.games.map(value => (
                    <span key={value} className="tierlist-card-game" title={value} aria-label={value}>
                      <GameMark name={value} />
                    </span>
                  ))}
                </div>
              )}
            </div>
            <TierListPreview tierlist={tierlist} />
          </motion.article>
        </motion.li>
      ))}</motion.ul>
      : <motion.div className="tierlist-message" {...emptyStateReveal(reduced)}><h2>{hasFilters ? 'Тирлисты не найдены' : 'Публичных тирлистов пока нет'}</h2>{hasFilters && <><p>Попробуйте другой запрос или снимите фильтры.</p><button type="button" onClick={reset}>Показать все</button></>}</motion.div>}
  </main>;
}

function TierCharacterCard({ entry, eager, priority }: { entry: TierListEntry; eager: boolean; priority: boolean }) {
  const reduced = useReducedMotion();
  const character = entry.character;
  if (!character) return <li className="tier-character">
    <span className="tier-character-image" aria-hidden="true">{entry.characterId.slice(0, 1).toUpperCase()}</span>
    <span>{entry.characterId}</span>
  </li>;

  const element = knownMetadata(character.element);
  const game = characterGameName(character.game);
  return <li>
    <Popover.Root>
      <Popover.Trigger
        className="tier-character"
        render={
          <motion.button
            type="button"
            initial="rest"
            whileHover={reduced ? undefined : 'hover'}
            whileTap={reduced ? undefined : 'tap'}
            variants={tierCharVariants}
            transition={CARD_SPRING}
          />
        }
      >
        <span className="tier-character-image">
          <motion.span className="tier-character-image-media" variants={tierCharImageVariants} transition={MEDIA_SPRING}>
            <SmoothImage src={character.image} alt="" loading={eager ? 'eager' : 'lazy'} priority={priority} />
          </motion.span>
          {element && <CharacterElementIcon game={character.game} element={element} className="tier-character-element" />}
        </span>
        <span>{character.name}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="tierlist-popover-position" sideOffset={8} collisionPadding={12}>
          <Popover.Popup className="tierlist-popover tier-character-preview surface-panel">
            <div className="tier-character-preview-heading">
              <span className="tier-character-image"><SmoothImage src={character.image} alt="" /></span>
              <div>
                <Popover.Title>{character.name}</Popover.Title>
                <p className="tierlist-detail-badge"><GameMark name={game} />{game}</p>
                <p className="tier-character-preview-facts">
                  {element && <span><CharacterElementIcon game={character.game} element={element} decorative />{element.name}</span>}
                  {character.rarity != null && <span aria-label={`Редкость: ${character.rarity}`}>{character.rarity}★</span>}
                  {character.availability && character.availability !== 'playable' && <span>{AVAILABILITY_LABELS[character.availability]}</span>}
                </p>
              </div>
            </div>
            <Link className="button button-light" to={'/characters/' + encodeURIComponent(character.id)}>
              Страница персонажа<HugeiconsIcon icon={ArrowUpRight01Icon} size={18} aria-hidden="true" />
            </Link>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  </li>;
}

function TierBoardSkeleton() {
  return <div className="tierlist-detail-content" aria-busy="true">
    <span className="sr-only" role="status">Загружаем тирлист…</span>
    <header className="tierlist-detail-header">
      <Skeleton width="min(12ch, 50%)" height="var(--space-8)" shape="pill" />
      <Skeleton className="tierlist-title-skeleton" shape="pill" />
      <div className="tierlist-detail-meta">
        <Skeleton width="var(--space-8)" height="var(--space-8)" shape="circle" />
        <Skeleton width="25%" height="var(--space-4)" shape="pill" />
        <Skeleton width="var(--space-8)" height="var(--space-8)" shape="circle" />
        <Skeleton width="25%" height="var(--space-4)" shape="pill" />
      </div>
    </header>
    <div className="tierlist-toolbar tierlist-toolbar-skeleton">
      <Skeleton shape="pill" /><Skeleton shape="pill" /><Skeleton shape="pill" />
    </div>
    <div className="tier-board">
      {Array.from({ length: 3 }, (_, row) => <div className="tier-row" key={row}>
        <Skeleton />
        <div className="tier-row-content tier-characters">
          {Array.from({ length: 12 }, (_, index) => <div className="tier-character" key={index}>
            <Skeleton aspectRatio="1" shape="art" /><Skeleton width="72%" height="var(--space-3)" shape="pill" />
          </div>)}
        </div>
      </div>)}
    </div>
  </div>;
}

function TierListDetailPage({ id }: { id: string }) {
  const reduced = useReducedMotion();
  const { hoverProps: backHoverProps, nudgeAnimate: backNudgeAnimate } = useHoverNudge(reduced, -3);
  const [searchParams, setSearchParams] = useSearchParams();
  const [tierlist, setTierlist] = useState<TierList | null>();
  const [players, setPlayers] = useState<PlayerSummary[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<{ query: string; status: 'success' | 'error' }>();
  const searchInput = useRef<HTMLInputElement>(null);
  const getOwnerAvatar = useMemo(() => buildOwnerAvatarLookup(players ?? []), [players]);
  const filters = useMemo<TierListFilters>(() => ({
    query: searchParams.get('q') ?? '',
    game: searchParams.get('game') ?? '',
    region: searchParams.get('region') ?? '',
    element: searchParams.get('element') ?? '',
    gender: searchParams.get('gender') ?? '',
    affiliation: searchParams.get('affiliation') ?? '',
    availability: searchParams.get('type') ?? '',
    rarity: searchParams.get('rarity') ?? '',
  }), [searchParams]);
  const rows = useMemo(() => tierlist ? groupTierListEntries(tierlist.entries, filters) : [], [tierlist, filters]);
  const activeFilters = hasTierListFilters(filters);

  useEffect(() => {
    let active = true;
    repository.getTierlist(id).then(value => { if (active) setTierlist(value); }).catch(() => { if (active) setFailed(true); });
    repository.listPlayers().then(value => { if (active) setPlayers(value); }).catch(() => { if (active) setPlayers([]); });
    return () => { active = false; };
  }, [id, attempt]);

  useEffect(() => {
    document.title = (tierlist?.title ?? (tierlist === null ? 'Тирлист не найден' : 'Тирлист')) + ' — Paimon';
  }, [tierlist]);

  function update(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setExportResult(undefined);
    setSearchParams(next, { replace: true });
  }

  function reset() {
    setExportResult(undefined);
    setSearchParams({}, { replace: true });
  }

  async function exportPng() {
    if (!tierlist || !rows.length || exporting) return;
    setExporting(true);
    setExportResult(undefined);
    const query = searchParams.toString();
    try {
      await exportTierListAsPng(tierlist, rows);
      setExportResult({ query, status: 'success' });
    } catch {
      setExportResult({ query, status: 'error' });
    } finally {
      setExporting(false);
    }
  }

  const exportStatus = exportResult?.query === searchParams.toString() ? exportResult?.status : undefined;

  return <main id="main" className="tierlists-page tierlist-detail-page">
    <MotionLink
      className="tierlist-back button button-light"
      to="/tierlists"
      data-motion-control=""
      initial={reduced ? 'rest' : 'hidden'}
      animate="rest"
      whileTap={reduced ? undefined : 'tap'}
      variants={backButtonVariants}
      transition={backButtonTransition(reduced)}
      {...backHoverProps}
    >
      <motion.span style={{ display: 'inline-flex' }} animate={backNudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
        <HugeiconsIcon icon={ArrowLeft01Icon} size={18} aria-hidden="true" />
      </motion.span>
      Все тирлисты
    </MotionLink>
    {failed ? <PageState kind="error" onRetry={() => { setFailed(false); setAttempt(value => value + 1); }} />
      : tierlist === undefined ? <TierBoardSkeleton />
      : tierlist === null ? <PageState kind="missing" destination={{ to: '/tierlists', label: 'К тирлистам' }} />
      : <article className="tierlist-detail-content">
        <header className="tierlist-detail-header">
          {!!tierlist.games.length && <motion.div className="tierlist-detail-meta" {...detailHeroReveal(reduced, 0)}>
            {tierlist.games.map(game => <span key={game} className="tierlist-detail-badge"><GameMark name={game} />{game}</span>)}
          </motion.div>}
          <motion.h1 {...detailHeroReveal(reduced, 0.06)}>{tierlist.title}</motion.h1>
          <motion.div className="tierlist-detail-meta" {...detailHeroReveal(reduced, 0.12)}>
            <Link to={tierlist.owner.href} className="tierlist-detail-badge tierlist-detail-author">
              {players === undefined
                ? <Skeleton className="tierlist-meta-avatar" shape="circle" />
                : <OwnerAvatar name={tierlist.owner.name} avatar={getOwnerAvatar(tierlist.owner)} eager />}
              {tierlist.owner.name}
            </Link>
            <time dateTime={tierlist.updatedAt}>{updatedDate.format(new Date(tierlist.updatedAt))}</time>
          </motion.div>
        </header>
        {tierlist.authorNote?.trim() && <motion.section className="tierlist-author-note card-surface" {...detailHeroReveal(reduced, 0.16)}>
          <h2>Пояснительная записка автора</h2>
          <p>{tierlist.authorNote.trim()}</p>
        </motion.section>}
        <motion.div className="tierlist-toolbar" {...toolbarReveal(reduced, 0.18)}>
          <search className="tierlist-search" aria-label="Поиск в тирлисте">
            <HugeiconsIcon icon={Search01Icon} size={18} aria-hidden="true" />
            <input ref={searchInput} type="search" aria-label="Имя персонажа" placeholder="Имя персонажа" value={filters.query}
              onChange={event => update('q', event.target.value)} />
            <AnimatePresence initial={false}>
              {filters.query && <motion.button type="button" aria-label="Очистить поиск в тирлисте" {...clearButtonMotion(reduced)} onClick={() => {
                update('q', '');
                searchInput.current?.focus();
              }}>
                <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
              </motion.button>}
            </AnimatePresence>
          </search>
          <TierListFilterMenu entries={tierlist.entries} gameCount={tierlist.games.length} params={searchParams} onChange={update} onReset={reset} />
          <motion.button className="button button-light tierlist-export" type="button" data-motion-control="" {...tapMotion(reduced, exporting || !rows.length)} onClick={exportPng} disabled={exporting || !rows.length}>
            <HugeiconsIcon icon={Download01Icon} size={18} aria-hidden="true" />
            {exporting ? 'Готовим PNG…' : 'Скачать PNG'}
          </motion.button>
          {exportStatus && <p className="tierlist-export-status" role="status">
            {exportStatus === 'success' ? 'PNG скачан' : 'Не удалось скачать PNG. Попробуйте ещё раз.'}
          </p>}
        </motion.div>
        {rows.length ? <div className="tier-board">{rows.map((row, rowIndex) => {
          const description = tierlist.tierDescriptions?.[row.tier]?.trim();
          return <motion.section className="tier-row" data-tier={row.tier} key={row.tier} {...listRowReveal(reduced, rowIndex, 5)}>
            <header><h2>{row.tier}</h2></header>
            <div className="tier-row-content">
              {description && <p className="tier-description">{description}</p>}
              <ul className="tier-characters">{row.entries.map((entry, index) => (
                <TierCharacterCard key={entry.characterId} entry={entry} eager={rowIndex < 2 && index < 12} priority={rowIndex === 0 && index === 0} />
              ))}</ul>
            </div>
          </motion.section>;
        })}</div> : <motion.div className="tierlist-detail-empty" {...emptyStateReveal(reduced)}>
          <h2>{activeFilters ? 'По выбранным фильтрам никого не найдено' : 'Пока никто не расставлен'}</h2>
          {activeFilters && <button className="button tierlist-control" type="button" onClick={reset}>Сбросить фильтры</button>}
        </motion.div>}
      </article>}
  </main>;
}

export function TierListRoute() {
  const { id = '' } = useParams();
  return <TierListDetailPage key={id} id={id} />;
}
