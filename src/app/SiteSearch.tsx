import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Skeleton } from '../components/Skeleton';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { allEntries, homeEntry, navHref } from './navigation';
import { botCommandCategories, botCommands, commandHref } from '../data/botCommands';
import { repository } from '../data/repository';
import type { SearchResponse } from '../data/types';
import { scheduleSearch } from './scheduleSearch';
import { isExternalHref, safeExternalHref } from '../utils/safe';

type Result = { href: string; title: string; subtitle?: string; group: string; terms: string };

const sections: Result[] = [homeEntry, ...allEntries].flatMap(entry => {
  const href = navHref(entry);
  return href ? [{ href, title: entry.label, subtitle: entry.description, group: 'Разделы', terms: entry.description }] : [];
});

const commands: Result[] = botCommands.map(command => {
  const category = botCommandCategories.find(entry => entry.id === command.category)?.label ?? '';
  return {
    href: commandHref(command),
    title: command.arguments ? command.name + ' ' + command.arguments : command.name,
    subtitle: command.title,
    group: 'Команды',
    terms: [command.title, command.description, command.arguments ?? '', category].join(' '),
  };
});

const groupLabels: Record<string, string> = {
  media: 'Материалы',
  players: 'Игроки',
  player: 'Игроки',
  characters: 'Персонажи',
  tags: 'Теги',
  news: 'Новости',
  tierlists: 'Тирлисты',
};

function remoteResults(response: SearchResponse): Result[] {
  return Object.entries(response.groups).flatMap(([group, entries]) => entries.map(item => ({
    href: item.kind === 'news' || group === 'news' ? '/news/' + encodeURIComponent(item.id)
      : item.kind === 'tierlist' ? '/tierlists/' + encodeURIComponent(item.id)
      : item.kind === 'character' ? '/character-cards/' + encodeURIComponent(item.id) : item.href,
    title: item.title,
    subtitle: item.subtitle ?? undefined,
    group: groupLabels[group] ?? group,
    terms: [item.title, item.subtitle ?? ''].join(' '),
  })));
}

function matches(item: Result, term: string) {
  return (item.title + ' ' + item.terms).toLocaleLowerCase('ru').includes(term);
}

