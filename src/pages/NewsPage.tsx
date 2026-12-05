import { PageState } from '../components/PageState';
import { useEffect, useId, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowUpRight01Icon, UserIcon } from '@hugeicons/core-free-icons';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { measureCard } from '../components/measureCard';
import { repository } from '../data/repository';
import type { NewsDetails, PlayerSummary } from '../data/types';
import { GameMark } from './CalendarGameMark';
import { ArticleTextSkeleton, NewsArticleContent, prepareArticle } from './NewsArticleContent';
import './game-picker.css';
import './news.css';

const date = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const compactDate = new Intl.DateTimeFormat('ru', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
function NewsDate({ value, compact = false }: { value: string; compact?: boolean }) {
  const day = new Date(value.slice(0, 10) + 'T00:00:00Z');
  return Number.isNaN(day.getTime()) ? null : <time dateTime={value}>{(compact ? compactDate : date).format(day)}</time>;
}

function NewsSource({ post }: { post: NewsDetails }) {
  return <span className="community-news-source">
    {post.gameName && <GameMark name={post.gameName} />}
    <span>{post.gameName || (post.source === 'hoyolab' ? 'HoYoLAB' : 'Сообщество')}</span>
  </span>;
}

function Cover({ post, priority, eager }: { post: NewsDetails; priority: boolean; eager: boolean }) {
  const [unusable, setUnusable] = useState(false);
  return <div className="community-news-cover">
    {post.coverImage && !unusable
      ? <SmoothImage src={post.coverImage} alt={post.coverAlt || ''} priority={priority} loading={eager ? 'eager' : 'lazy'}
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
            if (naturalWidth < naturalHeight * 1.5 || naturalWidth > naturalHeight * 2.2) setUnusable(true);
          }}
          onError={() => setUnusable(true)} />
      : <span className="community-news-cover-mark" aria-hidden="true">
          {post.source === 'hoyolab' || post.gameName
            ? <GameMark name={post.gameName ?? ''} />
            : <img src="/assets/paimon-logo.svg" alt="" />}
        </span>}
  </div>;
}

function NewsCard({ post, search, index }: { post: NewsDetails; search: string; index: number }) {
  const titleId = useId();
  return <article className="community-news-card card-surface" ref={measureCard}>
    <Link className="community-news-card-link" to={'/news/' + encodeURIComponent(post.id)} state={{ newsSearch: search }} aria-labelledby={titleId}>
      <Cover key={post.coverImage} post={post} priority={index === 0} eager={index < 4} />
      <div className="community-news-card-copy">
        <h2 id={titleId}>{post.title}</h2>
        <div className="community-news-meta"><NewsSource post={post} /><NewsDate value={post.publishedAt} compact /></div>
      </div>
    </Link>
  </article>;
}

function NewsCardSkeleton() {
  return <div className="community-news-card card-surface" ref={measureCard} aria-hidden="true">
    <div className="community-news-cover"><Skeleton fill /></div>
    <div className="community-news-card-copy">
      <div className="community-news-title-skeleton"><Skeleton width="90%" height="1.15rem" /><Skeleton width="64%" height="1.15rem" /></div>
      <Skeleton width="76%" height="1.25rem" />
    </div>
  </div>;
}

export const newsGameFilters = [
  { code: 'community', name: 'Сообщество' },
  { code: 'genshin', name: 'Genshin Impact' },
  { code: 'hsr', name: 'Honkai: Star Rail' },
  { code: 'zzz', name: 'Zenless Zone Zero' },
  { code: 'hi3', name: 'Honkai Impact 3rd' },
  { code: 'petitplanet', name: 'Petit Planet' },
] as const;

export function filterNews(posts: NewsDetails[], game: string, tag: string) {
  const normalizedTag = tag.toLocaleLowerCase('ru');
  return posts.filter(post => {
    const gameMatches = !game || (game === 'community' ? post.source !== 'hoyolab' : post.gameCode === game);
    const tagMatches = !normalizedTag || post.tags.some(value => value.toLocaleLowerCase('ru') === normalizedTag);
    return gameMatches && tagMatches;
  });
}

