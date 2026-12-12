import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowUpRight01Icon, UserIcon } from '@hugeicons/core-free-icons';
import { Skeleton } from '../components/Skeleton';
import { PublicAvatar } from '../components/PublicAvatar';
import { PageState } from '../components/PageState';
import {
  CONTROL_SPRING,
  backButtonTransition,
  backButtonVariants,
  detailHeroReveal,
  detailSectionReveal,
  tapMotion,
  useHoverNudge,
} from '../components/siteMotion';
import { repository } from '../data/repository';
import type { NewsDetails, PlayerSummary } from '../data/types';
import { ArticleTextSkeleton, NewsArticleContent, prepareArticle } from './NewsArticleContent';
import { NewsDate, NewsSource } from './NewsCard';
import './news.css';

const MotionLink = motion.create(Link);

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
          <span className="community-news-avatar"><PublicAvatar src={author.avatar} alt="" fallback={<HugeiconsIcon icon={UserIcon} size={17} aria-hidden="true" />} /></span>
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
      setState({ status: 'ready', id, post });
      document.title = post.title + ' — Paimon';
      if (post.authorSlug) {
        const author = await repository.listPlayers().then(authors => authors.find(entry => entry.slug === post.authorSlug)).catch(() => undefined);
        if (active && author) setState({ status: 'ready', id, post, author });
      }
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
