import { PageState } from '../components/PageState';
import { Children, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon, UserIcon } from '@hugeicons/core-free-icons';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { measureCard } from '../components/measureCard';
import { repository } from '../data/repository';
import type { NewsDetails, PlayerSummary } from '../data/types';
import { GameMark } from './CalendarGameMark';
import './game-picker.css';
import './news.css';

const Markdown = lazy(() => import('react-markdown'));
const date = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const formatDate = (value: string) => date.format(new Date(value.slice(0, 10) + 'T00:00:00Z'));

// Only paths already implemented in Paimon are moved off the original site.
export function articleLink(href: string): { href: string; internal: boolean } | null {
  try {
    if (href.startsWith('#')) return { href, internal: true };
    const url = new URL(href, 'https://murrlestia.ru');
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const knownSite = url.hostname === 'murrlestia.ru' || url.hostname === 'next.murrlestia.ru';
    const migrated = /^\/(?:news|users|media|calendar|commands|help|insights)(?:\/|$)/.test(url.pathname) || url.pathname === '/';
    if (knownSite && migrated) return { href: url.pathname + url.search + url.hash, internal: true };
    return { href: url.href, internal: false };
  } catch { return null; }
}

function youtubeVideoId(url: URL) {
  const host = url.hostname.toLocaleLowerCase();
  let id: string | null | undefined;
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    id = url.pathname.split('/').filter(Boolean)[0];
  } else if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else id = url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export function ArticleVideo({ src }: { src: string }) {
  try {
    const url = new URL(src);
    if (url.protocol !== 'https:') return null;
    const youtubeId = youtubeVideoId(url);
    if (youtubeId) {
      return <span className="community-article-video"><iframe src={`https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0`} title="Видео из публикации" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></span>;
    }
    return <span className="community-article-video"><video src={url.href} controls preload="metadata" playsInline>
      Ваш браузер не поддерживает видео. <a href={url.href}>Открыть видео</a>.
    </video></span>;
  } catch { return null; }
}

export function ArticleLink({ href, children }: { href?: string; children?: ReactNode }) {
  if (href && Children.toArray(children).join('') === 'Видео из публикации') {
    return <ArticleVideo src={href} />;
  }
  const target = href && articleLink(href);
  if (!target) return <>{children}</>;
  if (target.internal && target.href === '/calendar' && Children.toArray(children).join('') === 'Открыть календарь') {
    return <Link className="community-article-action button button-light" to={target.href}>{children}<HugeiconsIcon icon={ArrowRight01Icon} size={18} aria-hidden="true" /></Link>;
  }
  return target.internal ? <Link to={target.href}>{children}</Link> : <a href={target.href}>{children}</a>;
}

function ArticleImage({ src, alt }: { src?: string; alt?: string }) {
  if (!src) return null;
  try {
    const url = new URL(src, 'https://murrlestia.ru');
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return <SmoothImage framed frameClassName="community-article-inline-image" src={url.href} alt={alt ?? ''} loading="lazy" />;
  } catch { return null; }
}

function Meta({ post, author }: { post: NewsDetails; author?: PlayerSummary }) {
  return <div className="community-news-meta"><time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>{post.gameName && <span className="community-news-game"><GameMark name={post.gameName} /><span>{post.gameName}</span></span>}{author && <Link className="community-news-author" to={'/users/' + encodeURIComponent(author.slug)}><span className="community-news-avatar">{author.avatar ? <SmoothImage src={author.avatar} alt="" /> : <HugeiconsIcon icon={UserIcon} size={18} aria-hidden="true" />}</span><span>{author.name}</span></Link>}</div>;
}

function Cover({ post, priority = false }: { post: NewsDetails; priority?: boolean }) {
  return <div className="community-news-cover">{post.coverImage && <SmoothImage src={post.coverImage} alt={post.coverAlt || ''} priority={priority} loading={priority ? 'eager' : 'lazy'} />}</div>;
}

