import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { AnimatePresence } from 'motion/react';
import type { NewsDetails } from '../../data/types';
import {
  findUnseenUpdate,
  getLatestUpdate,
  markUpdateSeen,
  readSeenUpdateId,
  shouldAutoShow,
} from './latestUpdate';

const UpdatePopover = lazy(() => import('./UpdatePopover'));

const AUTO_SHOW_DELAY_MS = 1500;
const RECHECK_INTERVAL_MS = 1000;

function isOnArticleRoute(pathname: string, id: string): boolean {
  const clean = pathname.replace(/\/+$/, '');
  return clean === '/news/' + encodeURIComponent(id) || clean === '/news/' + id;
}

function scheduleIdle(callback: () => void): () => void {
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof win.requestIdleCallback === 'function') {
    const idleId = win.requestIdleCallback(callback, { timeout: 1000 });
    return () => win.cancelIdleCallback?.(idleId);
  }
  const timerId = window.setTimeout(callback, 0);
  return () => window.clearTimeout(timerId);
}

export interface UpdatePopoverHostProps {
  searchOpen: boolean;
  openSignal: number;
}

export function UpdatePopoverHost({ searchOpen, openSignal }: UpdatePopoverHostProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [activePost, setActivePost] = useState<NewsDetails | null>(null);
  const [pendingAutoPost, setPendingAutoPost] = useState<NewsDetails | null>(null);

  const searchOpenRef = useRef(searchOpen);
  const pathnameRef = useRef(pathname);
  const activePostRef = useRef(activePost);
  const handledSignalRef = useRef(openSignal);

  searchOpenRef.current = searchOpen;
  pathnameRef.current = pathname;
  activePostRef.current = activePost;

  // Close popover if user navigates via an internal link inside the article body.
  const prevPathnameRef = useRef(pathname);
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      if (activePostRef.current) {
        markUpdateSeen(activePostRef.current.id);
        setActivePost(null);
      }
    }
  }, [pathname]);

  // Mark the update seen immediately if the user is already viewing its article page.
  useEffect(() => {
    if (pendingAutoPost && isOnArticleRoute(pathname, pendingAutoPost.id)) {
      markUpdateSeen(pendingAutoPost.id);
      setPendingAutoPost(null);
    }
  }, [pathname, pendingAutoPost]);

  // Background check once per session after initial load settle.
  useEffect(() => {
    let active = true;
    let cancelIdle: (() => void) | undefined;
    let delayTimer: number | undefined;

    const startLookup = () => {
      cancelIdle = scheduleIdle(() => {
        if (!active) return;
        findUnseenUpdate()
          .then(post => {
            if (!active || !post) return;
            if (isOnArticleRoute(pathnameRef.current, post.id)) {
              markUpdateSeen(post.id);
              return;
            }
            if (!shouldAutoShow(post, readSeenUpdateId())) return;
            setPendingAutoPost(post);
          })
          .catch(() => {
            /* Background update announcement is optional */
          });
      });
    };

    const scheduleLookup = () => {
      if (delayTimer !== undefined || !active) return;
      delayTimer = window.setTimeout(() => {
        if (!active) return;
        if (document.visibilityState === 'visible') {
          startLookup();
        } else {
          const onVisible = () => {
            if (document.visibilityState !== 'visible') return;
            document.removeEventListener('visibilitychange', onVisible);
            startLookup();
          };
          document.addEventListener('visibilitychange', onVisible);
        }
      }, AUTO_SHOW_DELAY_MS);
    };

    if (document.visibilityState === 'visible') {
      scheduleLookup();
    } else {
      const onVisible = () => {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', onVisible);
        scheduleLookup();
      };
      document.addEventListener('visibilitychange', onVisible);
      return () => {
        active = false;
        document.removeEventListener('visibilitychange', onVisible);
        if (delayTimer !== undefined) window.clearTimeout(delayTimer);
        cancelIdle?.();
      };
    }

    return () => {
      active = false;
      if (delayTimer !== undefined) window.clearTimeout(delayTimer);
      cancelIdle?.();
    };
  }, []);

  // Wait until no modal dialog or site search is open and the tab is visible.
  useEffect(() => {
    if (!pendingAutoPost || activePost) return;

    const tryShow = () => {
      if (isOnArticleRoute(pathnameRef.current, pendingAutoPost.id)) {
        markUpdateSeen(pendingAutoPost.id);
        setPendingAutoPost(null);
        return true;
      }
      if (!shouldAutoShow(pendingAutoPost, readSeenUpdateId())) {
        setPendingAutoPost(null);
        return true;
      }
      if (
        document.visibilityState !== 'visible'
        || searchOpenRef.current
        || document.querySelector('dialog[open]')
      ) {
        return false;
      }
      setActivePost(pendingAutoPost);
      setPendingAutoPost(null);
      return true;
    };

    if (tryShow()) return;

    const interval = window.setInterval(tryShow, RECHECK_INTERVAL_MS);
    const onVisibility = () => {
      tryShow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pendingAutoPost, activePost, searchOpen]);

  // Manual open from footer version button (ignores 14-day age and seen status).
  useEffect(() => {
    if (openSignal === handledSignalRef.current) return;
    handledSignalRef.current = openSignal;
    let active = true;

    getLatestUpdate()
      .then(post => {
        if (!active) return;
        if (post) {
          setPendingAutoPost(null);
          setActivePost(post);
        } else {
          navigate('/news?tag=' + encodeURIComponent('обновление'));
        }
      })
      .catch(() => {
        if (!active) return;
        navigate('/news?tag=' + encodeURIComponent('обновление'));
      });

    return () => {
      active = false;
    };
  }, [openSignal, navigate]);

  function handleClose() {
    if (activePost) {
      markUpdateSeen(activePost.id);
    }
    setActivePost(null);
  }

  return (
    <Suspense fallback={null}>
      <AnimatePresence>
        {activePost && (
          <UpdatePopover key={activePost.id} post={activePost} onClose={handleClose} />
        )}
      </AnimatePresence>
    </Suspense>
  );
}
