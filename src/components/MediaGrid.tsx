import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { flushSync } from 'react-dom';
import { animate, motion, useReducedMotion } from 'motion/react';
import { Toggle } from '@base-ui/react/toggle';
import { HugeiconsIcon } from '@hugeicons/react';
import { FavouriteIcon, StarIcon, FullScreenIcon } from '@hugeicons/core-free-icons';
import type { MediaItem } from '../data/types';
import { artworkRow, layoutGallery, visibleGalleryPositions } from './galleryLayout';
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

  return <motion.article className="selected-art" data-art-id={item.id} aria-label={item.alt} tabIndex={-1}
    style={{ '--image-ratio': (item.width ?? 1200) / (item.height ?? 900) } as CSSProperties}
    initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 12 }} animate={{ opacity: 1, y: 0 }}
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
        const row = String(artworkRow(items, selectedId, normalColumns, element.clientWidth, gap));
        if (selectedCard.style.gridRowStart !== row) selectedCard.style.gridRowStart = row;
      }
      for (const child of element.children) {
        const card = child as HTMLElement;
        const rowEnd = 'span ' + Math.ceil(card.getBoundingClientRect().height + gap);
        if (card.style.gridRowEnd !== rowEnd) card.style.gridRowEnd = rowEnd;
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
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    });
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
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

