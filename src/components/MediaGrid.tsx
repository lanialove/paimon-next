import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { animate, motion, useReducedMotion } from 'motion/react';
import { Toggle } from '@base-ui/react/toggle';
import { HugeiconsIcon } from '@hugeicons/react';
import { FavouriteIcon, StarIcon, FullScreenIcon } from '@hugeicons/core-free-icons';
import type { MediaItem } from '../data/types';
import { artworkRow } from './galleryLayout';
import { MediaPreview, type MediaMeasure } from './MediaPreview';
import { Skeleton } from './Skeleton';
import { SmoothImage } from './SmoothImage';
import { VideoPlayer } from './VideoPlayer';
import { getVideoSource, hasDistinctPosterUrl } from './videoPreview';

const SKELETON_RATIOS = ['3 / 4', '4 / 5', '1 / 1', '4 / 3', '2 / 3', '3 / 4', '16 / 10'] as const;

function Reaction({ item, saved }: { item: MediaItem; saved?: boolean }) {
  const label = saved ? 'Избранное' : 'Нравится';
  const key = 'paimon:' + (saved ? 'saved:' : 'liked:') + item.id;
  const [pressed, setPressed] = useState(() => {
    try { return localStorage.getItem(key) === '1'; } catch { return false; }
  });

  function change(next: boolean) {
    setPressed(next);
    try {
      if (next) localStorage.setItem(key, '1');
      else localStorage.removeItem(key);
    } catch { /* The toggle still works when browser storage is unavailable. */ }
  }

  return <Toggle className="reaction" aria-label={label} title={label} pressed={pressed} onPressedChange={change}>
    <HugeiconsIcon icon={saved ? StarIcon : FavouriteIcon} size={20} fill={pressed ? 'currentColor' : 'none'} />
  </Toggle>;
}

function Artwork({ item, search, eager, onMeasure }: { item: MediaItem; search: string; eager?: boolean; onMeasure: MediaMeasure }) {
  const prefix = item.kind === 'video' ? 'Открыть видео: ' : 'Открыть: ';
  return <article className="art-tile" data-art-id={item.id}>
    <Link to={'/media/' + item.id + search} aria-label={prefix + item.alt}>
      <MediaPreview item={item} eager={eager} onMeasure={onMeasure} />
    </Link>
  </article>;
}

