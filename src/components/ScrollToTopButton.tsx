import { useEffect, useRef, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { AnchorIcon } from '@hugeicons/core-free-icons';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { POPOVER_EASE, TACTILE_SPRING } from './siteMotion';
import './scroll-to-top.css';

export function ScrollToTopButton() {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    if (typeof IntersectionObserver === 'undefined') {
      const update = () => setVisible(window.scrollY > 420);
      update();
      window.addEventListener('scroll', update, { passive: true });
      return () => window.removeEventListener('scroll', update);
    }

    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[0];
        if (entry) setVisible(!entry.isIntersecting);
      },
      { threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  function focusMain() {
    const main = document.getElementById('main');
    if (!main) return;
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (!visible && document.activeElement === buttonRef.current) {
      focusMain();
    }
  }, [visible]);

  function scrollToTop() {
    const prefersReduced =
      reduced || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReduced ? 'instant' : 'smooth' });
    focusMain();
  }

  return (
    <>
      <div ref={sentinelRef} className="scroll-top-sentinel" aria-hidden="true" />
      <AnimatePresence>
        {visible && (
          <motion.button
            ref={buttonRef}
            type="button"
            className="scroll-top-btn button button-light"
            aria-label="Наверх"
            title="Наверх"
            onClick={scrollToTop}
            initial={reduced ? false : { opacity: 0, y: 12, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.92 }}
            transition={reduced ? { duration: 0 } : { duration: 0.22, ease: POPOVER_EASE }}
            whileTap={reduced ? undefined : { scale: 0.94, transition: TACTILE_SPRING }}
            data-motion-control=""
          >
            <HugeiconsIcon icon={AnchorIcon} size={20} aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
