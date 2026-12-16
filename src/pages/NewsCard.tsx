import { useEffect, useId, useRef, useState } from 'react';
import { loadNewsPreview } from './newsPreviews';
import { rememberNewsCard } from './newsReturn';
import { Link, useLocation } from 'react-router';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { measureCard } from '../components/measureCard';
import { Skeleton } from '../components/Skeleton';
import { CARD_SPRING, MEDIA_SPRING, cardHoverVariants, mediaZoomVariants } from '../components/siteMotion';
import type { NewsDetails, NewsItem } from '../data/types';
import { GameMark } from './CalendarGameMark';
import { NewsPreviewImage } from './NewsPreviewImage';
import './news-card.css';

const date = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const compactDate = new Intl.DateTimeFormat('ru', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
export function NewsDate({ value, compact = false }: { value: string; compact?: boolean }) {
  const day = new Date(value.slice(0, 10) + 'T00:00:00Z');
  return Number.isNaN(day.getTime()) ? null : <time dateTime={value}>{(compact ? compactDate : date).format(day)}</time>;
}

export function NewsSource({ post }: { post: NewsItem }) {
  return <span className="community-news-source">
    {post.gameName && <GameMark name={post.gameName} />}
    <span>{post.gameName || (post.source === 'hoyolab' ? 'HoYoLAB' : 'Сообщество')}</span>
  </span>;
}

const newsCardVariants = cardHoverVariants(-4);
const newsCoverVariants = mediaZoomVariants(1.04);

export function NewsCard({ post, search = '', index = 0, home = false }: {
  post: NewsItem | NewsDetails;
  search?: string;
  index?: number;
  home?: boolean;
}) {
  const titleId = useId();
  const Heading = home ? 'h3' : 'h2';
  const location = useLocation();
  const link = useRef<HTMLAnchorElement>(null);
  const near = useInView(link, { once: true, margin: '160px' });
  const [detail, setDetail] = useState<NewsDetails | null>();
  const supplied = 'content' in post;
  useEffect(() => {
    if (!near || supplied) return;
    const controller = new AbortController();
    loadNewsPreview(post.id, controller.signal).then(result => {
      if (!controller.signal.aborted) setDetail(result);
    }).catch(() => {
      if (!controller.signal.aborted) setDetail({ ...post, content: '', tags: [] });
    });
    return () => controller.abort();
  }, [post, near, supplied]);
  const preview = supplied ? post : detail;
  const reduced = useReducedMotion();
  if (preview === null) return null;
  return <motion.article
    className={home ? 'home-news-story' : 'community-news-card card-surface'}
    ref={home ? undefined : measureCard}
    initial="rest"
    whileHover={reduced ? undefined : 'hover'}
    whileTap={reduced ? undefined : 'tap'}
    variants={newsCardVariants}
    transition={CARD_SPRING}
  >
    <Link ref={link} id={'news-link-' + post.id} onClick={event => {
      if (!home && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) rememberNewsCard(location.key, post.id);
    }} className={home ? 'home-news-link' : 'community-news-card-link'} to={'/news/' + encodeURIComponent(post.id)} state={{ newsSearch: search }} aria-labelledby={titleId}>
      <div ref={home ? measureCard : undefined} className={home ? 'community-news-cover card-surface' : 'community-news-cover'}>
        <motion.div className="community-news-cover-media" variants={newsCoverVariants} transition={MEDIA_SPRING}>
          {preview ? <NewsPreviewImage key={preview.coverImage} post={preview} priority={index === 0} eager={index < 4} backdrop fallback={
            <span className="community-news-cover-mark" aria-hidden="true">
              {post.source === 'hoyolab' || post.gameName ? <GameMark name={post.gameName ?? ''} /> : <img src="/assets/paimon-logo.svg" alt="" />}
            </span>
          } /> : <Skeleton fill />}
        </motion.div>
      </div>
      <div className={home ? 'home-news-copy' : 'community-news-card-copy'}>
        <Heading id={titleId}>{post.title}</Heading>
        <div className="community-news-meta"><NewsSource post={post} /><NewsDate value={post.publishedAt} compact /></div>
      </div>
    </Link>
  </motion.article>;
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
