import { usePublicCharacters } from './usePublicCharacters';
import { InlineState } from '../components/InlineState';
import { PageState } from '../components/PageState';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft02Icon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  BirthdayCakeIcon,
  BookOpen01Icon,
  Briefcase01Icon,
  Calendar03Icon,
  Cancel01Icon,
  FilterResetIcon,
  FlashIcon,
  GameController01Icon,
  Layers01Icon,
  Location01Icon,
  Search01Icon,
  SortByDown01Icon,
  SparklesIcon,
  StarIcon,
  Tag01Icon,
  UserCircleIcon,
  UserStar01Icon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import type {
  CanonicalCharacter,
  CanonicalCharacterDetails,
  CharacterTag,
  MediaItem,
  PlayerCharacterCard,
} from '../data/types';
import { CatalogPicker, type CatalogPickerOption } from '../components/CatalogPicker';
import { CharacterElementIcon } from '../components/CharacterElementIcon';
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
  detailFactReveal,
  detailHeroReveal,
  detailPortraitReveal,
  detailSectionReveal,
  dividerReveal,
  emptyStateReveal,
  filterGridReveal,
  mediaZoomVariants,
  sectionHeadingReveal,
  tapMotion,
  toolbarReveal,
  useHoverNudge,
} from '../components/siteMotion';
import {
  AVAILABILITY_LABELS,
  characterBirthday,
  characterGameName,
  collectCharacterMetadata,
  filterCanonicalCharacters,
  groupCanonicalCharacters,
  knownMetadata,
  normalizeCharacterSort,
  selectCanonicalCharacters,
  type CharacterSort,
} from './characterCatalog';
import { GameMark } from './CalendarGameMark';
import './characters.css';

const MotionLink = motion.create(Link);
const characterCardVariants = cardHoverVariants(-4);
const characterMediaCardVariants = cardHoverVariants(-3);
const characterImageVariants = mediaZoomVariants(1.045);
const mediaThumbVariants = mediaZoomVariants(1.04);

const SORT_OPTIONS: { value: CharacterSort; label: string }[] = [
  { value: 'name-asc', label: 'По имени, А–Я' },
  { value: 'name-desc', label: 'По имени, Я–А' },
  { value: 'linked', label: 'Сначала привязанные' },
  { value: 'rarity', label: 'По редкости' },
];

const plural = new Intl.PluralRules('ru');
const characterNouns = { one: 'персонаж', few: 'персонажа', many: 'персонажей', other: 'персонажей' } as const;

function charactersCount(count: number) {
  const form = plural.select(count);
  return `${count} ${characterNouns[form === 'one' || form === 'few' || form === 'many' ? form : 'other']}`;
}

function isSafeHref(url?: string) {
  if (!url) return false;
  return /^https?:\/\//i.test(url) || url.startsWith('/');
}

