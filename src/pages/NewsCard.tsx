import { useId } from 'react';
import { Link } from 'react-router';
import { measureCard } from '../components/measureCard';
import { Skeleton } from '../components/Skeleton';
import type { NewsDetails } from '../data/types';
import { GameMark } from './CalendarGameMark';
import { NewsPreviewImage } from './NewsPreviewImage';
import './news-card.css';

const date = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const compactDate = new Intl.DateTimeFormat('ru', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
export function NewsDate({ value, compact = false }: { value: string; compact?: boolean }) {
  const day = new Date(value.slice(0, 10) + 'T00:00:00Z');
  return Number.isNaN(day.getTime()) ? null : <time dateTime={value}>{(compact ? compactDate : date).format(day)}</time>;
}

export function NewsSource({ post }: { post: NewsDetails }) {
  return <span className="community-news-source">
    {post.gameName && <GameMark name={post.gameName} />}
    <span>{post.gameName || (post.source === 'hoyolab' ? 'HoYoLAB' : 'Сообщество')}</span>
  </span>;
}

export function NewsCard({ post, search = '', index = 0, heading: Heading = 'h2' }: { post: NewsDetails; search?: string; index?: number; heading?: 'h2' | 'h3' }) {
  const titleId = useId();
  return <article className="community-news-card card-surface" ref={measureCard}>
    <Link className="community-news-card-link" to={'/news/' + encodeURIComponent(post.id)} state={{ newsSearch: search }} aria-labelledby={titleId}>
      <div className="community-news-cover">
        <NewsPreviewImage key={post.coverImage} post={post} priority={index === 0} eager={index < 4} backdrop fallback={
          <span className="community-news-cover-mark" aria-hidden="true">
            {post.source === 'hoyolab' || post.gameName ? <GameMark name={post.gameName ?? ''} /> : <img src="/assets/paimon-logo.svg" alt="" />}
          </span>
        } />
      </div>
      <div className="community-news-card-copy">
        <Heading id={titleId}>{post.title}</Heading>
        <div className="community-news-meta"><NewsSource post={post} /><NewsDate value={post.publishedAt} compact /></div>
      </div>
    </Link>
  </article>;
}

export function NewsCardSkeleton() {
  return <div className="community-news-card card-surface" ref={measureCard} aria-hidden="true">
    <div className="community-news-cover"><Skeleton fill /></div>
    <div className="community-news-card-copy">
      <div className="community-news-title-skeleton"><Skeleton width="90%" height="1.15rem" /><Skeleton width="64%" height="1.15rem" /></div>
      <Skeleton width="76%" height="1.25rem" />
    </div>
  </div>;
}
