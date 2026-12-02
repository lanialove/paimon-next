import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { allEntries, homeEntry, navHref } from './navigation';
import { botCommandCategories, botCommands, commandHref } from '../data/botCommands';
import { repository } from '../data/repository';
import type { SearchResponse } from '../data/types';

type Result = { href: string; title: string; subtitle?: string; group: string; terms: string };

const sections: Result[] = [homeEntry, ...allEntries].flatMap(entry => {
  const href = navHref(entry);
  return href ? [{ href, title: entry.label, group: 'Разделы', terms: entry.description }] : [];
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
    href: item.kind === 'news' || group === 'news' ? '/news/' + encodeURIComponent(item.id) : item.href,
    title: item.title,
    subtitle: item.subtitle ?? undefined,
    group: groupLabels[group] ?? group,
    terms: [item.title, item.subtitle ?? ''].join(' '),
  })));
}

function matches(item: Result, term: string) {
  return (item.title + ' ' + item.terms).toLocaleLowerCase('ru').includes(term);
}

export function SiteSearch({ close }: { close: () => void }) {
  const reduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState<Result[]>([]);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const root = useRef<HTMLDivElement>(null);

  const term = query.trim().replace(/^@/, '').toLocaleLowerCase('ru');

  useEffect(() => {
    let active = true;
    setRemote([]);
    setSearchState(term.length >= 2 ? 'loading' : 'idle');
    if (term.length < 2) return () => { active = false; };

    const timer = window.setTimeout(() => {
      repository.search(term).then(response => {
        if (!active) return;
        const responseTerm = response.query.trim().replace(/^@/, '').toLocaleLowerCase('ru');
        if (responseTerm !== term) {
          setSearchState('ready');
          return;
        }
        setRemote(remoteResults(response));
        setSearchState('ready');
      }).catch(() => {
        if (active) setSearchState('error');
      });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [term]);

  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) close(); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [close]);

  const localSections = term ? sections.filter(item => matches(item, term)) : sections;
  const localCommands = term ? commands.filter(item => matches(item, term)) : [];
  const visibleSections = searchState === 'error' ? sections : localSections;
  const visible = term ? [...visibleSections, ...remote, ...localCommands] : visibleSections;
  const groups = [...new Set(visible.map(item => item.group))];
  const searching = term.length >= 2 && searchState === 'loading';
  const hasResults = visible.length > 0;

  return <div className="site-search" role="search" ref={root} data-search-open onKeyDown={e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  }}>
    <motion.div layoutId="search-pill" className="search-field island">
      <HugeiconsIcon icon={Search01Icon} size={18} aria-hidden="true" /><input autoFocus type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label="Поиск по сайту" placeholder="Поиск по сайту" />
      <button type="button" aria-label="Закрыть поиск" onClick={close}><HugeiconsIcon icon={Cancel01Icon} size={17} aria-hidden="true" /></button>
    </motion.div>
    <motion.div className="results-pane surface-panel" initial={reduced ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
      {searchState === 'error' && <p className="search-status" role="status">Поиск по материалам временно недоступен.</p>}
      {searching && <p className="search-status" role="status">Ищем…</p>}
      {!searching && !hasResults && term && searchState !== 'error' && <p className="search-status" role="status">Ничего не нашлось</p>}
      {groups.map(group => <section key={group}><h2>{group}</h2>
        {visible.filter(item => item.group === group).map(item => item.href.startsWith('/') ?
          <Link key={item.group + item.href} to={item.href} onClick={close}><span>{item.title}</span>{item.subtitle && <small>{item.subtitle}</small>}</Link> :
          <a key={item.group + item.href} href={item.href} onClick={close}><span>{item.title}</span>{item.subtitle && <small>{item.subtitle}</small>}</a>)}
      </section>)}
    </motion.div>
  </div>;
}
