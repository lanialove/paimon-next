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
  Search01Icon,
  UserCircleIcon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import type {
  CanonicalCharacter,
  CanonicalCharacterDetails,
  CharacterTag,
  MediaItem,
  PlayerCharacterCard,
} from '../data/types';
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
  selectCanonicalCharacters,
  knownMetadata,
} from './characterCatalog';
import { GameMark } from './CalendarGameMark';
import './characters.css';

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

export function CharactersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { search } = useLocation();
  const [characters, setCharacters] = useState<CanonicalCharacter[]>();
  const [linkedIds, setLinkedIds] = useState<ReadonlySet<string>>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const searchId = useId();

  const filters = {
    query: searchParams.get('q') ?? '',
    game: searchParams.get('game') ?? '',
    availability: searchParams.get('type') ?? '',
    region: searchParams.get('region') ?? '',
    element: searchParams.get('element') ?? '',
  };
  const onlyLinked = searchParams.get('linked') === '1';
  const showAll = !onlyLinked;
  const found = useMemo(
    () => characters && linkedIds ? selectCanonicalCharacters(characters, filters, linkedIds, showAll) : undefined,
    [characters, linkedIds, searchParams],
  );
  const fullCatalogMatches = useMemo(
    () => characters && onlyLinked ? filterCanonicalCharacters(characters, filters).length : 0,
    [characters, onlyLinked, searchParams],
  );
  const games = useMemo(() => groupCanonicalCharacters(characters ?? []).map(section => section.game), [characters]);
  const sections = useMemo(() => found ? groupCanonicalCharacters(found) : [], [found]);
  const regions = useMemo(() => collectCharacterMetadata(characters ?? [], 'region'), [characters]);
  const elements = useMemo(() => collectCharacterMetadata(characters ?? [], 'element'), [characters]);
  const hasFilters = Boolean(filters.query.trim() || filters.game || filters.availability || filters.region || filters.element);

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

  function update(key: 'q' | 'game' | 'type' | 'region' | 'element' | 'linked', value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  }

  function reset() {
    const next = new URLSearchParams(searchParams);
    for (const key of ['q', 'game', 'type', 'region', 'element']) next.delete(key);
    setSearchParams(next, { replace: true });
    input.current?.focus();
  }

  return (
    <main id="main" className="characters-page canonical-catalog">
      <search className="canonical-controls" aria-label="Поиск и фильтры персонажей">
        <div className="canonical-intro">
          <div><h1>Персонажи</h1><p>Общий каталог героев, их дни рождения и связи с игроками</p></div>
          <div className="canonical-search-field">
            <HugeiconsIcon icon={Search01Icon} size={21} aria-hidden="true" />
            <label htmlFor={searchId} className="sr-only">Поиск персонажей</label>
            <input id={searchId} ref={input} type="search" value={filters.query} placeholder="Имя, игра или фракция"
              autoComplete="off" spellCheck={false} onChange={event => update('q', event.target.value)} />
            {filters.query && <button type="button" aria-label="Очистить поиск персонажей" onClick={() => update('q', '')}>
              <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
            </button>}
          </div>
        </div>
        <div className="canonical-game-picker" role="group" aria-label="Раздел по игре">
          <button type="button" className={'calendar-game-choice' + (!filters.game ? ' is-selected' : '')} aria-pressed={!filters.game} disabled={!found} onClick={() => update('game', '')}>Все игры</button>
          {games.map(game => <button key={game} type="button" className={'calendar-game-choice' + (filters.game === game ? ' is-selected' : '')}
            aria-pressed={filters.game === game} disabled={!found} onClick={() => update('game', game)}>
            <GameMark name={characterGameName(game)} /><span>{characterGameName(game)}</span>
          </button>)}
        </div>
        <div className="canonical-filters" role="group" aria-label="Фильтры персонажей">
          <button type="button" className="canonical-show-all" aria-pressed={onlyLinked} disabled={!found} onClick={() => update('linked', onlyLinked ? '' : '1')}>
            Только привязанные
          </button>
          <label><span className="sr-only">Тип персонажа</span><select aria-label="Тип персонажа" value={filters.availability} disabled={!characters} onChange={event => update('type', event.target.value)}>
            <option value="">Все типы</option>{Object.entries(AVAILABILITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label><span className="sr-only">Регион</span><select aria-label="Регион" value={filters.region} disabled={!characters} onChange={event => update('region', event.target.value)}>
            <option value="">Все регионы</option>{regions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label><span className="sr-only">Стихия</span><select aria-label="Стихия" value={filters.element} disabled={!characters} onChange={event => update('element', event.target.value)}>
            <option value="">Все стихии</option>{elements.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          {hasFilters && <button type="button" className="canonical-reset" onClick={reset}>Сбросить</button>}
        </div>
      </search>

      <div className="canonical-results-bar">
        <p>{found ? charactersCount(found.length) : !failed && <Skeleton width="8rem" height="1.1rem" />}</p>
        {found && <span>{onlyLinked ? 'Только привязанные к игрокам' : 'Полный каталог, привязанные первыми'}</span>}
      </div>

      {failed ? <PageState kind="error" heading="h2" onRetry={() => setAttempt(value => value + 1)} />
        : !found ? <CatalogSkeleton />
        : found.length ? <div className="canonical-sections">{sections.map(section => <section key={section.game} aria-labelledby={'canonical-game-' + section.game}>
          <header className="canonical-game-heading"><GameMark name={characterGameName(section.game)} /><h2 id={'canonical-game-' + section.game}>{characterGameName(section.game)}</h2><span>{charactersCount(section.characters.length)}</span></header>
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
            {hasFilters && <button type="button" onClick={reset}>Сбросить фильтры</button>}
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