function StaticMediaGrid({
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


/** Virtualized only on the gallery page; the home showcase keeps its grid. */
function VirtualMediaGrid({ items, selected, search = '', eagerCount = 8, onView }: {
  items: MediaItem[]; selected?: MediaItem | null; search?: string; eagerCount?: number; onView?: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState<Record<string, { width: number; height: number }>>({});
  const [geometry, setGeometry] = useState({ width: 0, columns: 7, gap: 0, span: 3 });
  const [viewport, setViewport] = useState({ top: 0, bottom: 0 });
  const [panelHeight, setPanelHeight] = useState(0);
  const [focusedId, setFocusedId] = useState<string>();
  const anchor = useRef<{ id: string; top: number } | null>(null);
  const previousSelection = useRef<string | undefined>(undefined);
  const previousLayout = useRef<ReturnType<typeof layoutGallery> | null>(null);
  const opening = useRef<{ id: string; top: number; keyboard: boolean } | null>(null);
  const animations = useRef<ReturnType<typeof animate>[]>([]);
  const reduced = useReducedMotion();
  const sourceItems = useRef({ items, selected });
  sourceItems.current = { items, selected };
  const measured = useMemo(() => items.map(item => dimensions[item.id] ? { ...item, ...dimensions[item.id] } : item), [items, dimensions]);
  const list = useMemo(() => selected && !measured.some(item => item.id === selected.id)
    ? [{ ...selected, ...dimensions[selected.id] }, ...measured] : measured, [measured, selected, dimensions]);
  const measuredSelected = selected ? list.find(item => item.id === selected.id) : undefined;
  const layout = useMemo(() => layoutGallery(list, geometry.columns, geometry.width, geometry.gap,
    measuredSelected ? { id: measuredSelected.id, height: panelHeight, span: geometry.span, normalColumns: geometry.columns === 6 ? 7 : geometry.columns } : undefined),
    [list, geometry, measuredSelected, panelHeight]);

  const updateViewport = useCallback(() => {
    const node = root.current;
    if (!node) return;
    const top = -node.getBoundingClientRect().top;
    setViewport(current => Math.abs(current.top - top) < 0.5 && current.bottom === top + window.innerHeight
      ? current : { top, bottom: top + window.innerHeight });
  }, []);
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    let frame = 0;
    const update = () => {
      const styles = getComputedStyle(node);
      const columns = Number(styles.getPropertyValue('--columns')) || 7;
      const gap = parseFloat(styles.columnGap) || 0;
      const span = window.innerWidth <= 600 ? 2 : window.innerWidth <= 960 ? 2 : 3;
      setGeometry(current => current.width === node.clientWidth && current.columns === columns && current.gap === gap && current.span === span
        ? current : { width: node.clientWidth, columns, gap, span });
      updateViewport();
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(node);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); };
  }, [updateViewport, Boolean(selected)]);

  const onMeasure = useCallback<MediaMeasure>((id, width, height) => {
    if (!(width > 0 && height > 0)) return;
    const source = sourceItems.current.items.find(item => item.id === id) ?? sourceItems.current.selected;
    if (source?.id === id && source.width && source.height && source.width > 0 && source.height > 0) return;
    setDimensions(current => {
      if (current[id]?.width === width && current[id]?.height === height) return current;
      const node = root.current;
      if (node && !anchor.current) {
        const visible = Array.from(node.querySelectorAll<HTMLElement>('.art-tile'))
          .filter(card => card.getBoundingClientRect().bottom > 0 && card.getBoundingClientRect().top < window.innerHeight)
          .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
        if (visible?.dataset.artId) anchor.current = { id: visible.dataset.artId, top: visible.getBoundingClientRect().top };
      }
      return { ...current, [id]: { width, height } };
    });
  }, []);

  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const selectedId = measuredSelected?.id;
    const oldId = previousSelection.current;
    const oldLayout = previousLayout.current;
    if (oldId !== selectedId) {
      animations.current.forEach(animation => animation.complete());
      animations.current = [];
    }
    if (oldId && !selectedId && oldLayout) {
      const old = oldLayout.positions.find(position => position.id === oldId);
      const now = layout.positions.find(position => position.id === oldId);
      const tile = Array.from(node.querySelectorAll<HTMLElement>('.art-tile')).find(card => card.dataset.artId === oldId);
      if (tile && opening.current?.id === oldId) {
        window.scrollBy({ top: tile.getBoundingClientRect().top - opening.current.top, behavior: 'instant' });
      } else if (old && now) window.scrollBy({ top: now.y - old.y, behavior: 'instant' });
      tile?.querySelector<HTMLAnchorElement>('a')?.focus({ preventScroll: true });
      opening.current = null;
    } else if (selectedId && selectedId !== oldId) {
      const panel = node.querySelector<HTMLElement>('.selected-art');
      if (panel) {
        const box = panel.getBoundingClientRect();
        const margin = parseFloat(getComputedStyle(panel).scrollMarginTop) || 0;
        if (box.top < margin || box.top > window.innerHeight * 0.5) panel.scrollIntoView({ block: 'start', behavior: !reduced && opening.current?.id === selectedId && !opening.current.keyboard ? 'smooth' : 'instant' });
        if (opening.current?.id === selectedId && opening.current.keyboard) panel.focus({ preventScroll: true });
      }
    } else if (anchor.current) {
      const card = Array.from(node.querySelectorAll<HTMLElement>('.art-tile')).find(el => el.dataset.artId === anchor.current?.id);
      if (card) window.scrollBy({ top: card.getBoundingClientRect().top - anchor.current.top, behavior: 'instant' });
    }
    if (oldId !== selectedId && oldLayout && !reduced) {
      for (const wrapper of Array.from(node.children) as HTMLElement[]) {
        const tile = wrapper.querySelector<HTMLElement>('.art-tile');
        if (!tile?.dataset.artId) continue;
        const before = oldLayout.positions.find(position => position.id === tile.dataset.artId);
        const after = layout.positions.find(position => position.id === tile.dataset.artId);
        if (!before || !after) continue;
        if (tile.dataset.artId === oldId) {
          animations.current.push(animate(tile, { opacity: [0.55, 1] }, { duration: 0.36, ease: 'easeOut' }));
          continue;
        }
        const dy = before.y - after.y;
        const nearby = Math.abs(before.x - after.x) < 2 && Math.abs(dy) <= 180;
        animations.current.push(animate(tile, { y: [nearby ? dy : Math.sign(dy || 1) * 16, 0], opacity: [nearby ? 1 : 0.55, 1] },
          { duration: 0.36, ease: [0.22, 1, 0.36, 1] }));
      }
    }
    anchor.current = null;
    previousSelection.current = selectedId;
    previousLayout.current = layout;
    updateViewport();
  }, [layout, measuredSelected?.id, reduced, updateViewport]);

  useLayoutEffect(() => {
    const panel = root.current?.querySelector<HTMLElement>('.selected-art');
    if (!panel) { setPanelHeight(0); return; }
    const update = () => setPanelHeight(panel.getBoundingClientRect().height);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [measuredSelected?.id, geometry.width, geometry.columns]);

  const visible = visibleGalleryPositions(layout.positions, viewport.top, viewport.bottom);
  const rendered = new Set(visible.map(position => position.id));
  if (focusedId) rendered.add(focusedId);
  if (measuredSelected) rendered.add(measuredSelected.id);
  if (!measuredSelected && previousSelection.current) rendered.add(previousSelection.current);
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    const tile = (event.target as HTMLElement).closest<HTMLElement>('.art-tile');
    if (!tile) return;
    const index = list.findIndex(item => item.id === tile.dataset.artId);
    const next = list[index + (event.shiftKey ? -1 : 1)];
    if (!next || rendered.has(next.id) || next.id === measuredSelected?.id) return;
    event.preventDefault();
    flushSync(() => setFocusedId(next.id));
    const nextTile = Array.from(root.current?.querySelectorAll<HTMLElement>('.art-tile') ?? []).find(card => card.dataset.artId === next.id);
    nextTile?.querySelector<HTMLAnchorElement>('a')?.focus();
  }
  return <div ref={root} className={'art-wall art-wall--virtual' + (selected ? ' expanded' : '')}
    style={{ height: layout.height }} onKeyDown={handleKeyDown}
    onClickCapture={event => {
      const link = (event.target as HTMLElement).closest<HTMLElement>('.art-tile a');
      const tile = link?.closest<HTMLElement>('.art-tile');
      if (!tile?.dataset.artId || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      animations.current.forEach(animation => animation.complete());
      animations.current = [];
      const box = tile.getBoundingClientRect();
      const keyboard = event.detail === 0;
      // Keyboard focus can arrive while the browser is still smoothly scrolling.
      // Do not restore an off-screen intermediate position on close.
      const top = keyboard && (box.bottom <= 0 || box.top >= window.innerHeight || box.top < 0)
        ? 80 : box.top;
      opening.current = { id: tile.dataset.artId, top, keyboard };
    }}
    onFocusCapture={event => setFocusedId((event.target as HTMLElement).closest<HTMLElement>('.art-tile')?.dataset.artId)}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusedId(undefined); }}>
    {layout.positions.filter(position => rendered.has(position.id)).map(position => {
      const item = list[position.index];
      const style: CSSProperties = { position: 'absolute', left: position.x, top: position.y, width: position.width };
      return <div key={item.id} style={style}>
        {item.id === measuredSelected?.id
          ? <SelectedArtwork item={item} search={search} onView={onView} onMeasure={onMeasure} />
          : <Artwork item={item} search={search} eager={position.index < eagerCount} onMeasure={onMeasure} />}
      </div>;
    })}
  </div>;
}

export function MediaGrid(props: { items: MediaItem[]; selected?: MediaItem | null; search?: string; eagerCount?: number; onView?: () => void; virtual?: boolean }) {
  return props.virtual ? <VirtualMediaGrid {...props} /> : <StaticMediaGrid {...props} />;
}