function CharacterImage({ character, large = false, rolePhoto = false, eager = false, priority = false }: {
  character: Pick<CanonicalCharacter, 'name' | 'image'>;
  large?: boolean;
  rolePhoto?: boolean;
  eager?: boolean;
  priority?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const failed = Boolean(character.image && failedSrc === character.image);
  const initial = Array.from(character.name)[0]?.toLocaleUpperCase('ru') ?? '?';
  const imageNode = character.image && !failed
    ? (
      <SmoothImage
        src={character.image}
        alt={character.name}
        width={large ? 560 : 320}
        height={large ? (rolePhoto ? 680 : 560) : 360}
        loading={eager || priority ? 'eager' : 'lazy'}
        priority={priority}
        onError={() => setFailedSrc(character.image)}
      />
    )
    : (
      <span className="canonical-image-fallback" aria-hidden="true">
        {initial}
      </span>
    );

  const className = large
    ? (rolePhoto ? 'role-detail-image' : 'canonical-detail-image')
    : 'canonical-card-image';

  return (
    <span className={className}>
      {large || !character.image || failed ? imageNode : (
        <motion.span
          className="canonical-card-image-media"
          variants={characterImageVariants}
          transition={MEDIA_SPRING}
        >
          {imageNode}
        </motion.span>
      )}
    </span>
  );
}

function CharacterTags({ tags }: { tags: CharacterTag[] }) {
  const reduced = useReducedMotion();
  if (!tags.length) return null;
  return (
    <motion.section className="character-tags-section" aria-labelledby="character-tags-heading" {...detailSectionReveal(reduced, 0.04)}>
      <div className="character-section-head">
        <h2 id="character-tags-heading">Теги</h2>
        <span className="character-section-count">{tags.length}</span>
      </div>
      <div className="character-tags">
        {tags.map(tag => (
          <Link key={tag.id} to={'/media?tag=' + encodeURIComponent(tag.name)} className="character-tag-chip">
            <HugeiconsIcon icon={Tag01Icon} size={14} aria-hidden="true" />
            <span>#{tag.name}</span>
          </Link>
        ))}
      </div>
    </motion.section>
  );
}

function CharacterMediaCard({
  item,
  index,
  reduced,
}: {
  item: MediaItem;
  index: number;
  reduced: boolean | null;
}) {
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced, 3);
  return (
    <motion.li {...cardReveal(reduced, index, 4)}>
      <MotionLink
        to={'/media/' + encodeURIComponent(item.id)}
        className="character-media-card card-surface"
        ref={measureCard}
        initial="rest"
        whileHover={reduced ? undefined : 'hover'}
        whileTap={reduced ? undefined : 'tap'}
        variants={characterMediaCardVariants}
        transition={CARD_SPRING}
        {...hoverProps}
      >
        <span className="character-media-preview">
          <motion.span
            className="character-media-preview-inner"
            variants={mediaThumbVariants}
            transition={MEDIA_SPRING}
          >
            <MediaPreview item={item} decorative eager={index < 4} />
          </motion.span>
        </span>
        <span className="character-media-caption">
          <span className="character-media-title">{item.alt}</span>
          <motion.span className="character-icon-nudge" animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
            <HugeiconsIcon icon={ArrowRight01Icon} size={18} aria-hidden="true" />
          </motion.span>
        </span>
      </MotionLink>
    </motion.li>
  );
}

function CharacterMedia({ media }: { media: MediaItem[] }) {
  const reduced = useReducedMotion();
  if (!media.length) return null;
  return (
    <motion.section className="character-media-section" aria-labelledby="character-media-heading" {...detailSectionReveal(reduced, 0.06)}>
      <div className="character-section-head">
        <h2 id="character-media-heading">Материалы в галерее</h2>
        <span className="character-section-count">{media.length}</span>
      </div>
      <ul className="character-media-grid">
        {media.map((item, index) => (
          <CharacterMediaCard key={item.id} item={item} index={index} reduced={reduced} />
        ))}
      </ul>
    </motion.section>
  );
}

