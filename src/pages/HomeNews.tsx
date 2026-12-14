import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight02Icon, News01Icon } from '@hugeicons/core-free-icons';
import { InlineState } from '../components/InlineState';
import type { NewsItem } from '../data/types';
import { NewsCard } from './NewsCard';

export function HomeNews({ posts }: { posts: NewsItem[] }) {
  if (!posts.length) return <InlineState kind="empty" title="Новостей пока нет" />;

  return <>
    <div className="home-news-grid">
      {posts.map((post, index) => <NewsCard key={post.id} post={post} index={index} home />)}
    </div>
    <Link className="home-news-all button" to="/news">
      <HugeiconsIcon icon={News01Icon} size={19} aria-hidden="true" />
      Все новости
      <HugeiconsIcon icon={ArrowRight02Icon} size={18} aria-hidden="true" />
    </Link>
  </>;
}