function SelectedArtwork({ item, search, onView, onMeasure }: { item: MediaItem; search: string; onView?: () => void; onMeasure: MediaMeasure }) {
  const reduced = useReducedMotion();
  const videoSrc = item.kind === 'video' ? getVideoSource(item) : '';
  const videoPoster = item.kind === 'video' && hasDistinctPosterUrl(item) ? item.image : undefined;

  return <motion.article className="selected-art" data-art-id={item.id} aria-label={item.alt}
    style={{ '--image-ratio': (item.width ?? 1200) / (item.height ?? 900) } as CSSProperties}
    initial={{ opacity: 0, y: reduced ? 0 : 12 }} animate={{ opacity: 1, y: 0 }}
    transition={{ duration: reduced ? 0 : 0.32, ease: 'easeOut' }}>
    {item.kind === 'video' && videoSrc
      ? <div className="selected-video-wrap">
          <VideoPlayer
            src={videoSrc}
            poster={videoPoster}
            title={item.alt}
            width={item.width}
            height={item.height}
            variant="card"
            onMeasure={(w, h) => onMeasure(item.id, w, h)}
          />
        </div>
      : <div className="selected-image-wrap"><Link className="selected-image" to={'/media' + search} aria-label="Свернуть материал" title="Свернуть материал">
          <motion.div
            initial={{ scale: reduced ? 1 : 0.94 }}
            animate={{ scale: 1 }}
            transition={{ duration: reduced ? 0 : 0.4, ease: 'easeOut' }}
          >
            <SmoothImage
              src={item.image}
              width={item.width ?? 1200}
              height={item.height ?? 900}
              alt={item.alt}
              priority
              skeletonShape="inherit"
              onLoad={event => onMeasure(item.id, event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
            />
          </motion.div>
        </Link>{item.kind === 'photo' && onView && <button className="open-viewer" type="button" onClick={onView} aria-label="Открыть изображение на весь экран" title="Открыть на весь экран"><HugeiconsIcon icon={FullScreenIcon} size={20} /></button>}</div>}
    <motion.div className="art-info" initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }}>
      {item.author?.avatar && (
        <SmoothImage framed frameClassName="artist-avatar" skeletonShape="circle" src={item.author.avatar} alt="" />
      )}
      <h2>{item.author?.name ?? 'Автор не указан'}</h2>
      <div className="art-actions">
        {item.author && <Link className="artist-profile" to={item.author.href}>Профиль</Link>}
        <Reaction item={item} /><Reaction item={item} saved />
      </div>
      <div className="art-tags">{item.tags.map(tag => <Link key={tag} to={'/media?tag=' + encodeURIComponent(tag)}>#{tag}</Link>)}</div>
      {item.kind === 'link' && item.sourceUrl && <a href={item.sourceUrl}>Открыть ссылку</a>}
      {item.kind === 'video' && (
        <div className="art-secondary-actions">
          {onView && <button type="button" className="art-text-action" onClick={onView}>Открыть в просмотрщике</button>}
          <Link className="art-text-action" to={'/media' + search}>Свернуть</Link>
        </div>
      )}
    </motion.div>
  </motion.article>;
}

// Every item belongs to the same grid. Measuring the children gives the grid
// enough rows to wrap images of different proportions without cropping them.
function useMasonry(items: MediaItem[], selectedId?: string) {
  const root = useRef<HTMLDivElement>(null);
  const positions = useRef<Map<string, DOMRect> | null>(null);
  const previousSelected = useRef<string | undefined>(undefined);
  const animations = useRef<ReturnType<typeof animate>[]>([]);
  const reduced = useReducedMotion();

  function rememberPositions(event: React.MouseEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (!target.closest('.art-tile a, .selected-image')) return;
    animations.current.forEach(animation => animation.complete());
    animations.current = [];
    positions.current = new Map(Array.from(root.current?.children ?? [], child => [
      (child as HTMLElement).dataset.artId!, child.getBoundingClientRect(),
    ]));
  }

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const previous = positions.current;
    positions.current = null;
    const selectedCard = element.querySelector<HTMLElement>('.selected-art');
    const update = () => {
      const styles = getComputedStyle(element);
      const gap = parseFloat(styles.columnGap) || 0;
      const columns = Number(styles.getPropertyValue('--columns')) || 7;
      if (selectedCard && selectedId) {
        const normalColumns = columns === 6 ? 7 : columns;
        selectedCard.style.gridRowStart = String(artworkRow(items, selectedId, normalColumns, element.clientWidth, gap));
      }
      for (const child of element.children) {
        const card = child as HTMLElement;
        card.style.gridRowEnd = 'span ' + Math.ceil(card.getBoundingClientRect().height + gap);
      }
    };
    update();
    if (selectedCard && selectedId !== previousSelected.current) {
      const box = selectedCard.getBoundingClientRect();
      const margin = parseFloat(getComputedStyle(selectedCard).scrollMarginTop) || 0;
      const clicked = previous?.has(selectedId!);
      if (box.top < margin || box.top > window.innerHeight * 0.5) {
        selectedCard.scrollIntoView({ block: 'start', behavior: reduced || !clicked ? 'instant' : 'smooth' });
      }
    } else if (!selectedCard && previousSelected.current && previous) {
      const origin = previous.get(previousSelected.current);
      const tile = Array.from(element.children).find(child => (child as HTMLElement).dataset.artId === previousSelected.current);
      if (origin && tile) window.scrollBy({ top: tile.getBoundingClientRect().top - origin.top, behavior: 'instant' });
    }
    previousSelected.current = selectedId;
    if (previous && !reduced) {
      for (const child of element.querySelectorAll<HTMLElement>('.art-tile')) {
        const before = previous.get(child.dataset.artId!);
        if (!before) continue;
        const after = child.getBoundingClientRect();
        const dy = before.top - after.top;
        const sameColumn = Math.abs(before.left - after.left) < 2;
        if (sameColumn && Math.abs(dy) < 2) continue;
        // Nearby cards slide within their column; distant moves and column
        // changes enter locally instead of flying across the whole canvas.
        const nearby = sameColumn && Math.abs(dy) <= 180;
        const fromY = nearby ? dy : Math.sign(dy || 1) * 16;
        animations.current.push(animate(child, { y: [fromY, 0], opacity: [nearby ? 1 : 0.55, 1] },
          { duration: 0.36, ease: [0.22, 1, 0.36, 1] }));
      }
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  }, [items, selectedId, reduced]);
  return { root, rememberPositions };
}

export function MediaGridSkeleton({ count = 14, label }: { count?: number; label?: string }) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const update = () => {
      const gap = parseFloat(getComputedStyle(element).columnGap) || 0;
      for (const child of element.children) {
        const card = child as HTMLElement;
        card.style.gridRowEnd = 'span ' + Math.ceil(card.getBoundingClientRect().height + gap);
      }
    };
    update();
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    });
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [count]);

  return (
    <div aria-busy="true">
      {label && <span className="sr-only" role="status">{label}</span>}
      <div ref={root} className="art-wall">
        {Array.from({ length: count }, (_, index) => (
          <div className="art-tile" key={index} aria-hidden="true">
            <Skeleton shape="art" aspectRatio={SKELETON_RATIOS[index % SKELETON_RATIOS.length]} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function MediaGrid({
  items,
  selected,
  search = '',
  eagerCount = 8,
  onView,
}: {
  items: MediaItem[];
  selected?: MediaItem | null;
  search?: string;
  eagerCount?: number;
  onView?: () => void;
}) {
  const [dimensions, setDimensions] = useState<Record<string, { width: number; height: number }>>({});
  const onMeasure = useCallback<MediaMeasure>((id, width, height) => {
    if (!width || !height) return;
    setDimensions(current => current[id]?.width === width && current[id]?.height === height
      ? current
      : { ...current, [id]: { width, height } });
  }, []);
  const measuredItems = items.map(item => dimensions[item.id] ? { ...item, ...dimensions[item.id] } : item);
  const measuredSelected = selected ? measuredItems.find(item => item.id === selected.id) ?? selected : null;
  const { root, rememberPositions } = useMasonry(measuredItems, measuredSelected?.id);
  const tiles = measuredItems.filter(item => item.id !== selected?.id);

  return <div ref={root} onClickCapture={rememberPositions} className={'art-wall' + (selected ? ' expanded' : '')}>
    {measuredSelected && <SelectedArtwork item={measuredSelected} key={measuredSelected.id} search={search} onView={onView} onMeasure={onMeasure} />}
    {tiles.map((item, index) => (
      <Artwork item={item} search={search} eager={index < eagerCount} key={item.id} onMeasure={onMeasure} />
    ))}
  </div>;
}
