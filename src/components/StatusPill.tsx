import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Cancel01Icon, Download01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { SITE_EASE } from './siteMotion';
import './status-pill.css';

export type StatusPillNotice = {
  id: number;
  message: string;
  tone?: 'success' | 'download' | 'error';
  durationMs?: number;
};

export type StatusPillPlacement = 'commands' | 'modal' | 'viewer' | 'lore';

export function StatusPill({ notice, placement }: { notice: StatusPillNotice | null; placement: StatusPillPlacement }) {
  const [visibleNotice, setVisibleNotice] = useState<StatusPillNotice | null>(notice);
  const anchorRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!notice) {
      setVisibleNotice(null);
      return;
    }
    setVisibleNotice(notice);
    const timer = window.setTimeout(() => {
      setVisibleNotice(current => current?.id === notice.id ? null : current);
    }, notice.durationMs ?? 4000);
    return () => window.clearTimeout(timer);
  }, [notice?.id, notice?.message, notice?.tone, notice?.durationMs]);

  useEffect(() => {
    if (!visibleNotice || placement !== 'modal') return;
    const frame = window.requestAnimationFrame(() => {
      anchorRef.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [visibleNotice?.id, placement, reduced]);

  const icon = visibleNotice?.tone === 'download' ? Download01Icon : visibleNotice?.tone === 'error' ? Cancel01Icon : Tick02Icon;
  return <div ref={anchorRef} className={`status-pill-anchor status-pill-anchor--${placement}`}>
    <AnimatePresence initial={false} mode="sync">
      {visibleNotice && <motion.div
        key={visibleNotice.id}
        className="status-pill"
        data-tone={visibleNotice.tone ?? 'success'}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        initial={reduced ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 10, transition: { duration: 0.22, ease: SITE_EASE } }}
        transition={{ duration: reduced ? 0 : 0.34, ease: SITE_EASE }}
      >
        <HugeiconsIcon className="status-pill__icon" icon={icon} size={18} aria-hidden="true" />
        <span>{visibleNotice.message}</span>
      </motion.div>}
    </AnimatePresence>
  </div>;
}