export function SiteSearch({ close }: { close: (restoreFocus?: boolean) => void }) {
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState<{ term: string; items: Result[] }>({ term: '', items: [] });
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState('Все');
  const [retry, setRetry] = useState(0);
  const [history, setHistory] = useState<string[]>(() => {
    try { const saved: unknown = JSON.parse(localStorage.getItem('paimon-search-history') ?? '[]'); return Array.isArray(saved) ? saved.filter((value): value is string => typeof value === 'string').slice(0, 5) : []; } catch { return []; }
  });
  function remember() {
    const value = query.trim();
    if (!value) return;
    const next = [value, ...history.filter(item => item.toLocaleLowerCase('ru') !== value.toLocaleLowerCase('ru'))].slice(0, 5);
    setHistory(next);
    try { localStorage.setItem('paimon-search-history', JSON.stringify(next)); } catch { /* storage is optional */ }
  }

  const term = query.trim().replace(/^@/, '').toLocaleLowerCase('ru');

  useEffect(() => {
    setRemote({ term: '', items: [] });
    setSearchState(term.length >= 2 ? 'loading' : 'idle');
    return scheduleSearch(term, repository.search, response => {
      const responseTerm = response.query.trim().replace(/^@/, '').toLocaleLowerCase('ru');
      if (responseTerm === term) setRemote({ term, items: remoteResults(response) });
      setSearchState('ready');
    }, () => setSearchState('error'));
  }, [term, retry]);

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [close]);

  const localSections = useMemo(
    () => (term ? sections.filter(item => matches(item, term)) : sections),
    [term],
  );
  const localCommands = useMemo(
    () => (term ? commands.filter(item => matches(item, term)) : []),
    [term],
  );
  const allVisible = useMemo(
    () => (term ? [...localSections, ...(remote.term === term ? remote.items : []), ...localCommands] : localSections),
    [term, localSections, remote, localCommands],
  );
  const filters = useMemo(
    () => ['Все', ...new Set(allVisible.map(item => item.group))],
    [allVisible],
  );
  const visible = useMemo(
    () => (filter === 'Все' ? allVisible : allVisible.filter(item => item.group === filter)),
    [filter, allVisible],
  );
  const groups = useMemo(
    () => [...new Set(visible.map(item => item.group))],
    [visible],
  );
  const searching = term.length >= 2 && searchState === 'loading';

  function updateQuery(value: string) { setFilter('Все'); setQuery(value); }
  return <div ref={root} className="site-search" role="search" data-search-open onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
      if (event.key === 'ArrowDown' && event.target === input.current) {
        const first = event.currentTarget.querySelector<HTMLElement>('.search-recent-list button, .results-pane a');
        if (first) { event.preventDefault(); first.focus(); }
      }
      if (event.key === 'Enter' && event.target === input.current && term) {
        remember();
        const first = event.currentTarget.querySelector<HTMLAnchorElement>('.results-pane a');
        if (first) { event.preventDefault(); first.click(); }
      }
    }}>
      <div className="search-field nav-glass">
        <HugeiconsIcon icon={Search01Icon} size={20} aria-hidden="true" />
        <input ref={input} autoFocus type="search" value={query} onChange={event => updateQuery(event.target.value)} aria-label="Поиск по сайту" placeholder="Поиск по сайту" />
        {query && <button type="button" aria-label="Очистить запрос" onClick={() => { updateQuery(''); input.current?.focus(); }}><HugeiconsIcon icon={Cancel01Icon} size={17} aria-hidden="true" /></button>}
        <button type="button" className="search-close" aria-label="Закрыть поиск" onClick={() => close()}><HugeiconsIcon icon={Cancel01Icon} size={17} aria-hidden="true" /></button>
      </div>
      <div className="results-pane surface-panel">
        {!term && history.length > 0 && <section className="search-recent"><div className="search-recent-heading"><h2>Недавние запросы</h2><button type="button" onClick={() => { setHistory([]); try { localStorage.removeItem('paimon-search-history'); } catch { /* storage is optional */ } }}>Очистить историю</button></div><div className="search-recent-list">{history.map(value => <button key={value} type="button" onClick={() => { updateQuery(value); input.current?.focus(); }}>{value}</button>)}</div></section>}
        {!term && <h2 className="search-quick-heading">Быстрые переходы</h2>}
        {term && filters.length > 1 && <div className="search-filters" aria-label="Тип результатов">{filters.map(name => <button type="button" key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}</div>}
        {searchState === 'error' && <p className="search-status" role="status">Поиск по материалам временно недоступен. <button type="button" onClick={() => setRetry(value => value + 1)}>Попробовать снова</button></p>}
        {searching && <div className="search-loading" role="status"><span className="sr-only">Ищем</span><Skeleton width="45%" height="1rem" /><Skeleton width="80%" height="2rem" /><Skeleton width="65%" height="2rem" /></div>}
        {!searching && !visible.length && term && searchState !== 'error' && <p className="search-status" role="status">Ничего не нашлось. Попробуйте другой запрос.</p>}
        {groups.map(group => <section key={group}><h2>{group}</h2>
          {visible.filter(item => item.group === group).map(item => {
            if (item.href.startsWith('/') && !item.href.startsWith('//')) {
              return <Link key={item.group + item.href} to={item.href} onClick={() => { remember(); close(false); }}><span>{item.title}</span>{item.subtitle && <small>{item.subtitle}</small>}</Link>;
            }
            const safeHref = safeExternalHref(item.href);
            if (!safeHref) return null;
            return <a key={item.group + item.href} href={safeHref} target={isExternalHref(safeHref) ? '_blank' : undefined} rel={isExternalHref(safeHref) ? 'noopener noreferrer' : undefined} onClick={() => { remember(); close(false); }}><span>{item.title}</span>{item.subtitle && <small>{item.subtitle}</small>}</a>;
          })}
        </section>)}
      </div>
    </div>;
}
