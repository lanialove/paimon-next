import { loadNewsPreview } from './newsPreviews';
import { useNewsReturn } from './newsReturn';
import { PageState } from '../components/PageState';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowUpRight01Icon, UserIcon } from '@hugeicons/core-free-icons';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import {
  CONTROL_SPRING,
  backButtonTransition,
  backButtonVariants,
  cardReveal,
  detailHeroReveal,
  detailSectionReveal,
  emptyStateReveal,
  filterGridReveal,
  popoverMotion,
  tapMotion,
  toolbarReveal,
  useHoverNudge,
} from '../components/siteMotion';
import { repository } from '../data/repository';
import type { NewsDetails, NewsItem, PlayerSummary } from '../data/types';
import { GameMark } from './CalendarGameMark';
import { ArticleTextSkeleton, NewsArticleContent, prepareArticle } from './NewsArticleContent';
import { NewsCard, NewsCardSkeleton, NewsDate, NewsSource } from './NewsCard';
import './game-picker.css';
import './news.css';

const MotionLink = motion.create(Link);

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

function Article({ post, author, search }: { post: NewsDetails; author?: PlayerSummary; search: string }) {
  const reduced = useReducedMotion();
  const { content, original } = prepareArticle(post);
  return <article className="community-article">
    <header className="community-article-header">
      <motion.div {...detailHeroReveal(reduced, 0)}>
        <NewsSource post={post} />
      </motion.div>
      <motion.h1 {...detailHeroReveal(reduced, 0.06)}>{post.title}</motion.h1>
      <motion.div className="community-news-meta" {...detailHeroReveal(reduced, 0.12)}>
        {author && <Link className="community-news-author" to={'/users/' + encodeURIComponent(author.slug)}>
          <span className="community-news-avatar">{author.avatar ? <SmoothImage src={author.avatar} alt="" /> : <HugeiconsIcon icon={UserIcon} size={17} aria-hidden="true" />}</span>
          <span>{author.name}</span>
        </Link>}
        <NewsDate value={post.publishedAt} />
      </motion.div>
      {original && <motion.a className="community-article-original button button-light" href={original.href} data-motion-control="" {...detailHeroReveal(reduced, 0.16)} {...tapMotion(reduced)}>{original.label}<HugeiconsIcon icon={ArrowUpRight01Icon} aria-hidden="true" size={16} /></motion.a>}
    </header>
    <NewsArticleContent post={post} content={content} />
    {!!post.tags.length && <motion.ul className="community-news-tags" aria-label="Теги" {...detailSectionReveal(reduced, 0.04)}>{post.tags.map(tag => {
      const query = new URLSearchParams(search);
      query.set('tag', tag);
      return <li key={tag}><Link to={'/news?' + query.toString()}>{tag}</Link></li>;
    })}</motion.ul>}
  </article>;
}

type ArticleState = { status: 'loading' | 'error' | 'missing'; id: string } | { status: 'ready'; id: string; post: NewsDetails; author?: PlayerSummary };
export function NewsArticlePage() {
  const reduced = useReducedMotion();
  const { hoverProps: backHoverProps, nudgeAnimate: backNudgeAnimate } = useHoverNudge(reduced, -3);
  const { id = '' } = useParams();
  const location = useLocation();
  const savedSearch = typeof location.state?.newsSearch === 'string' && location.state.newsSearch.startsWith('?') ? location.state.newsSearch : '';
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ArticleState>({ status: 'loading', id });
  useEffect(() => {
    let active = true;
    document.title = 'Новости — Paimon';
    setState({ status: 'loading', id });
    repository.getNews(id).then(async post => {
      if (!active) return;
      if (!post) { setState({ status: 'missing', id }); return; }
      const author = post.authorSlug
        ? await repository.listPlayers().then(authors => authors.find(entry => entry.slug === post.authorSlug)).catch(() => undefined)
        : undefined;
      if (!active) return;
      setState({ status: 'ready', id, post, author });
      document.title = post.title + ' — Paimon';
    }).catch(() => { if (active) setState({ status: 'error', id }); });
    return () => { active = false; };
  }, [id, attempt]);
  const current = state.id === id ? state : { status: 'loading' as const, id };
  return <main id="main" className="community-news-article">
    <MotionLink
      className="community-news-back button button-light"
      to={'/news' + savedSearch}
      state={{ returnId: id }}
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
      Все новости
    </MotionLink>
    {current.status === 'loading' && <div className="community-article" aria-busy="true">
      <span className="sr-only">Загружаем публикацию</span>
      <div className="community-article-header">
        <Skeleton width="8rem" height="1.25rem" />
        <Skeleton width="min(39rem, 95%)" height="clamp(2rem, 4vw, 3.2rem)" />
        <Skeleton width="10rem" height="1.25rem" />
      </div>
      <ArticleTextSkeleton />
    </div>}
    {current.status === 'error' && <PageState kind="error" onRetry={() => setAttempt(n => n + 1)} />}
    {current.status === 'missing' && <PageState kind="missing" destination={{ to: "/news" + savedSearch, label: "К новостям" }} />}
    {current.status === 'ready' && <Article key={current.id} post={current.post} author={current.author} search={savedSearch} />}
  </main>;
}
