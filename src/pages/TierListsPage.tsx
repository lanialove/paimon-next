import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft02Icon,
  Cancel01Icon,
  Download01Icon,
  Search01Icon,
  UserCircleIcon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import type { TierList, TierListEntry, TierListSummary } from '../data/types';
import { measureCard } from '../components/measureCard';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { AVAILABILITY_LABELS, characterGameName, knownMetadata } from './characterCatalog';
import {
  collectTierListAffiliations,
  collectTierListMetadata,
  filterTierListSummaries,
  groupTierListEntries,
  hasTierListFilters,
  type TierListFilters,
} from './tierlistCatalog';
import { exportTierListAsPng } from './tierlistExport';
import './tierlists.css';

const updatedDate = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const plural = new Intl.PluralRules('ru');

function listsCount(count: number) {
  const form = plural.select(count);
  const noun = form === 'one' ? 'тирлист' : form === 'few' ? 'тирлиста' : 'тирлистов';
  return `${count} ${noun}`;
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
    {Array.from({ length: 6 }, (_, index) => <li key={index} className="tierlist-card card-surface">
      <Skeleton width="45%" height="0.8rem" /><Skeleton width="75%" height="1.6rem" /><Skeleton width="52%" height="0.9rem" />
      <Skeleton height="7rem" /><Skeleton width="100%" height="1rem" />
    </li>)}
  </ul></div>;
}

