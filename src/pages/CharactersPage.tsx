import { PageState } from '../components/PageState';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft02Icon,
  ArrowRight01Icon,
  BookOpen01Icon,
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
  AVAILABILITY_LABELS,
  characterBirthday,
  characterGameName,
  collectCharacterMetadata,
  filterCanonicalCharacters,
  groupCanonicalCharacters,
  normalizeCharacterSort,
  selectCanonicalCharacters,
  knownMetadata,
  type CharacterSort,
} from './characterCatalog';
import { GameMark } from './CalendarGameMark';
import './characters.css';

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

function CharacterImage({ character, large = false, eager = false, priority = false }: {
  character: Pick<CanonicalCharacter, 'name' | 'image'>;
  large?: boolean;
  eager?: boolean;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={large ? 'canonical-detail-image' : 'canonical-card-image'}>
      {character.image && !failed
        ? <SmoothImage src={character.image} alt={character.name} width={large ? 560 : 320} height={large ? 560 : 320}
          loading={eager || priority ? 'eager' : 'lazy'} priority={priority} onError={() => setFailed(true)} />
        : <span className="canonical-image-fallback" aria-hidden="true">{Array.from(character.name)[0]?.toLocaleUpperCase('ru')}</span>}
    </span>
  );
}

function CharacterTags({ tags }: { tags: CharacterTag[] }) {
  if (!tags.length) return null;
  return (
    <section className="character-tags-section" aria-labelledby="character-tags-heading">
      <h2 id="character-tags-heading">Теги</h2>
      <div className="character-tags">
        {tags.map(tag => <Link key={tag.id} to={'/media?tag=' + encodeURIComponent(tag.name)}>#{tag.name}</Link>)}
      </div>
    </section>
  );
}

function CharacterMedia({ media }: { media: MediaItem[] }) {
  if (!media.length) return null;
  return (
    <section className="character-media-section" aria-labelledby="character-media-heading">
      <h2 id="character-media-heading">Материалы в галерее</h2>
      <ul className="character-media-grid">
        {media.map((item, index) => (
          <li key={item.id}>
            <Link to={'/media/' + encodeURIComponent(item.id)} className="character-media-card card-surface" ref={measureCard}>
              <span className="character-media-preview"><MediaPreview item={item} decorative eager={index < 4} /></span>
              <span>{item.alt}<HugeiconsIcon icon={ArrowRight01Icon} size={18} aria-hidden="true" /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CatalogSkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">Загружаем персонажей…</span>
      <ul className="canonical-grid" aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => <li key={index} className="canonical-card card-surface">
          <Skeleton aspectRatio="1" />
          <span className="canonical-card-copy"><Skeleton width="68%" height="1.25rem" /><Skeleton width="48%" height="0.85rem" /></span>
        </li>)}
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
  const [searchParams, setSearchParams] = useSearchParams();
  const { search } = useLocation();
  const [characters, setCharacters] = useState<CanonicalCharacter[]>();
  const [linkedIds, setLinkedIds] = useState<ReadonlySet<string>>();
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
  const found = useMemo(
    () => characters && linkedIds ? selectCanonicalCharacters(characters, filters, linkedIds, showAll, sortFilter) : undefined,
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
    Promise.all([repository.listCanonicalCharacters(), repository.listPlayers()]).then(([items, players]) => {
      if (active) {
        setCharacters(items);
        setLinkedIds(new Set(players.flatMap(player => player.characters.map(character => character.catalogId)
          .filter((id): id is string => Boolean(id)))));
        setFailed(false);
      }
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [attempt]);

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
      : ['game', 'type', 'region', 'element', 'linked'];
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
        <form className="canonical-search-form" onSubmit={event => event.preventDefault()}>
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
            {filters.query && (
              <button
                type="button"
                aria-label="Очистить поиск персонажей"
                onClick={() => {
                  update('q', '');
                  input.current?.focus();
                }}
              >
                <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        </form>
        <div className="canonical-filters" role="group" aria-label="Фильтры и сортировка">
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
            <button
              type="button"
              className="catalog-picker"
              data-active={onlyLinked || undefined}
              aria-pressed={onlyLinked}
              disabled={!found}
              onClick={() => update('linked', onlyLinked ? '' : '1')}
            >
              <HugeiconsIcon icon={UserStar01Icon} size={17} aria-hidden="true" />
              <span>Только привязанные</span>
            </button>
            {hasResettableState && (
              <button type="button" className="canonical-reset" onClick={resetAll}>
                <HugeiconsIcon icon={FilterResetIcon} size={17} aria-hidden="true" />
                <span>Сбросить</span>
              </button>
            )}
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
        </div>
      </search>

      <hr className="canonical-divider" aria-hidden="true" />

      {failed ? <PageState kind="error" heading="h2" onRetry={() => setAttempt(value => value + 1)} />
        : !found ? <CatalogSkeleton />
        : found.length ? <div className="canonical-sections">{sections.map(section => <section key={section.game} aria-labelledby={'canonical-game-' + section.game}>
          <header className="canonical-game-heading"><GameMark name={characterGameName(section.game)} /><h2 id={'canonical-game-' + section.game}>{characterGameName(section.game)}</h2></header>
          <ul className="canonical-grid">
            {section.characters.map((character, index) => {
              const birthday = characterBirthday(character);
              return <li key={character.id}>
                <Link to={'/characters/' + encodeURIComponent(character.id)} state={{ catalogSearch: search }}
                  className="canonical-card card-surface" ref={measureCard}>
                  <CharacterImage character={character} eager={index < 8} priority={index === 0 && section === sections[0]} />
                  <span className="canonical-card-copy">
                    <strong>{character.name}</strong>
                    <span>{characterGameName(character.game)}</span>
                    <span className="canonical-card-meta">
                      {character.availability !== 'playable' && <span className="canonical-badge">{AVAILABILITY_LABELS[character.availability]}</span>}
                      {birthday && <span><HugeiconsIcon icon={Calendar03Icon} size={14} aria-hidden="true" />{birthday}</span>}
                    </span>
                  </span>
                </Link>
              </li>;
            })}
          </ul>
        </section>)}</div> : <div className="canonical-message">
          <h2>{onlyLinked ? 'Нет привязанных персонажей' : 'Персонажи не найдены'}</h2>
          <p>{onlyLinked
            ? fullCatalogMatches > 0
              ? `В полном каталоге есть ${charactersCount(fullCatalogMatches)}, но они пока не привязаны к игрокам.`
              : hasFilters ? 'По этим фильтрам среди привязанных никого нет.' : 'Можно открыть полный игровой каталог.'
            : 'Попробуйте изменить запрос или снять фильтры.'}</p>
          <div className="canonical-message-actions">
            {onlyLinked && <button type="button" onClick={() => update('linked', '')}>Показать всех персонажей</button>}
            {hasFilters && <button type="button" onClick={() => resetFilters(true)}>Сбросить фильтры</button>}
          </div>
        </div>}
    </main>
  );
}

function DetailSkeleton() {
  return (
    <div className="character-detail-skeleton" aria-busy="true">
      <span className="sr-only" role="status">Загружаем персонажа…</span>
      <div className="character-detail-hero" aria-hidden="true">
        <Skeleton aspectRatio="1" />
        <div><Skeleton width="65%" height="3.5rem" /><Skeleton width="45%" height="1rem" /><Skeleton width="100%" height="8rem" /></div>
      </div>
    </div>
  );
}

function DetailMessage({ failed, missing }: { failed: boolean; missing: boolean }) {
  if (failed) return <PageState kind="error" />;
  if (missing) return <PageState kind="missing" destination={{ to: "/characters", label: "К персонажам" }} />;
  return <DetailSkeleton />;
}

function CanonicalDetails({ character }: { character: CanonicalCharacterDetails }) {
  const birthday = characterBirthday(character);
  const region = knownMetadata(character.region);
  const element = knownMetadata(character.element);
  const gender = knownMetadata(character.gender);
  return (
    <>
      <header className="character-detail-hero">
        <CharacterImage character={character} large priority />
        <div className="character-detail-copy">
          <p className="character-eyebrow">Канонический персонаж</p>
          <h1>{character.name}</h1>
          <p className="character-game-name">{characterGameName(character.game)}</p>
          <dl className="character-facts">
            {birthday && <div><dt>День рождения</dt><dd>{birthday}</dd></div>}
            {region && <div><dt>Регион</dt><dd>{region.name}</dd></div>}
            {element && <div><dt>Стихия</dt><dd>{element.name}</dd></div>}
            {gender && <div><dt>Пол</dt><dd>{gender.name}</dd></div>}
            {character.rarity != null && <div><dt>Редкость</dt><dd>{character.rarity}★</dd></div>}
            <div><dt>Тип</dt><dd>{AVAILABILITY_LABELS[character.availability]}</dd></div>
            {character.affiliations.length > 0 && <div><dt>Принадлежность</dt><dd>{character.affiliations.map(item => item.name).join(', ')}</dd></div>}
          </dl>
        </div>
      </header>
      <div className="character-detail-content">
        <section aria-labelledby="character-owners-heading">
          <h2 id="character-owners-heading">У игроков</h2>
          {character.owners.length ? <ul className="character-owner-list">
            {character.owners.map(owner => <li key={owner.characterId ?? owner.id} className="character-owner-card card-surface" ref={measureCard}>
              {owner.characterHref && <Link to={owner.characterHref} className="character-role-link">
                <span><small>Карточка игрока{owner.isPrimary ? ' — основная' : ''}</small><strong>{owner.roleName ?? character.name}</strong></span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={19} aria-hidden="true" />
              </Link>}
              <Link to={owner.href} className="character-player-link"><HugeiconsIcon icon={UserCircleIcon} size={17} aria-hidden="true" />{owner.name}</Link>
            </li>)}
          </ul> : <p className="character-muted">Пока ни один игрок не выбрал этого персонажа.</p>}
        </section>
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
  const birthday = roleBirthday(character);
  return (
    <>
      <header className="character-detail-hero">
        <CharacterImage character={{ name: character.name, image: character.photo ?? '' }} large priority />
        <div className="character-detail-copy">
          <p className="character-eyebrow">Карточка игрока</p>
          <h1>{character.name}</h1>
          <Link to={character.owner.href} className="character-owner-inline"><HugeiconsIcon icon={UserCircleIcon} size={19} aria-hidden="true" />{character.owner.name}</Link>
          {character.description && <p className="character-description">{character.description}</p>}
          <dl className="character-facts">
            {character.gameName && <div><dt>Игра</dt><dd>{character.gameName}</dd></div>}
            {birthday && <div><dt>День рождения</dt><dd>{birthday}</dd></div>}
            {character.position && <div><dt>Должность</dt><dd>{character.position}</dd></div>}
            {character.affiliations.length > 0 && <div><dt>Принадлежность</dt><dd>{character.affiliations.join(', ')}</dd></div>}
          </dl>
          <div className="character-detail-actions">
            {character.catalogId && character.gameCode && <Link className="character-action" to={'/characters/' + encodeURIComponent(character.catalogId)}>
              <HugeiconsIcon icon={BookOpen01Icon} size={18} aria-hidden="true" />Канонический персонаж
            </Link>}
            {character.wikiUrl && <a className="character-action" href={character.wikiUrl} target="_blank" rel="noreferrer">Открыть Wiki<HugeiconsIcon icon={ArrowRight01Icon} size={17} aria-hidden="true" /></a>}
          </div>
        </div>
      </header>
      <div className="character-detail-content"><CharacterTags tags={character.tags} /><CharacterMedia media={character.media ?? []} /></div>
    </>
  );
}

type CharacterDetails = CanonicalCharacterDetails | PlayerCharacterCard;

function CharacterDetailPage({ id, canonical }: { id: string; canonical: boolean }) {
  const { state } = useLocation();
  const [character, setCharacter] = useState<CharacterDetails | null>();
  const [failed, setFailed] = useState(false);
  const catalogSearch = typeof state?.catalogSearch === 'string' && state.catalogSearch.startsWith('?') ? state.catalogSearch : '';

  useEffect(() => {
    let active = true;
    const request = canonical ? repository.getCanonicalCharacter(id) : repository.getCharacterCard(id);
    request.then(item => { if (active) setCharacter(item); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [id, canonical]);

  useEffect(() => {
    document.title = (character?.name ?? (character === null ? 'Персонаж не найден' : 'Персонаж')) + ' — Paimon';
  }, [character]);

  return (
    <main id="main" className="characters-page character-detail-page">
      <Link className="character-back" to={canonical ? '/characters' + catalogSearch : character && 'owner' in character ? character.owner.href : '/users'}>
        <HugeiconsIcon icon={ArrowLeft02Icon} size={19} aria-hidden="true" />{canonical ? 'Персонажи' : 'Профиль игрока'}
      </Link>
      {failed || character === null || character === undefined
        ? <DetailMessage failed={failed} missing={character === null} />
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
