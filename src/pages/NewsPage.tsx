import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import Markdown from 'react-markdown';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { measureCard } from '../components/measureCard';
import { repository } from '../data/repository';
import type { NewsDetails, PlayerSummary } from '../data/types';
import './news.css';

const date = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const formatDate = (value: string) => date.format(new Date(value.slice(0, 10) + 'T00:00:00Z'));
const tagUrl = (tag: string) => '/news?' + new URLSearchParams({ tag });

// Only paths already implemented in Paimon are moved off the original site.
export function articleLink(href: string): { href: string; internal: boolean } | null {
  try {
    if (href.startsWith('#')) return { href, internal: true };
    const url = new URL(href, 'https://murrlestia.ru');
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const knownSite = url.hostname === 'murrlestia.ru' || url.hostname === 'next.murrlestia.ru';
    const migrated = /^\/(?:news|users|media|calendar|commands|help)(?:\/|$)/.test(url.pathname) || url.pathname === '/';
    if (knownSite && migrated) return { href: url.pathname + url.search + url.hash, internal: true };
    return { href: url.href, internal: false };
  } catch { return null; }
}

function ArticleLink({ href, children }: { href?: string; children?: ReactNode }) {
  const target = href && articleLink(href);
  if (!target) return <>{children}</>;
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

function Tags({ tags, selected }: { tags: string[]; selected?: string }) {
  return <div className="community-news-tags">{tags.map(tag => <Link key={tag} to={tagUrl(tag)} aria-current={selected?.toLocaleLowerCase('ru') === tag.toLocaleLowerCase('ru') ? 'page' : undefined}>#{tag}</Link>)}</div>;
}

function Meta({ post, author }: { post: NewsDetails; author?: PlayerSummary }) {
  return <div className="community-news-meta"><time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>{author && <Link to={'/users/' + encodeURIComponent(author.slug)}>{author.name}</Link>}</div>;
}

function Cover({ post, priority = false }: { post: NewsDetails; priority?: boolean }) {
  if (!post.coverImage) return null;
  return <div className="community-news-cover"><SmoothImage src={post.coverImage} alt={post.coverAlt || ''} priority={priority} loading={priority ? 'eager' : 'lazy'} /></div>;
}

function Card({ post, author, search, priority }: { post: NewsDetails; author?: PlayerSummary; search: string; priority: boolean }) {
  return <article className="community-news-card card-surface" ref={measureCard}>
    {post.coverImage && <Link className="community-news-card-image" to={'/news/' + encodeURIComponent(post.id)} state={{ newsSearch: search }}><Cover post={post} priority={priority} /></Link>}
    <div className="community-news-card-copy"><Meta post={post} author={author} /><h2><Link to={'/news/' + encodeURIComponent(post.id)} state={{ newsSearch: search }}>{post.title}</Link></h2><p>{post.description}</p><Tags tags={post.tags} /></div>
  </article>;
}

function CardSkeleton() {
  return <div className="community-news-card card-surface" ref={measureCard} aria-hidden="true"><div className="community-news-cover"><Skeleton fill /></div><div className="community-news-card-copy community-news-skeleton-copy"><Skeleton width="45%" height="1rem" /><Skeleton width="85%" height="2rem" /><Skeleton width="100%" height="1rem" /><Skeleton width="70%" height="1rem" /><Skeleton width="35%" height="2rem" shape="pill" /></div></div>;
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
    Promise.all([repository.listNews(), repository.listPlayers()]).then(async ([list, authors]) => {
      const posts = await Promise.all(list.map(item => repository.getNews(item.id)));
      if (active) setState({ status: 'ready', posts: posts.filter((post): post is NewsDetails => post !== null), authors });
    }).catch(() => { if (active) setState({ status: 'error' }); });
    return () => { active = false; };
  }, [attempt]);
  const posts = state.status === 'ready' ? state.posts.filter(post => !selected || post.tags.some(tag => tag.toLocaleLowerCase('ru') === selected.toLocaleLowerCase('ru'))) : [];
  const tags = state.status === 'ready' ? [...new Set(state.posts.flatMap(post => post.tags))] : [];
  return <main id="main" className="community-news-page"><header className="community-news-heading"><h1>Новости сообщества</h1><p>Обновления сайта, события и важные объявления.</p></header>
    {state.status === 'ready' && <nav className="community-news-filters" aria-label="Теги новостей"><Link to="/news" aria-current={!selected ? 'page' : undefined}>Все новости</Link><Tags tags={tags} selected={selected} /></nav>}
    {state.status === 'loading' && <div className="community-news-grid" aria-busy="true"><span className="sr-only">Загружаем новости</span><CardSkeleton /><CardSkeleton /></div>}
    {state.status === 'error' && <div className="community-news-empty" role="alert"><h2>Не удалось загрузить новости</h2><button className="button button-light" onClick={() => setAttempt(n => n + 1)}>Попробовать ещё раз</button></div>}
    {state.status === 'ready' && (posts.length ? <div className="community-news-grid">{posts.map((post, index) => <Card key={post.id} post={post} author={state.authors.find(author => author.slug === post.authorSlug)} search={search} priority={index === 0} />)}</div> : <div className="community-news-empty"><h2>{selected ? 'По этому тегу новостей пока нет' : 'Новостей пока нет'}</h2>{selected && <Link className="text-link" to="/news">Все новости</Link>}</div>)}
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
    repository.getNews(id).then(async post => {
      if (!post) { if (active) setState({ status: 'missing', id }); return; }
      const authors = post.authorSlug ? await repository.listPlayers().catch(() => []) : [];
      if (active) { setState({ status: 'ready', id, post, author: authors.find(author => author.slug === post.authorSlug) }); document.title = post.title + ' — Paimon'; }
    }).catch(() => { if (active) setState({ status: 'error', id }); });
    return () => { active = false; };
  }, [id, attempt]);
  const current = state.id === id ? state : { status: 'loading' as const, id };
  return <main id="main" className="community-news-article"><Link className="community-news-back" to={'/news' + savedSearch}>← Все новости</Link>
    {current.status === 'loading' && <div className="community-article-skeleton" aria-busy="true"><span className="sr-only">Загружаем публикацию</span><Skeleton width="88%" height="3.2rem" /><Skeleton width="42%" height="1.2rem" /><Skeleton width="100%" aspectRatio="16 / 9" shape="card" /><Skeleton width="100%" height="1.2rem" /><Skeleton width="75%" height="1.2rem" /></div>}
    {current.status === 'error' && <div className="community-news-empty" role="alert"><h1>Не удалось загрузить публикацию</h1><button className="button button-light" onClick={() => setAttempt(n => n + 1)}>Попробовать ещё раз</button></div>}
    {current.status === 'missing' && <div className="community-news-empty"><h1>Публикация не найдена</h1><p>Возможно, её удалили или ссылка изменилась.</p><Link className="text-link" to="/news">Все новости</Link></div>}
    {current.status === 'ready' && <article><header className="community-article-header"><h1>{current.post.title}</h1><Meta post={current.post} author={current.author} /><Tags tags={current.post.tags} /></header><Cover post={current.post} priority /><div className="community-article-body">{current.post.description && <p className="community-article-lead">{current.post.description}</p>}<Markdown components={{ a: ({ href, children }) => <ArticleLink href={href}>{children}</ArticleLink>, img: ({ src, alt }) => <ArticleImage src={src} alt={alt} /> }} skipHtml>{current.post.content}</Markdown></div></article>}
  </main>;
}
