import { lazy, Suspense, useState, type ReactNode } from 'react';
import type { Element, Root, RootContent } from 'hast';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import type { NewsDetails } from '../data/types';

const Markdown = lazy(() => import('react-markdown'));

export function newsWebUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value, 'https://murrlestia.ru');
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

type Picture = { src: string; alt: string };

function readImage(node: RootContent): Picture | null {
  if (node.type !== 'element' || node.tagName !== 'img' || typeof node.properties.src !== 'string') return null;
  const src = newsWebUrl(node.properties.src)?.href;
  const { alt } = node.properties;
  return src ? { src, alt: typeof alt === 'string' ? alt : '' } : null;
}

export function previewImages() {
  return (tree: Root) => {
    const images: Element[] = [];
    function visit(node: RootContent) {
      if (node.type !== 'element') return;
      if (readImage(node)) images.push(node);
      else node.children.forEach(visit);
    }

    tree.children.forEach(visit);
    tree.children = [{ type: 'element', tagName: 'div', properties: {}, children: images }];
  };
}

export function NewsPreviewImage({ post, priority = false, eager = false, backdrop = false, fallback = null }: {
  post: Pick<NewsDetails, 'coverImage' | 'coverAlt' | 'content'>;
  priority?: boolean;
  eager?: boolean;
  backdrop?: boolean;
  fallback?: ReactNode;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const primary = newsWebUrl(post.coverImage)?.href;

  function renderPicture({ src, alt }: Picture) {
    return <>
      {backdrop && <span className="home-news-tile-backdrop" aria-hidden="true" style={{ backgroundImage: `url(${JSON.stringify(src)})` }} />}
      <SmoothImage key={src} src={src} alt={backdrop ? '' : alt} priority={priority} loading={eager ? 'eager' : 'lazy'}
        onError={() => setFailed(previous => [...previous, src])} />
    </>;
  }

  if (primary && !failed.includes(primary)) return renderPicture({ src: primary, alt: post.coverAlt ?? '' });
  if (!post.content) return fallback;

  return <Suspense fallback={<Skeleton fill />}>
    <Markdown skipHtml rehypePlugins={[previewImages]} components={{
      div: ({ node }) => {
        const picture = node?.children.map(readImage).find(candidate => candidate && !failed.includes(candidate.src));
        return picture ? renderPicture(picture) : fallback;
      },
    }}>{post.content}</Markdown>
  </Suspense>;
}
