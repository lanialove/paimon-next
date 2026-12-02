import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDownDoubleIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { motion } from 'motion/react';
import { legacyHref } from '../app/navigation';
import { MediaGrid, MediaGridSkeleton } from '../components/MediaGrid';
import { Skeleton } from '../components/Skeleton';
import { repository } from '../data/repository';
import type { MediaItem, NewsItem } from '../data/types';

const formatDate = (value: string) => new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'));
const newsHref = legacyHref('/news');

export function HomePage({ openSearch }: { openSearch: () => void }) {
  const [media, setMedia] = useState<MediaItem[] | null>(null);
  const [news, setNews] = useState<NewsItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    document.title = 'Paimon — летопись сообщества';
    let active = true;
    Promise.all([repository.listMediaPage({ sort: 'newest' }), repository.listNews()])
      .then(([result, posts]) => { if (active) { setMedia(result.items.slice(0, 6)); setNews(posts); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  return <main id="main">
    <section className="hero" aria-labelledby="hero-title">
      <motion.div className="hero-copy" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <h1 id="hero-title">Летопись нашего <em>Тейвата<span className="hero-underline" aria-hidden="true" /></em></h1>
        <div className="hero-actions">
          <Link to="/media" className="button button-light squircle">Галерея</Link>
          <Link to="/users" className="button button-light squircle">Игроки</Link>
          <button className="button button-glass icon-button squircle" aria-label="Поиск" onClick={openSearch}><HugeiconsIcon icon={Search01Icon} size={20} /></button>
        </div>
      </motion.div>
      <a className="hero-scroll" href="#hello"><span>Внизу ещё есть</span><HugeiconsIcon icon={ArrowDownDoubleIcon} size={24} /></a>
    </section>
    <section className="intro section" id="hello">
      <div className="intro-content">
        <img className="intro-avatar" src="/assets/paimon-avatar.png" alt="" width="72" height="72" />
        <div><h2>Паймон на связи!</h2>
          <p>Для меня сделали самый настоящий сайт!</p>
          <p>Тут есть всё-всё! Рисунки, видео, лор и мемы. Даже помолиться можно! А ещё мы записали персонажей и участников. Вы тут все вместе прямо как в одном домике!</p>
          <p>В общем это очень удобное место, чтобы следить за событиями и смотреть разные забавные картинки. Вот так вот!</p>
        </div>
      </div>
      <div className="sparkles" aria-hidden="true">✧ &nbsp; ✧ &nbsp; ✧</div>
    </section>
    {failed && <div className="section load-error" role="status">Не удалось загрузить материалы. Попробуйте обновить страницу.</div>}
    {!failed && (news === null || news.length > 0) && <section className="content-section section" aria-labelledby="news-title" aria-busy={news === null}>
      <div className="section-heading"><div><p className="section-kicker">Новости сообщества</p><h2 id="news-title">Что нового?</h2></div>{newsHref && <a className="text-link" href={newsHref}>Все новости</a>}</div>
      <div className="news-list">
        {news === null
          ? Array.from({ length: 3 }, (_, index) => (
              <div className="news-item news-item--skeleton" key={index} aria-hidden="true">
                <Skeleton width="7.5rem" height="1rem" shape="pill" />
                <div className="news-item-skeleton-copy">
                  <Skeleton width="min(26rem, 78%)" height="1.65rem" />
                  <Skeleton width="100%" height="1rem" />
                  <Skeleton width="72%" height="1rem" />
                </div>
              </div>
            ))
          : news.map(post => <article className="news-item" key={post.id}><time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time><div><h3>{post.href ? <a href={post.href}>{post.title}</a> : post.title}</h3><p>{post.description}</p></div></article>)}
      </div>
    </section>}
    {!failed && (media === null || media.length > 0) && <section className="content-section section home-gallery" aria-labelledby="gallery-title" aria-busy={media === null}>
      <div className="section-heading"><div><p className="section-kicker">Коллекция сообщества</p><h2 id="gallery-title">Недавно в галерее</h2></div><Link className="text-link" to="/media">Вся галерея</Link></div>
      {media === null ? <MediaGridSkeleton count={6} /> : <MediaGrid items={media} eagerCount={6} />}
    </section>}
  </main>;
}
