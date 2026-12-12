import { loadNewsPreview } from './newsPreviews';
import { useNewsReturn } from './newsReturn';
import { PageState } from '../components/PageState';
import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  cardReveal,
  emptyStateReveal,
  filterGridReveal,
  popoverMotion,
  tapMotion,
  toolbarReveal,
} from '../components/siteMotion';
import { repository } from '../data/repository';
import type { NewsDetails, NewsItem } from '../data/types';
import { GameMark } from './CalendarGameMark';
import { NewsCard, NewsCardSkeleton } from './NewsCard';
import './game-picker.css';
import './news.css';

export const newsGameFilters = [
  { code: 'community', name: 'Сообщество' },
  { code: 'genshin', name: 'Genshin Impact' },
  { code: 'hsr', name: 'Honkai: Star Rail' },
  { code: 'zzz', name: 'Zenless Zone Zero' },
  { code: 'hi3', name: 'Honkai Impact 3rd' },
  { code: 'petitplanet', name: 'Petit Planet' },
] as const;

function matchesGame(post: NewsItem, game: string) {
  return !game || (game === 'community' ? post.source !== 'hoyolab' : post.gameCode === game);
}

export function filterNews(posts: NewsDetails[], game: string, tag: string) {
  const normalizedTag = tag.toLocaleLowerCase('ru');
  return posts.filter(post => {
    const gameMatches = matchesGame(post, game);
    const tagMatches = !normalizedTag || post.tags.some(value => value.toLocaleLowerCase('ru') === normalizedTag);
    return gameMatches && tagMatches;
  });
}

type FeedState = { status: 'loading' | 'error' } | { status: 'ready'; posts: NewsItem[]; incomplete: boolean; tag: string; game: string };
export function NewsPage() {
  const reduced = useReducedMotion();
  const [params, setParams] = useSearchParams();
  const { search, key, state: historyState } = useLocation();
  const selected = params.get('tag')?.trim() ?? '';
  const requestedGame = params.get('game')?.trim() ?? '';
  const selectedGame = newsGameFilters.some(filter => filter.code === requestedGame) ? requestedGame : '';
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<FeedState>({ status: 'loading' });
  useEffect(() => {
    document.title = 'Новости — Paimon';
    const controller = new AbortController();
    const { signal } = controller;
    setState({ status: 'loading' });
    repository.listNews().then(async list => {
      if (signal.aborted) return;
      const candidates = list.filter(post => matchesGame(post, selectedGame));
      if (!selected) {
        setState({ status: 'ready', posts: candidates, incomplete: false, tag: selected, game: selectedGame });
        return;
      }
      // Tags only exist on details. Include offscreen matches and never
      // restrict results to cards that have already entered the viewport.
      const details = await Promise.allSettled(candidates.map(post => loadNewsPreview(post.id, signal)));
      if (signal.aborted) return;
      const posts = details.flatMap(result => result.status === 'fulfilled' && result.value ? [result.value] : []);
      setState({ status: 'ready', posts: filterNews(posts, selectedGame, selected),
        incomplete: details.some(result => result.status === 'rejected'), tag: selected, game: selectedGame });
    }).catch(() => { if (!signal.aborted) setState({ status: 'error' }); });
    return () => controller.abort();
  }, [attempt, selected, selectedGame]);
  const ready = state.status === 'ready' && state.game === selectedGame && state.tag === selected;
  const posts = ready ? state.posts : [];
  useNewsReturn(ready, key, historyState?.returnId);
  const chooseGame = (game: string) => {
    const next = new URLSearchParams(params);
    if (game) next.set('game', game);
    else next.delete('game');
    setParams(next);
  };
  return <main id="main" className="community-news-page"><h1 className="sr-only">Новости</h1>
    <motion.div className="calendar-game-picker community-news-filters" role="group" aria-label="Фильтр новостей по игре" {...toolbarReveal(reduced, 0)}>
      <motion.button type="button" className={'calendar-game-choice' + (!selectedGame ? ' is-selected' : '')} aria-pressed={!selectedGame} onClick={() => chooseGame('')} {...tapMotion(reduced)}><GameMark name="" /><span>Все новости</span></motion.button>
      {newsGameFilters.map(filter => <motion.button key={filter.code} type="button" className={'calendar-game-choice' + (selectedGame === filter.code ? ' is-selected' : '')} aria-pressed={selectedGame === filter.code} onClick={() => chooseGame(filter.code)} {...tapMotion(reduced)}><GameMark name={filter.name} /><span>{filter.name}</span></motion.button>)}
    </motion.div>
    <AnimatePresence initial={false}>
      {selected && <motion.div key={selected} className="community-news-selection" {...popoverMotion(reduced, -6)}>
        <span>Тег: <strong>#{selected}</strong></span>
        <Link className="text-link" to={selectedGame ? '/news?game=' + encodeURIComponent(selectedGame) : '/news'}>Сбросить тег</Link>
      </motion.div>}
    </AnimatePresence>
    {state.status === 'loading' && <div className="community-news-grid" aria-busy="true"><span className="sr-only">Загружаем новости</span>{Array.from({ length: 8 }, (_, index) => <NewsCardSkeleton key={index} />)}</div>}
    {state.status === 'error' && <PageState kind="error" heading="h2" onRetry={() => setAttempt(n => n + 1)} />}
    {!!posts.length && <motion.div key={`${selectedGame}|${selected}`} className="community-news-grid" {...filterGridReveal(reduced)}>{posts.map((post, index) =>
      <motion.div key={post.id} className="community-news-item" {...cardReveal(reduced, index, 4)}><NewsCard post={post} search={search} index={index} /></motion.div>)}
    </motion.div>}
    {ready && (selected && state.incomplete
      ? <motion.div className="community-news-empty" {...emptyStateReveal(reduced)}><p>Часть новостей по тегу могла не загрузиться.</p><motion.button className="button" type="button" data-motion-control="" {...tapMotion(reduced)} onClick={() => setAttempt(n => n + 1)}>Повторить</motion.button></motion.div>
      : posts.length === 0 && <motion.div className="community-news-empty" {...emptyStateReveal(reduced)}><h2>{selected || selectedGame ? 'По выбранным фильтрам новостей пока нет' : 'Новостей пока нет'}</h2>{(selected || selectedGame) && <Link className="text-link" to="/news">Все новости</Link>}</motion.div>)}
  </main>;
}
