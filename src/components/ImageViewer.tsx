import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon, Cancel01Icon, Copy01Icon, Download01Icon, Link01Icon, UserIcon } from '@hugeicons/core-free-icons';
import type { MediaItem } from '../data/types';
import { Skeleton } from './Skeleton';
import { PublicAvatar } from './PublicAvatar';
import { StatusPill, type StatusPillNotice } from './StatusPill';
import { VideoPlayer } from './VideoPlayer';
import { getVideoSource, hasDistinctPosterUrl } from './videoPreview';

export function ImageViewer({ item, items, onClose, onSelect }: { item: MediaItem; items: MediaItem[]; onClose: () => void; onSelect: (item: MediaItem) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const backgroundPress = useRef<{ x: number; y: number; id: number } | null>(null);
  const [status, setStatus] = useState<StatusPillNotice | null>(null);
  const statusSequence = useRef(0);
  const [authorOpen, setAuthorOpen] = useState(false);
  const authorRef = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const [loadedImageId, setLoadedImageId] = useState<string | null>(null);
  const stageImgRef = useRef<HTMLImageElement>(null);
  const reduced = useReducedMotion();
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mediaList = items.filter(entry => entry.kind === 'photo' || entry.kind === 'video');
  if (!mediaList.some(entry => entry.id === item.id)) mediaList.unshift(item);
  const index = mediaList.findIndex(entry => entry.id === item.id);
  const previous = index > 0 ? mediaList[index - 1] : undefined;
  const next = index < mediaList.length - 1 ? mediaList[index + 1] : undefined;
  const isVideo = item.kind === 'video';
  const downloadHref = isVideo ? getVideoSource(item) : item.image;

  useEffect(() => {
    const node = dialog.current!;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    node.showModal();
    return () => {
      clearTimeout(closeTimer.current);
      node.close();
      document.body.style.overflow = oldOverflow;
      // Paging can unmount the button that opened the dialog. In that case
      // return keyboard users to the currently selected card instead.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) {
          document.querySelector<HTMLElement>('.art-wall--virtual .selected-art')?.focus({ preventScroll: true });
        }
      });
    };
  }, []);
  useEffect(() => {
    setStatus(null);
    setAuthorOpen(false);
    setLoadedImageId(null);
  }, [item.id]);
  useLayoutEffect(() => {
    const node = stageImgRef.current;
    if (!isVideo && node?.complete && node.naturalWidth > 0) setLoadedImageId(item.id);
  }, [isVideo, item.id, item.image]);

  function notify(message: string, tone: 'success' | 'download' | 'error') {
    setStatus({ id: ++statusSequence.current, message, tone });
  }

  function closeViewer() {
    if (closing) return;
    if (reduced) { onClose(); return; }
    setClosing(true);
    closeTimer.current = setTimeout(onClose, 180);
  }

  function isSafeArea(x: number, y: number) {
    const safeMargin = 32;
    return Array.from(dialog.current?.querySelectorAll('.viewer-stage img, .viewer-stage .video-player, .viewer-actions > *, .viewer-author-popover, .viewer-close, .viewer-arrow') ?? []).some(element => {
      const box = element.getBoundingClientRect();
      return x >= box.left - safeMargin && x <= box.right + safeMargin && y >= box.top - safeMargin && y <= box.bottom + safeMargin;
    });
  }

  async function copyImage() {
    try {
      const response = await fetch(item.image);
      if (!response.ok) throw new Error();
      const bitmap = await createImageBitmap(await response.blob());
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width; canvas.height = bitmap.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error();
      context.drawImage(bitmap, 0, 0); bitmap.close();
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      notify('Скопировано', 'success');
    } catch { notify('Не удалось скопировать', 'error'); }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      notify('Ссылка скопирована', 'success');
    } catch {
      notify('Не удалось скопировать', 'error');
    }
  }

  return <dialog ref={dialog} className={'image-viewer' + (closing ? ' is-closing' : '')} aria-label={isVideo ? 'Просмотр видео' : 'Просмотр изображения'} onCancel={event => {
    event.preventDefault();
    event.stopPropagation();
    if (!document.fullscreenElement) closeViewer();
  }}
    onPointerDownCapture={event => {
      if (authorOpen && !authorRef.current?.contains(event.target as Node)) setAuthorOpen(false);
      backgroundPress.current = event.isPrimary && event.button === 0 && !isSafeArea(event.clientX, event.clientY)
        ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
    }}
    onPointerUpCapture={event => {
      const start = backgroundPress.current;
      backgroundPress.current = null;
      if (start && start.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10 && !isSafeArea(event.clientX, event.clientY)) closeViewer();
    }}
    onPointerCancelCapture={() => { backgroundPress.current = null; }}
    onKeyDown={event => {
      if (event.key === 'Escape') {
        if (document.fullscreenElement) return;
        event.preventDefault();
        event.stopPropagation();
        if (authorOpen) { setAuthorOpen(false); authorRef.current?.querySelector('button')?.focus(); }
        else closeViewer();
      }
      if (event.key === 'ArrowLeft' && previous) { event.preventDefault(); onSelect(previous); }
      if (event.key === 'ArrowRight' && next) { event.preventDefault(); onSelect(next); }
    }}>
    <div className="viewer-top">
      <button className="viewer-close" type="button" onClick={closeViewer} aria-label="Закрыть просмотр" title="Закрыть"><HugeiconsIcon icon={Cancel01Icon} size={22} /></button>
    </div>
    <div className="viewer-stage" onPointerDown={event => {
      if (event.pointerType === 'mouse') return;
      if ((event.target as HTMLElement).closest('.vp-controls, .vp-center-play')) return;
      touch.current = { x: event.clientX, y: event.clientY };
    }} onPointerUp={event => {
      if (!touch.current) return;
      const dx = event.clientX - touch.current.x, dy = event.clientY - touch.current.y;
      touch.current = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { if (dx < 0 && next) onSelect(next); else if (dx > 0 && previous) onSelect(previous); }
    }} onPointerCancel={() => { touch.current = null; }}>
      <button className="viewer-arrow viewer-prev" type="button" disabled={!previous} onClick={() => previous && onSelect(previous)} aria-label="Предыдущий материал" title="Предыдущий материал"><HugeiconsIcon icon={ArrowLeft01Icon} size={22} /></button>
      {isVideo ? (
        <motion.div
          key={item.id}
          className="viewer-video-stage"
          initial={{ opacity: reduced ? 1 : 0, scale: reduced ? 1 : 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: reduced ? 0 : 0.22, ease: 'easeOut' }}
        >
          <VideoPlayer
            src={getVideoSource(item)}
            poster={item.thumbnailUrl ?? (hasDistinctPosterUrl(item) ? item.image : undefined)}
            title={item.alt}
            width={item.width}
            height={item.height}
            variant="viewer"
          />
        </motion.div>
      ) : (
        <>
          {loadedImageId !== item.id && <Skeleton className="viewer-skeleton" shape="card" />}
          <motion.img ref={stageImgRef} key={item.id} src={item.image} alt={item.alt} draggable={false}
            onLoad={() => setLoadedImageId(item.id)}
            onError={() => setLoadedImageId(item.id)}
            initial={{ opacity: 0, scale: reduced ? 1 : 0.98 }}
            animate={{ opacity: loadedImageId === item.id ? 1 : 0, scale: 1 }}
            transition={{ duration: reduced ? 0 : 0.22, ease: 'easeOut' }} />
        </>
      )}
      <button className="viewer-arrow viewer-next" type="button" disabled={!next} onClick={() => next && onSelect(next)} aria-label="Следующий материал" title="Следующий материал"><HugeiconsIcon icon={ArrowRight01Icon} size={22} /></button>
    </div>
    <div className="viewer-bottom">
      <div className="viewer-actions">
        <button
          className="viewer-pill"
          type="button"
          onClick={isVideo ? copyLink : copyImage}
          aria-label={isVideo ? 'Скопировать ссылку на видео' : 'Скопировать изображение'}
          title={isVideo ? 'Скопировать ссылку' : 'Скопировать изображение'}
        >
          <HugeiconsIcon icon={isVideo ? Link01Icon : Copy01Icon} size={21} />
        </button>
        <div className="viewer-author-wrap" ref={authorRef}>
          <button className="viewer-author" type="button" aria-label={item.author ? `Автор: ${item.author.name}` : 'Автор не указан'} aria-expanded={authorOpen} aria-controls="viewer-author-popover" onClick={() => setAuthorOpen(open => !open)}>
            <PublicAvatar framed frameClassName="viewer-author-avatar" skeletonShape="circle" src={item.author?.avatar} alt="" fallback={<HugeiconsIcon icon={UserIcon} size={21} />} />
          </button>
          {authorOpen && <div id="viewer-author-popover" className="viewer-author-popover surface-panel"><strong>{item.author?.name ?? 'Автор не указан'}</strong>{item.author && <Link to={item.author.href}>Открыть профиль</Link>}</div>}
        </div>
        <a
          className="viewer-pill"
          href={downloadHref}
          download
          onClick={() => notify('Скачивание началось', 'download')}
          aria-label={isVideo ? 'Скачать видео' : 'Скачать изображение'}
          title={isVideo ? 'Скачать видео' : 'Скачать изображение'}
        >
          <HugeiconsIcon icon={Download01Icon} size={21} />
        </a>
      </div>
    </div>
    <StatusPill notice={status} placement="viewer" />
  </dialog>;
}
