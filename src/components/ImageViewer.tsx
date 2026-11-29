import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon, Cancel01Icon, Copy01Icon, Download01Icon, UserIcon } from '@hugeicons/core-free-icons';
import type { MediaItem } from '../data/types';

export function ImageViewer({ item, items, onClose, onSelect }: { item: MediaItem; items: MediaItem[]; onClose: () => void; onSelect: (item: MediaItem) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const backgroundPress = useRef<{ x: number; y: number; id: number } | null>(null);
  const [message, setMessage] = useState('');
  const [authorOpen, setAuthorOpen] = useState(false);
  const messageTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const authorRef = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const reduced = useReducedMotion();
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const photos = items.filter(entry => entry.kind === 'photo');
  if (!photos.some(entry => entry.id === item.id)) photos.unshift(item);
  const index = photos.findIndex(entry => entry.id === item.id);
  const previous = index > 0 ? photos[index - 1] : undefined;
  const next = index < photos.length - 1 ? photos[index + 1] : undefined;

  useEffect(() => {
    const node = dialog.current!;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    node.showModal();
    return () => { clearTimeout(closeTimer.current); clearTimeout(messageTimer.current); node.close(); document.body.style.overflow = oldOverflow; };
  }, []);
  useEffect(() => { setMessage(''); setAuthorOpen(false); clearTimeout(messageTimer.current); }, [item.id]);

  function notify(text: string) {
    clearTimeout(messageTimer.current);
    setMessage(text);
    messageTimer.current = setTimeout(() => setMessage(''), 3000);
  }

  function closeViewer() {
    if (closing) return;
    if (reduced) { onClose(); return; }
    setClosing(true);
    closeTimer.current = setTimeout(onClose, 180);
  }

  function isSafeArea(x: number, y: number) {
    const safeMargin = 32;
    return Array.from(dialog.current?.querySelectorAll('.viewer-stage img, .viewer-actions > *, .viewer-author-popover, .viewer-close, .viewer-arrow') ?? []).some(element => {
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
      notify('Изображение скопировано');
    } catch { notify('Не удалось скопировать изображение. Попробуйте скачать его.'); }
  }

  return <dialog ref={dialog} className={'image-viewer' + (closing ? ' is-closing' : '')} aria-label="Просмотр изображения" onCancel={event => { event.preventDefault(); event.stopPropagation(); closeViewer(); }}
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
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (authorOpen) { setAuthorOpen(false); authorRef.current?.querySelector('button')?.focus(); } else closeViewer(); }
      if (event.key === 'ArrowLeft' && previous) { event.preventDefault(); onSelect(previous); }
      if (event.key === 'ArrowRight' && next) { event.preventDefault(); onSelect(next); }
    }}>
    <div className="viewer-top">
      <button className="viewer-close" type="button" onClick={closeViewer} aria-label="Закрыть просмотр" title="Закрыть"><HugeiconsIcon icon={Cancel01Icon} size={22} /></button>
    </div>
    <div className="viewer-stage" onPointerDown={event => { if (event.pointerType !== 'mouse') touch.current = { x: event.clientX, y: event.clientY }; }} onPointerUp={event => {
      if (!touch.current) return;
      const dx = event.clientX - touch.current.x, dy = event.clientY - touch.current.y;
      touch.current = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) { if (dx < 0 && next) onSelect(next); else if (dx > 0 && previous) onSelect(previous); }
    }} onPointerCancel={() => { touch.current = null; }}>
      <button className="viewer-arrow viewer-prev" type="button" disabled={!previous} onClick={() => previous && onSelect(previous)} aria-label="Предыдущее изображение" title="Предыдущее изображение"><HugeiconsIcon icon={ArrowLeft01Icon} size={22} /></button>
      <motion.img key={item.id} src={item.image} alt={item.alt} draggable={false}
        initial={{ opacity: reduced ? 1 : 0, scale: reduced ? 1 : 0.98 }}
        animate={{ opacity: 1, scale: 1 }} transition={{ duration: reduced ? 0 : 0.22, ease: 'easeOut' }} />
      <button className="viewer-arrow viewer-next" type="button" disabled={!next} onClick={() => next && onSelect(next)} aria-label="Следующее изображение" title="Следующее изображение"><HugeiconsIcon icon={ArrowRight01Icon} size={22} /></button>
    </div>
    <div className="viewer-bottom">
      <div className="viewer-toast" role="status" aria-live="polite">{message && <span>{message}</span>}</div>
      <div className="viewer-actions">
        <button className="viewer-pill" type="button" onClick={copyImage} aria-label="Скопировать изображение" title="Скопировать изображение"><HugeiconsIcon icon={Copy01Icon} size={21} /></button>
        <div className="viewer-author-wrap" ref={authorRef}>
          <button className="viewer-author" type="button" aria-label={item.author ? `Автор: ${item.author.name}` : 'Автор не указан'} aria-expanded={authorOpen} aria-controls="viewer-author-popover" onClick={() => setAuthorOpen(open => !open)}>{item.author?.avatar ? <img src={item.author.avatar} alt="" /> : <HugeiconsIcon icon={UserIcon} size={21} />}</button>
          {authorOpen && <div id="viewer-author-popover" className="viewer-author-popover surface-panel"><strong>{item.author?.name ?? 'Автор не указан'}</strong>{item.author && <Link to={item.author.href}>Открыть профиль</Link>}</div>}
        </div>
        <a className="viewer-pill" href={item.image} download onClick={() => notify('Скачивание началось')} aria-label="Скачать изображение" title="Скачать изображение"><HugeiconsIcon icon={Download01Icon} size={21} /></a>
      </div>
    </div>
  </dialog>;
}
