import { useLayoutEffect, useRef } from 'react';
import { Skeleton } from './Skeleton';
import './media-grid-skeleton.css';

const SKELETON_RATIOS = ['3 / 4', '4 / 5', '1 / 1', '4 / 3', '2 / 3', '3 / 4', '16 / 10'] as const;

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
    if (typeof ResizeObserver === 'undefined') return () => { cancelAnimationFrame(frame); };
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