export function TierListsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<TierListSummary[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const searchId = useId();
  const query = searchParams.get('q') ?? '';
  const game = searchParams.get('game') ?? '';
  const player = searchParams.get('player') ?? '';
  const found = useMemo(() => items ? filterTierListSummaries(items, query, game, player) : undefined, [items, query, game, player]);
  const games = useMemo(() => [...new Set((items ?? []).flatMap(item => item.games))].sort((a, b) => a.localeCompare(b, 'ru')), [items]);
  const owners = useMemo(() => [...new Map((items ?? []).map(item => [item.owner.id, item.owner])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'ru')), [items]);
  const hasFilters = Boolean(query.trim() || game || player);

  useEffect(() => {
    document.title = 'Тирлисты — Paimon';
    let active = true;
    repository.listTierlists().then(value => { if (active) { setItems(value); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);

  function update(key: 'q' | 'game' | 'player', value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next, { replace: true });
  }

  function reset() { setSearchParams({}, { replace: true }); }

  return <main id="main" className="tierlists-page tierlists-catalog">
    <search className="tierlists-controls" aria-label="Поиск и фильтры тирлистов">
      <div className="tierlists-intro"><div><p className="tierlist-eyebrow">Публичные рейтинги</p><h1>Тирлисты</h1><p>Как участники сообщества оценивают персонажей Genshin, HSR и ZZZ</p></div>
        <div className="tierlists-search-field"><HugeiconsIcon icon={Search01Icon} size={21} aria-hidden="true" />
          <label className="sr-only" htmlFor={searchId}>Поиск тирлистов</label>
          <input id={searchId} type="search" value={query} placeholder="Название, автор или игра" autoComplete="off" onChange={event => update('q', event.target.value)} />
          {query && <button type="button" aria-label="Очистить поиск тирлистов" onClick={() => update('q', '')}><HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" /></button>}
        </div>
      </div>
      <div className="tierlists-filters" role="group" aria-label="Фильтры тирлистов">
        <select aria-label="Игра" value={game} disabled={!items} onChange={event => update('game', event.target.value)}><option value="">Все игры</option>{games.map(value => <option key={value}>{value}</option>)}</select>
        <select aria-label="Автор" value={player} disabled={!items} onChange={event => update('player', event.target.value)}><option value="">Все игроки</option>{owners.map(owner => <option key={owner.id} value={owner.id}>{owner.name}</option>)}</select>
        {hasFilters && <button type="button" onClick={reset}>Сбросить</button>}
      </div>
    </search>
    <div className="tierlists-results"><p>{found ? listsCount(found.length) : !failed && <Skeleton width="7rem" height="1.1rem" />}</p></div>
    {failed ? <div className="tierlist-message" role="alert"><h2>Не удалось загрузить тирлисты</h2><button type="button" onClick={() => setAttempt(value => value + 1)}>Повторить</button></div>
      : !found ? <TierListsSkeleton />
      : found.length ? <ul className="tierlist-grid">{found.map(tierlist => <li key={tierlist.id}>
        <article className="tierlist-card card-surface" ref={measureCard}>
          <p className="tierlist-games">{tierlist.games.join(', ')}</p>
          <h2><Link to={tierlist.href || `/tierlists/${tierlist.id}`}>{tierlist.title}</Link></h2>
          <Link to={tierlist.owner.href} className="tierlist-owner"><HugeiconsIcon icon={UserCircleIcon} size={17} aria-hidden="true" />{tierlist.owner.name}</Link>
          <TierListPreview tierlist={tierlist} />
          <footer><span>Обновлён <time dateTime={tierlist.updatedAt}>{updatedDate.format(new Date(tierlist.updatedAt))}</time></span><span title="Расставлено по тирам / всего персонажей">{tierlist.rankedCount}/{tierlist.totalCount}</span></footer>
        </article>
      </li>)}</ul>
      : <div className="tierlist-message"><h2>{hasFilters ? 'Тирлисты не найдены' : 'Публичных тирлистов пока нет'}</h2>{hasFilters && <><p>Попробуйте другой запрос или снимите фильтры.</p><button type="button" onClick={reset}>Показать все</button></>}</div>}
  </main>;
}

function TierCharacterCard({ entry, index }: { entry: TierListEntry; index: number }) {
  const character = entry.character;
  const content = <>
    <span className="tier-character-image">{character
      ? <SmoothImage src={character.image} alt="" width={96} height={96} loading={index < 12 ? 'eager' : 'lazy'} />
      : <span aria-hidden="true">{entry.characterId.slice(0, 1).toUpperCase()}</span>}</span>
    <strong>{character?.name ?? entry.characterId}</strong>
    {character && <span className="tier-character-meta">
      {knownMetadata(character.element) && <span>{character.element.name}</span>}
      {knownMetadata(character.region) && <span>{character.region.name}</span>}
    </span>}
    {character?.availability && character.availability !== 'playable' && <span className="tier-character-availability">{AVAILABILITY_LABELS[character.availability]}</span>}
    {character?.rarity != null && <span className="tier-character-rarity">{character.rarity}★</span>}
  </>;
  return <li>{character
    ? <Link to={'/characters/' + encodeURIComponent(character.id)} className="tier-character" aria-label={`${character.name}, тир ${entry.tier}`}>{content}</Link>
    : <div className="tier-character">{content}</div>}</li>;
}

function TierBoardSkeleton() {
  return <div className="tier-board-skeleton" aria-busy="true"><span className="sr-only" role="status">Загружаем раскладку…</span>
    {Array.from({ length: 3 }, (_, index) => <div key={index}><Skeleton width="5rem" height="2rem" /><span><Skeleton aspectRatio="1" /><Skeleton aspectRatio="1" /><Skeleton aspectRatio="1" /><Skeleton aspectRatio="1" /></span></div>)}
  </div>;
}

function TierListDetailPage({ id }: { id: string }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tierlist, setTierlist] = useState<TierList | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [exportState, setExportState] = useState<'idle' | 'working' | 'success' | 'error'>('idle');
  const filters: TierListFilters = {
    query: searchParams.get('q') ?? '', game: searchParams.get('game') ?? '',
    region: searchParams.get('region') ?? '', element: searchParams.get('element') ?? '',
    gender: searchParams.get('gender') ?? '', affiliation: searchParams.get('affiliation') ?? '',
    availability: searchParams.get('type') ?? '', rarity: searchParams.get('rarity') ?? '',
  };
  const entries = tierlist?.entries ?? [];
  const rows = useMemo(() => tierlist ? groupTierListEntries(tierlist.entries, filters) : [], [tierlist, searchParams]);
  const activeFilters = hasTierListFilters(filters);
  const visibleCount = rows.reduce((sum, row) => sum + row.entries.length, 0);
  const gameOptions = useMemo(() => [...new Set(entries.map(entry => entry.character?.game).filter((value): value is string => !!value))], [entries]);
  const regions = useMemo(() => collectTierListMetadata(entries, 'region'), [entries]);
  const elements = useMemo(() => collectTierListMetadata(entries, 'element'), [entries]);
  const genders = useMemo(() => collectTierListMetadata(entries, 'gender'), [entries]);
  const affiliations = useMemo(() => collectTierListAffiliations(entries), [entries]);
  const rarities = useMemo(() => [...new Set(entries.map(entry => entry.character?.rarity).filter((value): value is number => value != null))].sort(), [entries]);

  useEffect(() => {
    let active = true;
    repository.getTierlist(id).then(value => { if (active) setTierlist(value); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [id, attempt]);

  useEffect(() => { document.title = (tierlist?.title ?? (tierlist === null ? 'Тирлист не найден' : 'Тирлист')) + ' — Paimon'; }, [tierlist]);
  useEffect(() => { setExportState('idle'); }, [searchParams]);

  function update(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next, { replace: true });
  }

  async function exportPng() {
    if (!tierlist || !rows.length) return;
    setExportState('working');
    try { await exportTierListAsPng(tierlist, rows); setExportState('success'); }
    catch { setExportState('error'); }
  }

  return <main id="main" className="tierlists-page tierlist-detail-page">
    <Link className="tierlist-back" to="/tierlists"><HugeiconsIcon icon={ArrowLeft02Icon} size={19} aria-hidden="true" />Все тирлисты</Link>
    {failed ? <div className="tierlist-message" role="alert"><h1>Не удалось загрузить тирлист</h1><button type="button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>Повторить</button></div>
      : tierlist === undefined ? <TierBoardSkeleton />
      : tierlist === null ? <div className="tierlist-message"><h1>Тирлист не найден</h1></div>
      : <>
        <header className="tierlist-detail-header"><div><p className="tierlist-eyebrow">{tierlist.games.join(', ')}</p><h1>{tierlist.title}</h1><p className="tierlist-detail-author">Автор <Link to={tierlist.owner.href}>{tierlist.owner.name}</Link></p><p className="tierlist-updated">Обновлён <time dateTime={tierlist.updatedAt}>{updatedDate.format(new Date(tierlist.updatedAt))}</time></p></div>
          <div className="tierlist-export"><button type="button" onClick={exportPng} disabled={exportState === 'working' || !rows.length}><HugeiconsIcon icon={Download01Icon} size={18} aria-hidden="true" />{exportState === 'working' ? 'Готовим PNG…' : 'Скачать PNG'}</button>
            <span role="status">{exportState === 'success' ? 'PNG сохранён' : exportState === 'error' ? 'Не удалось создать PNG. Попробуйте ещё раз.' : ''}</span>
          </div>
        </header>
        <search className="tier-filter-panel" aria-label="Фильтры персонажей в тирлисте">
          <div className="tier-filter-search"><HugeiconsIcon icon={Search01Icon} size={19} aria-hidden="true" /><input type="search" aria-label="Поиск в тирлисте" placeholder="Имя персонажа" value={filters.query} onChange={event => update('q', event.target.value)} />{filters.query && <button type="button" aria-label="Очистить поиск в тирлисте" onClick={() => update('q', '')}><HugeiconsIcon icon={Cancel01Icon} size={17} /></button>}</div>
          <div className="tier-filter-grid">
            <select aria-label="Игра" value={filters.game} onChange={event => update('game', event.target.value)}><option value="">Все игры</option>{gameOptions.map(value => <option key={value} value={value}>{characterGameName(value)}</option>)}</select>
            <select aria-label="Регион" value={filters.region} onChange={event => update('region', event.target.value)}><option value="">Все регионы</option>{regions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            <select aria-label="Стихия" value={filters.element} onChange={event => update('element', event.target.value)}><option value="">Все стихии</option>{elements.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            <select aria-label="Пол" value={filters.gender} onChange={event => update('gender', event.target.value)}><option value="">Любой пол</option>{genders.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            <select aria-label="Фракция" value={filters.affiliation} onChange={event => update('affiliation', event.target.value)}><option value="">Все фракции</option>{affiliations.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            <select aria-label="Тип персонажа" value={filters.availability} onChange={event => update('type', event.target.value)}><option value="">Все типы</option>{Object.entries(AVAILABILITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            <select aria-label="Редкость" value={filters.rarity} onChange={event => update('rarity', event.target.value)}><option value="">Любая редкость</option>{rarities.map(value => <option key={value} value={value}>{value}★</option>)}</select>
            {activeFilters && <button type="button" className="tier-filter-reset" onClick={() => setSearchParams({}, { replace: true })}>Сбросить</button>}
          </div>
          <p className="tier-filter-count" role="status">{activeFilters ? `Показано: ${visibleCount}` : `${tierlist.rankedCount} расставлено`}</p>
        </search>
        {visibleCount ? <div className="tier-board">{rows.map(row => <section className="tier-row" data-tier={row.tier} key={row.tier}>
          <header><h2>{row.tier}</h2><span>{activeFilters ? `${row.entries.length}/${row.total}` : row.total}</span></header>
          <div className="tier-row-content">{tierlist.tierDescriptions[row.tier] && <p className="tier-description">{tierlist.tierDescriptions[row.tier]}</p>}<ul className="tier-characters">{row.entries.map((entry, index) => <TierCharacterCard key={entry.characterId} entry={entry} index={index} />)}</ul></div>
        </section>)}</div>
          : <div className="tierlist-message tierlist-filter-empty"><h2>{activeFilters ? 'По выбранным фильтрам никого не найдено' : 'Пока никто не расставлен'}</h2>{activeFilters && <button type="button" onClick={() => setSearchParams({}, { replace: true })}>Сбросить фильтры</button>}</div>}
      </>}
  </main>;
}

export function TierListRoute() {
  const { id = '' } = useParams();
  return <TierListDetailPage key={id} id={id} />;
}
