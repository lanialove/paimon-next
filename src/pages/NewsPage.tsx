import { Children, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon, UserIcon } from '@hugeicons/core-free-icons';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { measureCard } from '../components/measureCard';
import { repository } from '../data/repository';
import type { NewsDetails, PlayerSummary } from '../data/types';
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

export function ArticleLink({ href, children }: { href?: string; children?: ReactNode }) {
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
  return <div className="community-news-meta"><time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>{author && <Link className="community-news-author" to={'/users/' + encodeURIComponent(author.slug)}><span className="community-news-avatar">{author.avatar ? <SmoothImage src={author.avatar} alt="" /> : <HugeiconsIcon icon={UserIcon} size={18} aria-hidden="true" />}</span><span>{author.name}</span></Link>}</div>;
}

function Cover({ post, priority = false }: { post: NewsDetails; priority?: boolean }) {
  if (!post.coverImage) return null;
  return <div className="community-news-cover"><SmoothImage src={post.coverImage} alt={post.coverAlt || ''} priority={priority} loading={priority ? 'eager' : 'lazy'} /></div>;
}

function NewsCard({ post, author, search = '', priority = false }: { post: NewsDetails; author?: PlayerSummary; search?: string; priority?: boolean }) {
  return <article className="community-news-card card-surface" ref={measureCard}>
    {post.coverImage && <Link className="community-news-card-image" to={'/news/' + encodeURIComponent(post.id)} state={{ newsSearch: search }}><Cover post={post} priority={priority} /></Link>}
    <div className="community-news-card-copy"><Meta post={post} author={author} /><h2><Link to={'/news/' + encodeURIComponent(post.id)} state={{ newsSearch: search }}>{post.title}</Link></h2><p>{post.description}</p></div>
  </article>;
}

function NewsCardSkeleton() {
  return <div className="community-news-card card-surface" ref={measureCard} aria-hidden="true"><div className="community-news-cover"><Skeleton fill /></div><div className="community-news-card-copy community-news-skeleton-copy"><Skeleton width="45%" height="2rem" /><Skeleton width="85%" height="2rem" /><Skeleton width="100%" height="1rem" /><Skeleton width="70%" height="1rem" /></div></div>;
}

type FeedState = { status: 'loading' | 'error' } | { status: 'ready'; posts: NewsDetails[]; authors: PlayerSummary[] };
export function NewsPage() {
  const [params] = useSearchParams();
  const { search } = useLocation();
  const selected = params.get('tag')?.trim() ?? '';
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
  const posts = state.status === 'ready' ? state.posts.filter(post => !selected || post.tags.some(tag => tag.toLocaleLowerCase('ru') === selected.toLocaleLowerCase('ru'))) : [];
  return <main id="main" className="community-news-page"><h1 className="sr-only">Новости сообщества</h1>
    {selected && <div className="community-news-selection"><Link className="text-link" to="/news">Все новости</Link></div>}
    {state.status === 'loading' && <div className="community-news-grid" aria-busy="true"><span className="sr-only">Загружаем новости</span><NewsCardSkeleton /><NewsCardSkeleton /></div>}
    {state.status === 'error' && <div className="community-news-empty" role="alert"><h2>Не удалось загрузить новости</h2><button className="button button-light" onClick={() => setAttempt(n => n + 1)}>Попробовать ещё раз</button></div>}
    {state.status === 'ready' && (posts.length ? <div className="community-news-grid">{posts.map((post, index) => <NewsCard key={post.id} post={post} author={post.authorSlug ? authorBySlug.get(post.authorSlug) : undefined} search={search} priority={index === 0} />)}</div> : <div className="community-news-empty"><h2>{selected ? 'По этому тегу новостей пока нет' : 'Новостей пока нет'}</h2>{selected && <Link className="text-link" to="/news">Все новости</Link>}</div>)}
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
    {current.status === 'error' && <div className="community-news-empty" role="alert"><h1>Не удалось загрузить публикацию</h1><button className="button button-light" onClick={() => setAttempt(n => n + 1)}>Попробовать ещё раз</button></div>}
    {current.status === 'missing' && <div className="community-news-empty"><h1>Публикация не найдена</h1><p>Возможно, её удалили или ссылка изменилась.</p></div>}
    {current.status === 'ready' && <article><header className="community-article-hero" data-has-cover={!!current.post.coverImage}>
      {current.post.coverImage && <><div className="community-article-backdrop" style={{ backgroundImage: `url(${JSON.stringify(current.post.coverImage)})` }} aria-hidden="true" /><div className="community-article-hero-image"><SmoothImage src={current.post.coverImage} alt={current.post.coverAlt || ''} priority /></div><div className="community-article-shade" aria-hidden="true" /></>}
      <div className="community-article-header"><Meta post={current.post} author={current.author} /><h1>{current.post.title}</h1>{current.post.description && <p>{current.post.description}</p>}</div>
    </header><div className="community-article-body"><Suspense fallback={<div aria-busy="true" aria-label="Загружаем текст публикации"><Skeleton width="100%" height="1.2rem" /><Skeleton width="75%" height="1.2rem" /></div>}>
      <Markdown components={{ a: ({ href, children }) => <ArticleLink href={href}>{children}</ArticleLink>, img: ({ src, alt }) => <ArticleImage src={src} alt={alt} /> }} skipHtml>{current.post.content}</Markdown>
    </Suspense></div></article>}
  </main>;
}