function NewsCard({ post, author, search = '', priority = false }: { post: NewsDetails; author?: PlayerSummary; search?: string; priority?: boolean }) {
  const tagHref = (tag: string) => {
    const query = new URLSearchParams(search);
    query.set('tag', tag);
    return '/news?' + query.toString();
  };
  return <article className="community-news-card card-surface" ref={measureCard}>
    <Link className="community-news-card-image" to={'/news/' + encodeURIComponent(post.id)} state={{ newsSearch: search }} aria-label={post.title}><Cover post={post} priority={priority} /></Link>
    <div className="community-news-card-copy"><Meta post={post} author={author} /><h2><Link to={'/news/' + encodeURIComponent(post.id)} state={{ newsSearch: search }}>{post.title}</Link></h2><p>{post.description}</p><ul className="community-news-tags" aria-label="Теги">{post.tags.map(tag => <li key={tag}><Link to={tagHref(tag)}>{tag}</Link></li>)}</ul></div>
  </article>;
}

function NewsCardSkeleton() {
  return <div className="community-news-card card-surface" ref={measureCard} aria-hidden="true"><div className="community-news-cover"><Skeleton fill /></div><div className="community-news-card-copy community-news-skeleton-copy"><Skeleton width="45%" height="2rem" /><Skeleton width="85%" height="2rem" /><Skeleton width="100%" height="1rem" /><Skeleton width="70%" height="1rem" /></div></div>;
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

type FeedState = { status: 'loading' | 'error' } | { status: 'ready'; posts: NewsDetails[]; authors: PlayerSummary[] };
export function NewsPage() {
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const selected = params.get('tag')?.trim() ?? '';
  const requestedGame = params.get('game')?.trim() ?? '';
  const selectedGame = newsGameFilters.some(filter => filter.code === requestedGame) ? requestedGame : '';
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<FeedState>({ status: 'loading' });
  useEffect(() => {
    document.title = 'Новости сообщества — Paimon';
    let active = true;
    setState({ status: 'loading' });
    const details = repository.listNews().then(list => Promise.all(list.map(item => repository.getNews(item.id))));
    Promise.all([details, repository.listPlayers()]).then(([posts, authors]) => {
      if (active) setState({ status: 'ready', posts: posts.filter((post): post is NewsDetails => post !== null), authors });
    }).catch(() => { if (active) setState({ status: 'error' }); });
    return () => { active = false; };
  }, [attempt]);
  const authorBySlug = useMemo(
    () => (state.status === 'ready' ? new Map(state.authors.map(author => [author.slug, author])) : new Map<string, PlayerSummary>()),
    [state],
  );
  const posts = state.status === 'ready' ? filterNews(state.posts, selectedGame, selected) : [];
  const chooseGame = (game: string) => {
    const next = new URLSearchParams(params);
    if (game) next.set('game', game);
    else next.delete('game');
    setParams(next);
  };
  return <main id="main" className="community-news-page"><h1 className="sr-only">Новости сообщества</h1>
    <div className="calendar-game-picker community-news-filters" role="group" aria-label="Фильтр новостей по игре">
      <button type="button" className={'calendar-game-choice' + (!selectedGame ? ' is-selected' : '')} aria-pressed={!selectedGame} onClick={() => chooseGame('')}><GameMark name="" /><span>Все новости</span></button>
      {newsGameFilters.map(filter => <button key={filter.code} type="button" className={'calendar-game-choice' + (selectedGame === filter.code ? ' is-selected' : '')} aria-pressed={selectedGame === filter.code} onClick={() => chooseGame(filter.code)}><GameMark name={filter.name} /><span>{filter.name}</span></button>)}
    </div>
    {selected && <div className="community-news-selection"><span>Тег: <strong>#{selected}</strong></span><Link className="text-link" to={selectedGame ? '/news?game=' + encodeURIComponent(selectedGame) : '/news'}>Сбросить тег</Link></div>}
    {state.status === 'loading' && <div className="community-news-grid" aria-busy="true"><span className="sr-only">Загружаем новости</span><NewsCardSkeleton /><NewsCardSkeleton /><NewsCardSkeleton /><NewsCardSkeleton /><NewsCardSkeleton /></div>}
    {state.status === 'error' && <PageState kind="error" heading="h2" onRetry={() => setAttempt(n => n + 1)} />}
    {state.status === 'ready' && (posts.length ? <div className="community-news-grid">{posts.map((post, index) => <NewsCard key={post.id} post={post} author={post.authorSlug ? authorBySlug.get(post.authorSlug) : undefined} search={search} priority={index < 5} />)}</div> : <div className="community-news-empty"><h2>{selected || selectedGame ? 'По выбранным фильтрам новостей пока нет' : 'Новостей пока нет'}</h2>{(selected || selectedGame) && <Link className="text-link" to="/news">Все новости</Link>}</div>)}
  </main>;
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
    document.title = 'Новости сообщества — Paimon';
    setState({ status: 'loading', id });
    Promise.all([
      repository.getNews(id),
      repository.listPlayers().catch(() => [] as PlayerSummary[]),
    ]).then(([post, authors]) => {
      if (!active) return;
      if (!post) { setState({ status: 'missing', id }); return; }
      const author = post.authorSlug ? authors.find(entry => entry.slug === post.authorSlug) : undefined;
      setState({ status: 'ready', id, post, author });
      document.title = post.title + ' — Paimon';
    }).catch(() => { if (active) setState({ status: 'error', id }); });
    return () => { active = false; };
  }, [id, attempt]);
  const current = state.id === id ? state : { status: 'loading' as const, id };
  return <main id="main" className="community-news-article">
    <Link className="community-news-back button button-light" to={'/news' + savedSearch}><HugeiconsIcon icon={ArrowLeft01Icon} size={18} aria-hidden="true" />Все новости</Link>
    {current.status === 'loading' && <div className="community-article-skeleton" aria-busy="true"><span className="sr-only">Загружаем публикацию</span><div className="community-article-skeleton-hero"><Skeleton fill /><Skeleton width="16rem" height="1.5rem" /><Skeleton width="min(44rem, 80%)" height="3.2rem" /><Skeleton width="min(32rem, 70%)" height="1.5rem" /></div><div className="community-article-skeleton-body"><Skeleton width="100%" height="1.2rem" /><Skeleton width="75%" height="1.2rem" /></div></div>}
    {current.status === 'error' && <PageState kind="error" onRetry={() => setAttempt(n => n + 1)} />}
    {current.status === 'missing' && <PageState kind="missing" destination={{ to: "/news" + savedSearch, label: "К новостям" }} />}
    {current.status === 'ready' && <article><header className="community-article-hero" data-has-cover={!!current.post.coverImage}>
      {current.post.coverImage && <><div className="community-article-backdrop" style={{ backgroundImage: `url(${JSON.stringify(current.post.coverImage)})` }} aria-hidden="true" /><div className="community-article-hero-image"><SmoothImage src={current.post.coverImage} alt={current.post.coverAlt || ''} priority /></div><div className="community-article-shade" aria-hidden="true" /></>}
      <div className="community-article-header"><Meta post={current.post} author={current.author} /><h1>{current.post.title}</h1>{current.post.description && <p>{current.post.description}</p>}</div>
    </header><div className="community-article-body"><Suspense fallback={<div aria-busy="true" aria-label="Загружаем текст публикации"><Skeleton width="100%" height="1.2rem" /><Skeleton width="75%" height="1.2rem" /></div>}>
      <Markdown components={{ a: ({ href, children }) => <ArticleLink href={href}>{children}</ArticleLink>, img: ({ src, alt }) => <ArticleImage src={src} alt={alt} /> }} skipHtml>{current.post.content}</Markdown>
    </Suspense></div></article>}
  </main>;
}
