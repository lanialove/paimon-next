import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft02Icon, ArrowRight02Icon, ImageNotFound01Icon } from '@hugeicons/core-free-icons';
import { motion, useReducedMotion } from 'motion/react';
import { InlineState } from '../components/InlineState';
import { measureCard } from '../components/measureCard';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { CARD_SPRING, tapMotion } from '../components/siteMotion';
import type { MediaItem } from '../data/types';

function position(slot: number) {
  const distance = Math.abs(slot);
  return {
    x: slot * 70 + '%',
    y: distance ** 2 * 4 + '%',
    rotate: slot * 9,
    scale: 1 - distance * .075,
  };
}

export function AlbumSkeleton() {
  return <>
    <div className="album-spread" aria-hidden="true">
      {[-2, -1, 0, 1, 2].map(slot => <motion.div key={slot} ref={measureCard}
        className="album-print card-surface" style={{ ...position(slot), zIndex: 2 - Math.abs(slot) }}>
        <Skeleton fill />
      </motion.div>)}
    </div>
    <div className="album-controls"><Skeleton shape="circle" width={48} height={48} />
      <Skeleton width="70%" height={42} /><Skeleton shape="circle" width={48} height={48} />
    </div>
    <div className="album-dots" aria-hidden="true">
      {Array.from({ length: 7 }, (_, index) => <Skeleton shape="circle" key={index} />)}
    </div>
  </>;
}

function Photo({ item, active }: { item: MediaItem; active: boolean }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const thumbnail = item.thumbnailUrl ?? item.image;
  const source = failedSrc === thumbnail && item.image !== thumbnail ? item.image : thumbnail;
  const ratio = item.width && item.height ? item.width / item.height : 0;
  const contain = active && (ratio > 1 || ratio < .62);
  if (failedSrc === item.image) return <div className="album-missing">
    <HugeiconsIcon icon={ImageNotFound01Icon} size={30} aria-hidden="true" />
    {active && <>Снимок недоступен
      <button type="button" className="button button-glass" onClick={() => setFailedSrc(undefined)}>Повторить</button>
    </>}
  </div>;
  return <>
    {contain && <span className="album-backdrop" aria-hidden="true"
      style={{ backgroundImage: 'url(' + JSON.stringify(source) + ')' }} />}
    <SmoothImage src={source} alt="" draggable={false} width={item.width} height={item.height}
      onError={() => setFailedSrc(source)} />
  </>;
}

export function HomeAlbum({ items, previous }: { items: MediaItem[]; previous?: string }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(() => Math.max(0, items.findIndex(item => item.id === previous)));
  const swiped = useRef(false);
  const spread = useRef<HTMLDivElement>(null);
  const count = items.length;
  if (!count) return <InlineState kind="empty" title="В галерее пока нет изображений" />;
  const active = items[index];
  const move = (offset: number) => setIndex(current => (current + offset + count) % count);
  const slots = [-2, -1, 0, 1, 2].filter(slot => slot >= -Math.floor((count - 1) / 2) && slot <= Math.floor(count / 2));
  const withFocus = (offset: number) => {
    move(offset);
    requestAnimationFrame(() => spread.current?.querySelector('a')?.focus({ preventScroll: true }));
  };

  return <div data-item={active.id} role="group" aria-roledescription="карусель" aria-label="Работы из галереи">
    <motion.div className="album-spread" ref={spread}
      onPointerDown={() => { swiped.current = false; }}
      onPan={(_, { offset }) => { if (Math.abs(offset.x) > 12) swiped.current = true; }}
      onPanEnd={(_, { offset }) => {
        if (Math.abs(offset.x) > Math.max(35, Math.abs(offset.y))) move(offset.x < 0 ? 1 : -1);
      }}
      onClickCapture={event => {
        if (swiped.current && event.detail) { event.stopPropagation(); event.preventDefault(); }
      }}
      onKeyDown={event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          withFocus(event.key === 'ArrowLeft' ? -1 : 1);
        }
      }}>
      {slots.map(slot => {
        const item = items[(index + slot + count) % count];
        return <motion.div key={item.id} className="album-print card-surface" ref={measureCard}
          style={{ zIndex: 2 - Math.abs(slot) }} data-slot={slot}
          initial={false} animate={position(slot)} transition={reduced ? { duration: 0 } : CARD_SPRING}>
          <Photo item={item} active={slot === 0} />
          {slot === 0
            ? <Link to={'/media/' + encodeURIComponent(item.id)} className="album-target" draggable={false}
                aria-label={'Открыть в галерее — ' + item.alt} />
            : <button type="button" className="album-target" tabIndex={-1}
                aria-label={'Выбрать работу — ' + item.alt} onClick={() => withFocus(slot)} />}
        </motion.div>;
      })}
    </motion.div>
    <div className="album-controls">
      {count > 1 && <motion.button type="button" className="home-arrow" onClick={() => move(-1)} aria-label="Предыдущая работа" {...tapMotion(reduced)}>
        <HugeiconsIcon icon={ArrowLeft02Icon} size={22} />
      </motion.button>}
      <div className="album-caption" aria-live="polite" aria-atomic="true">
        <span className="sr-only">{index + 1} из {count}</span>
        {active.author ? <Link to={active.author.href}>{active.author.name}</Link> : <span>Автор не указан</span>}
        <div className="album-tags">{active.tags.slice(0, 2).map(tag =>
          <Link key={tag} to={'/media?tag=' + encodeURIComponent(tag)}>#{tag}</Link>)}</div>
      </div>
      {count > 1 && <motion.button type="button" className="home-arrow" onClick={() => move(1)} aria-label="Следующая работа" {...tapMotion(reduced)}>
        <HugeiconsIcon icon={ArrowRight02Icon} size={22} />
      </motion.button>}
    </div>
    {count > 1 && <div className="album-dots" aria-hidden="true">
      {items.map(item => <span key={item.id} data-active={active === item} />)}
    </div>}
  </div>;
}
