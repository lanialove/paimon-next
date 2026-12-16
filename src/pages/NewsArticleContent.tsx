import { Children, Suspense, lazy, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Cancel01Icon, PlayIcon, Search01Icon } from '@hugeicons/core-free-icons';
import type { Element, Root, RootContent } from 'hast';
import type { Components } from 'react-markdown';
import { ModalDialog } from '../components/ModalDialog';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { CONTROL_SPRING, detailHeroReveal, tapMotion } from '../components/siteMotion';
import type { NewsDetails } from '../data/types';
import { newsWebUrl as webUrl } from './NewsPreviewImage';

const Markdown = lazy(() => import('react-markdown'));
const videoLabel = 'Видео из публикации';
const originalLink = /(?:^|\r?\n[\t ]*\r?\n)(?:[\t ]*---[\t ]*\r?\n(?:[\t ]*\r?\n)*)?\[Открыть оригинал на HoYoLAB\]\((https:\/\/(?:www\.)?hoyolab\.com\/article\/\d+\/?(?:[?#][^\s)]*)?)\)[\t ]*$/i;

export function articleLink(href: string): { href: string; internal: boolean } | null {
  if (href.startsWith('#')) return { href, internal: true };
  const url = webUrl(href);
  if (!url) return null;
  const knownSite = url.hostname === 'murrlestia.ru' || url.hostname === 'next.murrlestia.ru';
  // Match only existing public routes. Attachments and the legacy editor
  // share path prefixes with React pages and must keep their original URLs.
  const migrated = /^\/(?:calendar|commands|help|insights|lore|wishes|account|account\/recovery\/reset|(?:media|news|tierlists)(?:\/\d+)?|users(?:\/[^/]+)?|characters(?:\/[^/]+)?|character-cards\/\d+)?\/?$/.test(url.pathname);
  if (url.hostname === 'murrlestia.ru' && /^\/characters\/\d+$/.test(url.pathname)) {
    return { href: url.pathname.replace('/characters/', '/character-cards/') + url.search + url.hash, internal: true };
  }
  return knownSite && migrated
    ? { href: url.pathname + url.search + url.hash, internal: true }
    : { href: url.href, internal: false };
}

export function prepareArticle(post: Pick<NewsDetails, 'source' | 'content' | 'href'>) {
  const content = post.content?.trim() ?? '';
  if (post.source !== 'hoyolab') return { content };

  // The importer appends the official link as its own final paragraph.
  const match = originalLink.exec(content);
  const body = match ? content.slice(0, match.index).trimEnd() : content;
  const source = webUrl(post.href);
  return {
    content: body.replace(/^[\t ]*▼[\t ]*YouTube[\t ]*\r?\n(?=(?:[\t ]*\r?\n)*\[Видео из публикации\])/gim, ''),
    original: match ? { href: match[1], label: 'Открыть на HoYoLAB' }
      : source?.hostname === 'murrlestia.ru' ? { href: source.href, label: 'Открыть на основном сайте' }
      : undefined,
  };
}

function youtubeVideoId(url: URL) {
  const host = url.hostname;
  let id: string | null | undefined;
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    id = url.pathname.split('/').filter(Boolean)[0];
  } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'].includes(host)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else id = url.pathname.match(/^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

function DirectVideo({ src, poster }: { src: string; poster?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="community-article-media-error">Видео недоступно. <a href={src}>Открыть видео</a></span>;
  return <video src={src} poster={poster} controls preload="metadata" playsInline onError={() => setFailed(true)}>
    Ваш браузер не поддерживает видео. <a href={src}>Открыть видео</a>.
  </video>;
}

function YouTubeVideo({ id, poster }: { id: string; poster?: string }) {
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  return <>
    {playing
      ? <iframe src={`https://www.youtube-nocookie.com/embed/${id}?rel=0&autoplay=1`} title={videoLabel}
          ref={frame => { frame?.focus({ preventScroll: true }); }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
      : <motion.button className="community-article-video-preview" type="button" onClick={() => setPlaying(true)}
          whileHover={reduced ? undefined : { scale: 1.01 }} whileTap={reduced ? undefined : { scale: 0.99 }} transition={CONTROL_SPRING}>
          {poster && <SmoothImage src={poster} alt="" priority onError={event => { event.currentTarget.hidden = true; }} />}
          <span className="button button-light"><HugeiconsIcon icon={PlayIcon} size={20} aria-hidden="true" />Смотреть видео</span>
        </motion.button>}
    <a className="community-article-video-source" href={`https://www.youtube.com/watch?v=${id}`}>Открыть на YouTube</a>
  </>;
}

export function ArticleLink({ href, children, poster }: { href?: string; children?: ReactNode; poster?: string }) {
  const label = Children.toArray(children).join('');
  const target = href && articleLink(href);
  if (!target) return <>{children}</>;

  if (label === videoLabel && target.href.startsWith('https://')) {
    const youtubeId = youtubeVideoId(new URL(target.href));
    return <span className="community-article-video">
      {youtubeId ? <YouTubeVideo key={youtubeId} id={youtubeId} poster={poster} />
        : <DirectVideo key={target.href} src={target.href} poster={poster} />}
    </span>;
  }
  if (target.internal && target.href === '/calendar' && label === 'Открыть календарь') {
    return <Link className="community-article-action button button-light" to={target.href}>{children}<HugeiconsIcon icon={ArrowRight01Icon} size={18} aria-hidden="true" /></Link>;
  }
  return target.internal ? <Link to={target.href}>{children}</Link> : <a href={target.href}>{children}</a>;
}

type ZoomImage = { src: string; alt: string; width: number };

export function ArticleImage({ src, alt = '', priority, linked, optional, width, height, onZoom }: {
  src?: string; alt?: string; priority: boolean; linked: boolean; optional: boolean;
  width?: number; height?: number; onZoom: (image: ZoomImage) => void;
}) {
  const reduced = useReducedMotion();
  const url = webUrl(src);
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [failed, setFailed] = useState(false);
  if (!url || failed) return optional ? null : <span className="community-article-media-error">Изображение недоступно</span>;

  const displayWidth = measuredWidth || width || 0;
  const style = displayWidth ? { '--article-image-width': `${displayWidth}px` } as CSSProperties : undefined;
  const image = <SmoothImage src={url.href} alt={alt} framed priority={priority} loading={priority ? 'eager' : 'lazy'}
    width={width} height={height}
    onLoad={event => setMeasuredWidth(event.currentTarget.naturalWidth)} onError={() => setFailed(true)} />;
  if (linked) return <span className="community-article-image" style={style}>{image}</span>;
  return <motion.button type="button" className="community-article-image community-article-image-button" style={style} disabled={!displayWidth}
    aria-label={alt ? `Увеличить изображение: ${alt}` : 'Увеличить изображение'}
    {...tapMotion(reduced, !displayWidth)}
    onClick={() => onZoom({ src: url.href, alt, width: displayWidth })}>
    {image}
    {!!displayWidth && <span className="community-article-image-icon"><HugeiconsIcon icon={Search01Icon} size={19} aria-hidden="true" /></span>}
  </motion.button>;
}

function ArticleZoom({ image, onClose }: { image: ZoomImage; onClose: () => void }) {
  const [fullSize, setFullSize] = useState(false);
  return <ModalDialog size="expanded" className="community-article-zoom" label="Просмотр изображения" onClose={onClose}>
    <div className="community-article-zoom-toolbar">
      <button type="button" className="button" aria-pressed={fullSize} onClick={() => setFullSize(value => !value)}>100%</button>
      <button type="button" className="button" onClick={onClose} aria-label="Закрыть просмотр" autoFocus>
        <HugeiconsIcon icon={Cancel01Icon} size={22} aria-hidden="true" />
      </button>
    </div>
    <div className="community-article-zoom-scroll" data-full-size={fullSize} tabIndex={0} role="region" aria-label="Изображение">
      <SmoothImage src={image.src} alt={image.alt} width={image.width} />
    </div>
  </ModalDialog>;
}

export function articleMedia(
  post: Pick<NewsDetails, 'coverImage' | 'coverAlt' | 'description'>,
  options?: { omitMedia?: boolean },
) {
  const omitMedia = options?.omitMedia ?? false;
  return () => (tree: Root) => {
    if (omitMedia) {
      function stripImages(children: RootContent[]): RootContent[] {
        const next: RootContent[] = [];
        for (const node of children) {
          if (node.type !== 'element') {
            next.push(node);
            continue;
          }
          if (node.tagName === 'h1') node.tagName = 'h2';
          if (node.tagName === 'img') continue;
          node.children = stripImages(node.children as RootContent[]) as typeof node.children;
          if ((node.tagName === 'p' || node.tagName === 'a') && !node.children.some(
            child => child.type === 'element' || (child.type === 'text' && child.value.trim()),
          )) {
            continue;
          }
          next.push(node);
        }
        return next;
      }
      tree.children = stripImages(tree.children);
      return;
    }

    const cover = webUrl(post.coverImage)?.href;
    let firstImage: Element | undefined;
    let hasBody = false;
    let includesCover = false;
    let firstVideo: Element | undefined;

    function visit(node: RootContent, linked = false) {
      if (node.type === 'text' && node.value.trim()) hasBody = true;
      if (node.type !== 'element') return;
      if (node.tagName === 'h1') node.tagName = 'h2';
      const [label] = node.children;
      if (!firstVideo && node.tagName === 'a' && node.children.length === 1 && label?.type === 'text' && label.value === videoLabel) {
        const href = node.properties.href;
        if (typeof href === 'string' && href.startsWith('https://') && articleLink(href)?.internal === false) firstVideo = node;
      }
      if (node.tagName === 'img' && typeof node.properties.src === 'string') {
        const src = webUrl(node.properties.src)?.href;
        if (!src) return;
        node.properties.dataArticlePriority = !firstImage;
        node.properties.dataArticleLinked = linked;
        hasBody = true;
        firstImage ??= node;
        includesCover ||= cover === src;
      }
      for (const child of node.children) visit(child, linked || node.tagName === 'a');
    }

    tree.children.forEach(node => visit(node));
    if (firstVideo && cover && !includesCover) firstVideo.properties.dataArticlePoster = cover;
    if (!hasBody && post.description?.trim()) {
      tree.children.push({ type: 'element', tagName: 'p', properties: {}, children: [{ type: 'text', value: post.description }] });
    }
    // Keep an explicit cover once, either in the story, as a video poster, or after the lead.
    if (cover && !includesCover && !firstVideo) {
      const image: Element = {
        type: 'element',
        tagName: 'img',
        properties: { src: cover, alt: post.coverAlt ?? '', dataArticlePriority: true, dataArticleOptional: true },
        children: [],
      };
      if (firstImage) firstImage.properties.dataArticlePriority = false;
      const lead = firstImage ? -1 : tree.children.findIndex(node => node.type === 'element' && node.tagName === 'p');
      tree.children.splice(lead + 1, 0, { type: 'element', tagName: 'p', properties: {}, children: [image] });
    }
  };
}

export function ArticleTextSkeleton() {
  return <div className="community-article-text-skeleton" aria-hidden="true">
    <Skeleton width="100%" height="1rem" /><Skeleton width="92%" height="1rem" /><Skeleton width="64%" height="1rem" />
  </div>;
}

export function NewsArticleContent({
  post,
  content,
  omitMedia = false,
}: {
  post: NewsDetails;
  content: string;
  omitMedia?: boolean;
}) {
  const reduced = useReducedMotion();
  const [image, setImage] = useState<ZoomImage | null>(null);
  const media = useMemo(() => articleMedia(post, { omitMedia }), [post, omitMedia]);
  const mediaDimensions = useMemo(() => {
    const dimensions = new Map<string, { width: number; height: number }>();
    for (const item of post.media ?? []) {
      const href = webUrl(item.url)?.href;
      if (href) dimensions.set(href, item);
    }
    return dimensions;
  }, [post.media]);
  const components = useMemo<Components>(() => ({
    a: ({ href, children, node }) => <ArticleLink href={href}
      poster={typeof node?.properties.dataArticlePoster === 'string' ? node.properties.dataArticlePoster : undefined}>{children}</ArticleLink>,
    img: omitMedia
      ? () => null
      : ({ src, alt, node }) => {
        const href = webUrl(typeof src === 'string' ? src : undefined)?.href;
        const dimensions = href ? mediaDimensions.get(href) : undefined;
        return <ArticleImage src={typeof src === 'string' ? src : undefined} alt={alt}
          width={dimensions?.width} height={dimensions?.height}
          priority={node?.properties.dataArticlePriority === true} linked={node?.properties.dataArticleLinked === true}
          optional={node?.properties.dataArticleOptional === true} onZoom={setImage} />;
      },
  }), [mediaDimensions, omitMedia]);
  return <motion.div className="community-article-body" {...detailHeroReveal(reduced, 0.16)}>
    <Suspense fallback={<ArticleTextSkeleton />}>
      <Markdown skipHtml rehypePlugins={[media]} components={components}>{content}</Markdown>
    </Suspense>
    <AnimatePresence>
      {image && <ArticleZoom image={image} onClose={() => setImage(null)} />}
    </AnimatePresence>
  </motion.div>;
}
