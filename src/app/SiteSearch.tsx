import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { allEntries, homeEntry, navHref } from './navigation';
import { botCommandCategories, commandHref } from '../data/botCommands';
import { repository } from '../data/repository';

type Result = { href: string; title: string; group: string; terms: string };
const sections: Result[] = [homeEntry, ...allEntries].flatMap(entry => {
  const href = navHref(entry);
  return href ? [{ href, title: entry.label, group: 'Разделы', terms: entry.description }] : [];
});

export function SiteSearch({ close }: { close: () => void }) {
  const reduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const [records, setRecords] = useState(sections);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      repository.listMedia({sort:'newest'}), repository.listNews(), repository.listPlayers(), repository.listBotCommands(),
    ]).then(([media, news, players, commands]) => {
      const results = new Map(sections.map(entry => [entry.href, entry]));
      for (const item of media.status === 'fulfilled' ? media.value : []) {
        const href = '/media/' + item.id;
        results.set(href, {href, title: item.alt, group: 'Галерея', terms: item.tags.join(' ') + ' ' + (item.author?.name ?? '')});
        for (const tag of item.tags) {
          const href = '/media?tag=' + encodeURIComponent(tag);
          results.set(href, {href, title: '#' + tag, group: 'Теги', terms: tag});
        }
        if (item.author) {
          const {href, name} = item.author;
          results.set(href, {href, title:name, group:'Игроки', terms:name});
        }
      }
      for (const post of news.status === 'fulfilled' ? news.value : []) {
        if (post.href) results.set(post.href, {href:post.href, title:post.title, group:'Новости', terms:post.description});
      }
      for (const player of players.status === 'fulfilled' ? players.value : []) {
        const href = '/users/' + player.slug;
        results.set(href, {href, title:player.name, group:'Игроки', terms:player.role ?? ''});
      }
      for (const command of commands.status === 'fulfilled' ? commands.value : []) {
        const href = commandHref(command);
        const category = botCommandCategories.find(entry => entry.id === command.category)?.label ?? '';
        results.set(href, {
          href,
          title: command.arguments ? command.name + ' ' + command.arguments : command.name,
          group: 'Команды',
          terms: [command.title, command.description, command.arguments ?? '', category].join(' '),
        });
      }
      if (active) {
        setRecords([...results.values()]);
        setFailed([media, news, players, commands].some(response => response.status === 'rejected'));
      }
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) close(); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [close]);

  const term = query.trim().replace(/^@/, '').toLocaleLowerCase('ru');
  const found = records.filter(item => (item.title + ' ' + item.terms).toLocaleLowerCase('ru').includes(term));
  const groups = [...new Set(found.map(item => item.group))];
  return <div className="site-search" role="search" ref={root} data-search-open onKeyDown={e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  }}>
    <motion.div layoutId="search-pill" className="search-field island">
      <HugeiconsIcon icon={Search01Icon} size={18} aria-hidden="true" /><input autoFocus type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Поиск по сайту" placeholder="Поиск по сайту" />
      <button type="button" aria-label="Закрыть поиск" onClick={close}><HugeiconsIcon icon={Cancel01Icon} size={17} aria-hidden="true" /></button>
    </motion.div>
    <motion.div className="results-pane surface-panel" initial={reduced ? false : {opacity:0, y:-6}} animate={{opacity:1, y:0}}>
      {failed && <p role="status">Не все результаты удалось загрузить.</p>}
      {found.length === 0 && <p role="status">Ничего не нашлось</p>}
      {(term ? groups : ['Разделы']).map(group => <section key={group}><h2>{group}</h2>
        {found.filter(item => item.group === group).map(item => item.href.startsWith('/') ?
          <Link key={item.href} to={item.href} onClick={close}>{item.title}</Link> :
          <a key={item.href} href={item.href}>{item.title}</a>)}</section>)}
    </motion.div>
  </div>;
}