type FeedState = { status: 'loading' | 'error' } | { status: 'ready'; posts: NewsDetails[]; incomplete: boolean };
export function NewsPage() {
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const selected = params.get('tag')?.trim() ?? '';
  const requestedGame = params.get('game')?.trim() ?? '';
  const selectedGame = newsGameFilters.some(filter => filter.code === requestedGame) ? requestedGame : '';
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<FeedState>({ status: 'loading' });
  useEffect(() => {
    document.title = 'Новости — Paimon';
    let active = true;
    setState({ status: 'loading' });
    repository.listNews().then(async list => {
      const details = await Promise.all(list.map(item => repository.getNews(item.id).catch(() => undefined)));
      const posts = list.flatMap((item, index) => {
        const detail = details[index];
        return detail === null ? [] : [detail ?? { ...item, content: '', tags: [] }];
      });
      if (active) setState({ status: 'ready', posts, incomplete: details.includes(undefined) });
    }).catch(() => { if (active) setState({ status: 'error' }); });
    return () => { active = false; };
  }, [attempt]);
  const posts = state.status === 'ready' ? filterNews(state.posts, selectedGame, selected) : [];
  const chooseGame = (game: string) => {
    const next = new URLSearchParams(params);
    if (game) next.set('game', game);
    else next.delete('game');
    setParams(next);
  };
  return <main id="main" className="community-news-page"><h1 className="sr-only">Новости</h1>
    <div className="calendar-game-picker community-news-filters" role="group" aria-label="Фильтр новостей по игре">
      <button type="button" className={'calendar-game-choice' + (!selectedGame ? ' is-selected' : '')} aria-pressed={!selectedGame} onClick={() => chooseGame('')}><GameMark name="" /><span>Все новости</span></button>
      {newsGameFilters.map(filter => <button key={filter.code} type="button" className={'calendar-game-choice' + (selectedGame === filter.code ? ' is-selected' : '')} aria-pressed={selectedGame === filter.code} onClick={() => chooseGame(filter.code)}><GameMark name={filter.name} /><span>{filter.name}</span></button>)}
    </div>
    {selected && <div className="community-news-selection"><span>Тег: <strong>#{selected}</strong></span><Link className="text-link" to={selectedGame ? '/news?game=' + encodeURIComponent(selectedGame) : '/news'}>Сбросить тег</Link></div>}
    {state.status === 'loading' && <div className="community-news-grid" aria-busy="true"><span className="sr-only">Загружаем новости</span>{Array.from({ length: 8 }, (_, index) => <NewsCardSkeleton key={index} />)}</div>}
    {state.status === 'error' && <PageState kind="error" heading="h2" onRetry={() => setAttempt(n => n + 1)} />}
    {!!posts.length && <div className="community-news-grid">{posts.map((post, index) =>
      <NewsCard key={post.id} post={post} search={search} index={index} />)}</div>}
    {state.status === 'ready' && (selected && state.incomplete
      ? <div className="community-news-empty"><p>Часть новостей по тегу могла не загрузиться.</p><button className="button" type="button" onClick={() => setAttempt(n => n + 1)}>Повторить</button></div>
      : posts.length === 0 && <div className="community-news-empty"><h2>{selected || selectedGame ? 'По выбранным фильтрам новостей пока нет' : 'Новостей пока нет'}</h2>{(selected || selectedGame) && <Link className="text-link" to="/news">Все новости</Link>}</div>)}
  </main>;
}

function Article({ post, author, search }: { post: NewsDetails; author?: PlayerSummary; search: string }) {
  const { content, original } = prepareArticle(post);
  return <article className="community-article">
    <header className="community-article-header">
      <h1>{post.title}</h1>
      <div className="community-news-meta">
        {author ? <Link className="community-news-author" to={'/users/' + encodeURIComponent(author.slug)}>
          <span className="community-news-avatar">{author.avatar ? <SmoothImage src={author.avatar} alt="" /> : <HugeiconsIcon icon={UserIcon} size={17} aria-hidden="true" />}</span>
          <span>{author.name}</span>
        </Link> : <NewsSource post={post} />}
        <NewsDate value={post.publishedAt} />
        {original && <a className="community-article-original" href={original.href}>{original.label}<HugeiconsIcon icon={ArrowUpRight01Icon} aria-hidden="true" size={16} /></a>}
      </div>
    </header>
    <NewsArticleContent post={post} content={content} />
    {!!post.tags.length && <ul className="community-news-tags" aria-label="Теги">{post.tags.map(tag => {
      const query = new URLSearchParams(search);
      query.set('tag', tag);
      return <li key={tag}><Link to={'/news?' + query.toString()}>{tag}</Link></li>;
    })}</ul>}
  </article>;
}

type ArticleState = { status: 'loading' | 'error' | 'missing'; id: string } | { status: 'ready'; id: string; post: NewsDetails; author?: PlayerSummary };
export function NewsArticlePage() {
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
    <Link className="community-news-back button button-light" to={'/news' + savedSearch}><HugeiconsIcon icon={ArrowLeft01Icon} size={18} aria-hidden="true" />Все новости</Link>
    {current.status === 'loading' && <div className="community-article" aria-busy="true">
      <span className="sr-only">Загружаем публикацию</span>
      <div className="community-article-header">
        <Skeleton width="min(39rem, 95%)" height="clamp(2rem, 4vw, 3.2rem)" />
        <Skeleton width="min(18rem, 80%)" height="1.3rem" />
      </div>
      <ArticleTextSkeleton />
    </div>}
    {current.status === 'error' && <PageState kind="error" onRetry={() => setAttempt(n => n + 1)} />}
    {current.status === 'missing' && <PageState kind="missing" destination={{ to: "/news" + savedSearch, label: "К новостям" }} />}
    {current.status === 'ready' && <Article key={current.id} post={current.post} author={current.author} search={savedSearch} />}
  </main>;
}