function CatalogSkeleton() {
  return (
    <div aria-busy="true" className="canonical-skeleton">
      <span className="sr-only" role="status">Загружаем персонажей…</span>
      <div className="canonical-skeleton-heading" aria-hidden="true">
        <Skeleton width="28px" height="28px" shape="circle" />
        <Skeleton width="180px" height="1.5rem" />
      </div>
      <ul className="canonical-grid" aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => (
          <li key={index} className="canonical-card canonical-card-skeleton card-surface">
            <Skeleton className="canonical-card-image" aspectRatio="1 / 1.12" />
            <span className="canonical-card-copy">
              <Skeleton width="68%" height="1.05rem" />
              <Skeleton width="44%" height="0.82rem" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function defaultElementGame(elementId: string) {
  if (elementId === 'imaginary' || elementId === 'physical' || elementId === 'quantum') return 'hsr';
  return 'genshin';
}

function ElementOptionIcon({ game, element }: { game: string; element: { id: string; name: string } }) {
  if (element.id === 'other') {
    return <HugeiconsIcon icon={SparklesIcon} size={18} className="canonical-element-option-svg" aria-hidden="true" />;
  }
  return (
    <CharacterElementIcon
      game={game || defaultElementGame(element.id)}
      element={element}
      decorative
      className="canonical-element-option-icon"
    />
  );
}

export function CharactersPage() {
  const reduced = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();
  const { search } = useLocation();
  const [characters, setCharacters] = useState<CanonicalCharacter[]>();
  const [linkedIds, setLinkedIds] = useState<ReadonlySet<string> | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const searchId = useId();

  const selectedGames = useMemo(
    () => searchParams.getAll('game').filter((value, index, all) => Boolean(value) && all.indexOf(value) === index),
    [searchParams],
  );
  const selectedElements = useMemo(
    () => searchParams.getAll('element').filter((value, index, all) => Boolean(value) && all.indexOf(value) === index),
    [searchParams],
  );
  const filters = {
    query: searchParams.get('q') ?? '',
    game: selectedGames,
    availability: searchParams.get('type') ?? '',
    region: searchParams.get('region') ?? '',
    element: selectedElements,
  };
  const onlyLinked = searchParams.get('linked') === '1';
  const showAll = !onlyLinked;
  const sortFilter = normalizeCharacterSort(searchParams.get('sort'));
  const needsPlayers = onlyLinked || sortFilter === 'linked';
  const filterTransitionKey = [
    selectedGames.join(','),
    filters.availability,
    filters.region,
    selectedElements.join(','),
    onlyLinked ? '1' : '0',
    sortFilter,
  ].join('|');
  const found = useMemo(
    () => characters && (!needsPlayers || linkedIds)
      ? selectCanonicalCharacters(characters, filters, linkedIds ?? new Set(), showAll, sortFilter)
      : undefined,
    [characters, linkedIds, searchParams],
  );
  const fullCatalogMatches = useMemo(
    () => characters && onlyLinked ? filterCanonicalCharacters(characters, filters).length : 0,
    [characters, onlyLinked, searchParams],
  );
  const games = useMemo(() => groupCanonicalCharacters(characters ?? []).map(section => section.game), [characters]);
  const sections = useMemo(() => found ? groupCanonicalCharacters(found) : [], [found]);
  const charactersForFilters = useMemo(
    () => selectedGames.length ? (characters ?? []).filter(character => selectedGames.includes(character.game)) : (characters ?? []),
    [characters, selectedGames],
  );
  const regions = useMemo(() => collectCharacterMetadata(charactersForFilters, 'region'), [charactersForFilters]);
  const elements = useMemo(() => collectCharacterMetadata(charactersForFilters, 'element'), [charactersForFilters]);
  const hasFilters = Boolean(filters.query.trim() || selectedGames.length || filters.availability || filters.region || selectedElements.length);
  const hasResettableState = Boolean(hasFilters || onlyLinked || sortFilter !== 'name-asc');
  const elementIconGame = selectedGames.length === 1 ? selectedGames[0] : '';

  const gameOptions = useMemo<CatalogPickerOption[]>(() => [
    { value: '', label: 'Все игры' },
    ...games.map((game, index) => {
      const name = characterGameName(game);
      return { value: game, label: name, leading: <GameMark name={name} />, dividerBefore: index === 0 };
    }),
  ], [games]);

  const availabilityOptions = useMemo<CatalogPickerOption[]>(() => [
    { value: '', label: 'Все типы' },
    ...Object.entries(AVAILABILITY_LABELS).map(([value, label], index) => ({ value, label, dividerBefore: index === 0 })),
  ], []);

  const regionOptions = useMemo<CatalogPickerOption[]>(() => [
    { value: '', label: 'Все регионы' },
    ...regions.map((item, index) => ({ value: item.id, label: item.name, dividerBefore: index === 0 })),
  ], [regions]);

  const elementOptions = useMemo<CatalogPickerOption[]>(() => [
    { value: '', label: 'Все стихии' },
    ...elements.map((item, index) => ({
      value: item.id,
      label: item.name,
      leading: <ElementOptionIcon game={elementIconGame} element={item} />,
      dividerBefore: index === 0,
    })),
  ], [elements, elementIconGame]);

  useEffect(() => {
    document.title = 'Персонажи — Paimon';
    let active = true;
    setFailed(false);
    repository.listCanonicalCharacters().then(items => {
      if (active) setCharacters(items);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (!needsPlayers) return;
    let active = true;
    setLinkedIds(undefined);
    repository.listPlayers().then(players => {
      if (active) {
        setLinkedIds(new Set(players.flatMap(player => player.characters.flatMap(
          character => character.catalogId ? [character.catalogId] : [],
        ))));
      }
    }).catch(() => { if (active) setLinkedIds(null); });
    return () => { active = false; };
  }, [needsPlayers, attempt]);

  function update(key: 'q' | 'type' | 'region' | 'linked' | 'sort', value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  }

  function pruneScopedParams(next: URLSearchParams, nextGames: string[]) {
    if (!nextGames.length || !characters) return;
    const gameChars = characters.filter(character => nextGames.includes(character.game));
    const validRegions = new Set(collectCharacterMetadata(gameChars, 'region').map(item => item.id));
    const validElements = new Set(collectCharacterMetadata(gameChars, 'element').map(item => item.id));
    if (filters.region && !validRegions.has(filters.region)) next.delete('region');
    const keptElements = selectedElements.filter(id => validElements.has(id));
    next.delete('element');
    for (const id of keptElements) next.append('element', id);
  }

  function toggleGame(value: string) {
    const next = new URLSearchParams(searchParams);
    const updated = selectedGames.includes(value)
      ? selectedGames.filter(item => item !== value)
      : [...selectedGames, value];
    next.delete('game');
    for (const item of updated) next.append('game', item);
    pruneScopedParams(next, updated);
    setSearchParams(next, { replace: true });
  }

  function clearGames() {
    const next = new URLSearchParams(searchParams);
    next.delete('game');
    setSearchParams(next, { replace: true });
  }

  function toggleElement(value: string) {
    const next = new URLSearchParams(searchParams);
    next.delete('element');
    if (value) {
      const updated = selectedElements.includes(value)
        ? selectedElements.filter(item => item !== value)
        : [...selectedElements, value];
      for (const item of updated) next.append('element', item);
    }
    setSearchParams(next, { replace: true });
  }

  function resetFilters(includeQuery = false) {
    const next = new URLSearchParams(searchParams);
    const keys = includeQuery
      ? ['q', 'game', 'type', 'region', 'element']
      : ['game', 'type', 'region', 'element'];
    for (const key of keys) next.delete(key);
    setSearchParams(next, { replace: true });
    input.current?.focus();
  }

  function resetAll() {
    const next = new URLSearchParams(searchParams);
    for (const key of ['q', 'game', 'type', 'region', 'element', 'linked', 'sort']) next.delete(key);
    setSearchParams(next, { replace: true });
    input.current?.focus();
  }

  return (
    <main id="main" className="characters-page canonical-catalog">
      <h1 className="sr-only">Персонажи</h1>
      <search className="canonical-controls" aria-label="Поиск и фильтры персонажей">
        <motion.form className="canonical-search-form" onSubmit={event => event.preventDefault()} {...toolbarReveal(reduced, 0)}>
          <div className="canonical-search-field">
            <HugeiconsIcon icon={Search01Icon} size={22} aria-hidden="true" />
            <label htmlFor={searchId} className="sr-only">Поиск персонажей</label>
            <input
              id={searchId}
              ref={input}
              type="search"
              name="q"
              value={filters.query}
              placeholder="Имя, игра или фракция"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="search"
              onChange={event => update('q', event.target.value)}
            />
            <AnimatePresence initial={false}>
              {filters.query && (
                <motion.button
                  type="button"
                  aria-label="Очистить поиск персонажей"
                  onClick={() => {
                    update('q', '');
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
        <motion.div className="canonical-filters" role="group" aria-label="Фильтры и сортировка" {...toolbarReveal(reduced, 0.06)}>
          <div className="canonical-filter-controls">
            <CatalogPicker
              label="Игра"
              values={selectedGames}
              options={gameOptions}
              icon={GameController01Icon}
              disabled={!characters}
              onChange={clearGames}
              onToggle={toggleGame}
              onClear={clearGames}
            />
            <CatalogPicker
              label="Тип"
              value={filters.availability}
              options={availabilityOptions}
              icon={Layers01Icon}
              disabled={!characters}
              onChange={type => update('type', type)}
              onClear={() => update('type', '')}
            />
            <CatalogPicker
              label="Регион"
              value={filters.region}
              options={regionOptions}
              icon={Location01Icon}
              searchable
              searchPlaceholder="Найти регион"
              emptyText="Регионы не найдены"
              disabled={!characters}
              onChange={region => update('region', region)}
              onClear={() => update('region', '')}
            />
            <CatalogPicker
              label="Стихия"
              values={selectedElements}
              options={elementOptions}
              icon={FlashIcon}
              disabled={!characters}
              onChange={() => toggleElement('')}
              onToggle={toggleElement}
              onClear={() => toggleElement('')}
            />
            <motion.button
              type="button"
              className="catalog-picker"
              data-active={onlyLinked || undefined}
              aria-pressed={onlyLinked}
              disabled={!characters}
              {...tapMotion(reduced, !found)}
              onClick={() => update('linked', onlyLinked ? '' : '1')}
            >
              <HugeiconsIcon icon={UserStar01Icon} size={17} aria-hidden="true" />
              <span>Только привязанные</span>
            </motion.button>
            <AnimatePresence initial={false}>
              {hasResettableState && (
                <motion.button
                  type="button"
                  className="canonical-reset"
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
          <div className="canonical-sort-control">
            <CatalogPicker
              label="Сортировка"
              value={sortFilter}
              options={SORT_OPTIONS}
              icon={SortByDown01Icon}
              sort
              disabled={!characters}
              onChange={sort => update('sort', sort === 'name-asc' ? '' : sort)}
            />
          </div>
        </motion.div>
      </search>

      <motion.hr className="canonical-divider" aria-hidden="true" {...dividerReveal(reduced)} />

      {failed ? <PageState kind="error" heading="h2" onRetry={() => setAttempt(value => value + 1)} />
        : needsPlayers && linkedIds === null ? (
          <InlineState
            kind="error"
            title="Не удалось загрузить связи с игроками"
            description="Можно сбросить фильтры и открыть весь каталог."
            onRetry={() => setAttempt(value => value + 1)}
          />
        ) : !found ? <CatalogSkeleton />
        : found.length ? (
          <motion.div key={filterTransitionKey} className="canonical-sections" {...filterGridReveal(reduced)}>
            {sections.map((section, sectionIndex) => (
              <section key={section.game} aria-labelledby={'canonical-game-' + section.game}>
                <motion.header className="canonical-game-heading" {...sectionHeadingReveal(reduced)}>
                  <span className="canonical-game-heading-main">
                    <GameMark name={characterGameName(section.game)} />
                    <h2 id={'canonical-game-' + section.game}>{characterGameName(section.game)}</h2>
                  </span>
                  <span className="canonical-game-count">{charactersCount(section.characters.length)}</span>
                </motion.header>
                <ul className="canonical-grid">
                  {section.characters.map((character, index) => {
                    const birthday = characterBirthday(character);
                    const element = knownMetadata(character.element);
                    return (
                      <motion.li
                        key={character.id}
                        {...cardReveal(reduced, index, 4)}
                      >
                        <MotionLink
                          to={'/characters/' + encodeURIComponent(character.id)}
                          state={{ catalogSearch: search }}
                          className="canonical-card card-surface"
                          ref={measureCard}
                          initial="rest"
                          whileHover={reduced ? undefined : 'hover'}
                          whileTap={reduced ? undefined : 'tap'}
                          variants={characterCardVariants}
                          transition={CARD_SPRING}
                        >
                          <span className="canonical-card-stage">
                            <CharacterImage character={character} eager={sectionIndex === 0 && index < 8} priority={sectionIndex === 0 && index === 0} />
                            {(character.availability !== 'playable' || (element && element.id !== 'other')) && (
                              <span className="canonical-card-badges" aria-hidden="true">
                                {character.availability !== 'playable'
                                  ? <span className="canonical-badge">{AVAILABILITY_LABELS[character.availability]}</span>
                                  : <span />}
                                {element && element.id !== 'other' && (
                                  <span className="canonical-card-element-pill">
                                    <CharacterElementIcon game={character.game} element={element} decorative className="canonical-card-element" />
                                  </span>
                                )}
                              </span>
                            )}
                          </span>
                          <span className="canonical-card-copy">
                            <strong>{character.name}</strong>
                            {(character.rarity != null || birthday) && (
                              <span className="canonical-card-meta">
                                {character.rarity != null && (
                                  <span className="canonical-rarity">{`${character.rarity}★`}</span>
                                )}
                                {birthday && (
                                  <span className="canonical-birthday">
                                    <HugeiconsIcon icon={Calendar03Icon} size={13} aria-hidden="true" />
                                    {birthday}
                                  </span>
                                )}
                              </span>
                            )}
                          </span>
                        </MotionLink>
                      </motion.li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </motion.div>
        ) : (
          <motion.div className="canonical-message" {...emptyStateReveal(reduced)}>
            <InlineState
              kind="empty"
              title={onlyLinked ? 'Нет привязанных персонажей' : 'Персонажи не найдены'}
              description={onlyLinked
                ? fullCatalogMatches > 0
                  ? `В полном каталоге есть ${charactersCount(fullCatalogMatches)}, но они пока не привязаны к игрокам.`
                  : hasFilters ? 'По этим фильтрам среди привязанных никого нет.' : 'Можно открыть полный игровой каталог.'
                : 'Попробуйте изменить запрос или снять фильтры.'}
            />
            {(onlyLinked || hasFilters) && (
              <div className="canonical-message-actions">
                {onlyLinked && <button type="button" onClick={() => update('linked', '')}>Показать всех персонажей</button>}
                {hasFilters && <button type="button" onClick={() => resetFilters(true)}>Сбросить фильтры</button>}
              </div>
            )}
          </motion.div>
        )}
    </main>
  );
}

function DetailSkeleton() {
  return (
    <div className="character-detail-skeleton" aria-busy="true">
      <span className="sr-only" role="status">Загружаем персонажа…</span>
      <div className="character-hero card-surface" aria-hidden="true">
        <Skeleton className="character-hero-skeleton-media" aspectRatio="1" />
        <div className="character-hero-skeleton-copy">
          <Skeleton width="36%" height="0.9rem" />
          <Skeleton width="72%" height="3.2rem" />
          <div className="character-hero-skeleton-chips">
            <Skeleton width="6.5rem" height="2rem" />
            <Skeleton width="4.5rem" height="2rem" />
          </div>
          <div className="character-hero-skeleton-facts">
            <Skeleton width="100%" height="3.5rem" />
            <Skeleton width="100%" height="3.5rem" />
            <Skeleton width="100%" height="3.5rem" />
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailMessage({ failed, missing, onRetry }: { failed: boolean; missing: boolean; onRetry: () => void }) {
  if (failed) return <PageState kind="error" onRetry={onRetry} />;
  if (missing) return <PageState kind="missing" destination={{ to: '/characters', label: 'К персонажам' }} />;
  return <DetailSkeleton />;
}

function CanonicalOwnerCard({
  owner,
  characterName,
  index,
  reduced,
}: {
  owner: CanonicalCharacterDetails['owners'][number];
  characterName: string;
  index: number;
  reduced: boolean | null;
}) {
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced, 3);
  return (
    <motion.li
      className="character-owner-card card-surface"
      ref={measureCard}
      {...cardReveal(reduced, index, 2)}
    >
      {owner.characterHref && (
        <MotionLink
          to={owner.characterHref}
          className="character-role-link"
          {...hoverProps}
        >
          <span className="character-role-copy">
            <span className="character-role-kicker">
              <small>Карточка роли</small>
              {owner.isPrimary && (
                <span className="character-primary-pill">
                  <HugeiconsIcon icon={StarIcon} size={12} aria-hidden="true" />
                  Основная
                </span>
              )}
            </span>
            <strong>{owner.roleName ?? characterName}</strong>
          </span>
          <motion.span className="character-icon-nudge" animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
            <HugeiconsIcon icon={ArrowRight01Icon} size={19} aria-hidden="true" />
          </motion.span>
        </MotionLink>
      )}
      <Link to={owner.href} className="character-player-link">
        <HugeiconsIcon icon={UserCircleIcon} size={17} aria-hidden="true" />
        <span>{owner.name}</span>
      </Link>
    </motion.li>
  );
}

function CanonicalDetails({ character }: { character: CanonicalCharacterDetails }) {
  const reduced = useReducedMotion();
  const birthday = characterBirthday(character);
  const region = knownMetadata(character.region);
  const element = knownMetadata(character.element);
  const gender = knownMetadata(character.gender);
  const gameName = characterGameName(character.game);
  const facts: Array<{ label: string; value: string }> = [
    ...(birthday ? [{ label: 'День рождения', value: birthday }] : []),
    ...(region ? [{ label: 'Регион', value: region.name }] : []),
    ...(element ? [{ label: 'Стихия', value: element.name }] : []),
    ...(gender ? [{ label: 'Пол', value: gender.name }] : []),
    ...(character.rarity != null ? [{ label: 'Редкость', value: `${character.rarity}★` }] : []),
    { label: 'Тип', value: AVAILABILITY_LABELS[character.availability] },
    ...(character.affiliations.length > 0
      ? [{ label: 'Принадлежность', value: character.affiliations.map(item => item.name).join(', ') }]
      : []),
  ];

  return (
    <>
      <header className="character-hero card-surface" ref={measureCard}>
        <motion.div className="character-hero-media" {...detailPortraitReveal(reduced)}>
          <CharacterImage character={character} large priority />
        </motion.div>
        <div className="character-hero-copy">
          <motion.div className="character-kicker-row" {...detailHeroReveal(reduced, 0.04)}>
            <span className="character-eyebrow">Канонический персонаж</span>
            <span className="character-game-pill">
              <GameMark name={gameName} />
              <span>{gameName}</span>
            </span>
          </motion.div>
          <motion.h1 {...detailHeroReveal(reduced, 0.08)}>{character.name}</motion.h1>
          {(element || character.rarity != null || character.availability !== 'playable') && (
            <motion.div className="character-attr-row" {...detailHeroReveal(reduced, 0.11)}>
              {element && (
                <span className="character-attr-chip">
                  {element.id !== 'other' && (
                    <CharacterElementIcon game={character.game} element={element} decorative className="character-attr-element" />
                  )}
                  <span>{element.name}</span>
                </span>
              )}
              {character.rarity != null && (
                <span className="character-attr-chip character-attr-rarity">
                  <HugeiconsIcon icon={StarIcon} size={14} aria-hidden="true" />
                  <span>{`${character.rarity}★`}</span>
                </span>
              )}
              {character.availability !== 'playable' && (
                <span className="character-attr-chip character-attr-status">
                  {AVAILABILITY_LABELS[character.availability]}
                </span>
              )}
            </motion.div>
          )}
          <dl className="character-facts-grid">
            {facts.map((fact, index) => (
              <motion.div key={fact.label} className="character-fact" {...detailFactReveal(reduced, index)}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </motion.div>
            ))}
          </dl>
        </div>
      </header>

      <div className="character-detail-content">
        <motion.section aria-labelledby="character-owners-heading" {...detailSectionReveal(reduced)}>
          <div className="character-section-head">
            <h2 id="character-owners-heading">У игроков</h2>
            {character.owners.length > 0 && (
              <span className="character-section-count">{character.owners.length}</span>
            )}
          </div>
          {character.owners.length ? (
            <ul className="character-owner-list">
              {character.owners.map((owner, index) => (
                <CanonicalOwnerCard
                  key={owner.characterId ?? owner.id}
                  owner={owner}
                  characterName={character.name}
                  index={index}
                  reduced={reduced}
                />
              ))}
            </ul>
          ) : (
            <InlineState
              kind="empty"
              compact
              title="Пока никто не выбрал этого персонажа"
              description="Когда участник сообщества привяжет игровую роль, она появится в этом списке."
            />
          )}
        </motion.section>
        <CharacterTags tags={character.tags} />
        <CharacterMedia media={character.media} />
      </div>
    </>
  );
}

function roleBirthday(character: PlayerCharacterCard) {
  const known = characterBirthday(character);
  if (known) return known;
  if (!character.birthDate) return undefined;
  const date = new Date(character.birthDate + 'T00:00:00Z');
  return Number.isNaN(date.getTime()) ? undefined : new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date);
}

function PlayerCardDetails({ character }: { character: PlayerCharacterCard }) {
  const reduced = useReducedMotion();
  const birthday = roleBirthday(character);
  const publicIds = usePublicCharacters(Boolean(character.catalogId && character.gameCode));
  const canonicalId = character.gameCode && character.catalogId && publicIds?.has(character.catalogId)
    ? character.catalogId : undefined;
  const safeWikiUrl = isSafeHref(character.wikiUrl) ? character.wikiUrl : undefined;
  const facts: Array<{ label: string; value: string; icon?: typeof BirthdayCakeIcon }> = [
    ...(character.gameName ? [{ label: 'Игра', value: character.gameName, icon: GameController01Icon }] : []),
    ...(character.position ? [{ label: 'Должность', value: character.position, icon: Briefcase01Icon }] : []),
    ...(birthday ? [{ label: 'День рождения', value: birthday, icon: BirthdayCakeIcon }] : []),
    ...(character.affiliations.length > 0 ? [{ label: 'Принадлежность', value: character.affiliations.join(', '), icon: Layers01Icon }] : []),
  ];

  return (
    <>
      <header className="role-hero card-surface" ref={measureCard}>
        <motion.div className="role-hero-media" {...detailPortraitReveal(reduced)}>
          <CharacterImage character={{ name: character.name, image: character.photo ?? '' }} large rolePhoto priority />
        </motion.div>
        <div className="character-hero-copy">
          <motion.div className="character-kicker-row" {...detailHeroReveal(reduced, 0.04)}>
            <span className="character-eyebrow">Роль участника</span>
            {character.isPrimary && (
              <span className="role-primary-badge">
                <HugeiconsIcon icon={StarIcon} size={13} aria-hidden="true" />
                <span>Основная роль</span>
              </span>
            )}
          </motion.div>
          <motion.h1 {...detailHeroReveal(reduced, 0.08)}>{character.name}</motion.h1>
          <motion.div className="role-owner-row" {...detailHeroReveal(reduced, 0.11)}>
            <Link to={character.owner.href} className="role-owner-pill">
              <HugeiconsIcon icon={UserCircleIcon} size={18} aria-hidden="true" />
              <span className="role-owner-label">Владелец</span>
              <strong>{character.owner.name}</strong>
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden="true" />
            </Link>
          </motion.div>
          {character.description && (
            <motion.p className="role-story" {...detailHeroReveal(reduced, 0.14)}>
              {character.description}
            </motion.p>
          )}
          {facts.length > 0 && (
            <dl className="character-facts-grid">
              {facts.map((fact, index) => (
                <motion.div key={fact.label} className="character-fact" {...detailFactReveal(reduced, index)}>
                  <dt>
                    {fact.icon && <HugeiconsIcon icon={fact.icon} size={14} aria-hidden="true" />}
                    <span>{fact.label}</span>
                  </dt>
                  <dd>{fact.value}</dd>
                </motion.div>
              ))}
            </dl>
          )}
          {(canonicalId || safeWikiUrl) && (
            <motion.div className="role-links-row" {...detailHeroReveal(reduced, 0.2)}>
              {canonicalId && (
                <Link className="character-action character-action-primary" to={'/characters/' + encodeURIComponent(canonicalId)}>
                  <HugeiconsIcon icon={BookOpen01Icon} size={18} aria-hidden="true" />
                  <span>Канонический персонаж</span>
                  <HugeiconsIcon icon={ArrowRight01Icon} size={17} aria-hidden="true" />
                </Link>
              )}
              {safeWikiUrl && (
                <a className="character-action" href={safeWikiUrl} target="_blank" rel="noopener noreferrer">
                  <span>Открыть Wiki</span>
                  <HugeiconsIcon icon={ArrowUpRight01Icon} size={17} aria-hidden="true" />
                </a>
              )}
            </motion.div>
          )}
        </div>
      </header>

      <div className="character-detail-content">
        <CharacterTags tags={character.tags} />
        <CharacterMedia media={character.media ?? []} />
      </div>
    </>
  );
}

type CharacterDetails = CanonicalCharacterDetails | PlayerCharacterCard;

function CharacterDetailPage({ id, canonical }: { id: string; canonical: boolean }) {
  const reduced = useReducedMotion();
  const { hoverProps: backHoverProps, nudgeAnimate: backNudgeAnimate } = useHoverNudge(reduced, -3);
  const { state } = useLocation();
  const [character, setCharacter] = useState<CharacterDetails | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const catalogSearch = typeof state?.catalogSearch === 'string' && state.catalogSearch.startsWith('?') ? state.catalogSearch : '';

  useEffect(() => {
    let active = true;
    setFailed(false);
    setCharacter(undefined);
    const request = canonical ? repository.getCanonicalCharacter(id) : repository.getCharacterCard(id);
    request.then(item => { if (active) setCharacter(item); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [id, canonical, attempt]);

  useEffect(() => {
    document.title = (character?.name ?? (character === null ? 'Персонаж не найден' : 'Персонаж')) + ' — Paimon';
  }, [character]);

  return (
    <main id="main" className="characters-page character-detail-page">
      <MotionLink
        className="character-back"
        to={canonical ? '/characters' + catalogSearch : character && 'owner' in character ? character.owner.href : '/users'}
        initial={reduced ? 'rest' : 'hidden'}
        animate="rest"
        whileTap={reduced ? undefined : 'tap'}
        variants={backButtonVariants}
        transition={backButtonTransition(reduced)}
        {...backHoverProps}
      >
        <motion.span className="character-icon-nudge" animate={backNudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
          <HugeiconsIcon icon={ArrowLeft02Icon} size={19} aria-hidden="true" />
        </motion.span>
        <span>{canonical ? 'Персонажи' : 'Профиль игрока'}</span>
      </MotionLink>
      {failed || character === null || character === undefined
        ? <DetailMessage failed={failed} missing={character === null} onRetry={() => setAttempt(value => value + 1)} />
        : 'owners' in character ? <CanonicalDetails character={character} /> : <PlayerCardDetails character={character} />}
    </main>
  );
}

export function CanonicalCharacterRoute() {
  const { id = '' } = useParams();
  return <CharacterDetailPage key={id} id={id} canonical />;
}

export function CharacterCardRoute() {
  const { id = '' } = useParams();
  return <CharacterDetailPage key={id} id={id} canonical={false} />;
}
