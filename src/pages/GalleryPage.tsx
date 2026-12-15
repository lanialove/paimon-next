import { PageState } from '../components/PageState';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { InlineState } from '../components/InlineState';
import { MediaGrid } from '../components/MediaGrid';
import { MediaGridSkeleton } from '../components/MediaGridSkeleton';
import { emptyStateReveal, tapMotion } from '../components/siteMotion';
import {
  buildGalleryTaxonomy,
  FALLBACK_GAMES,
  getLockedCharacterGames,
  type GalleryTaxonomy,
} from '../data/galleryCatalog';
import { repository } from '../data/repository';
import type { GalleryQuery, MediaItem, MediaKind } from '../data/types';
import { isISODate } from './calendarLayout';
import { GalleryToolbar, type GalleryOpenPopover } from './GalleryFilters';
import './gallery.css';

const ImageViewer = lazy(() => import('../components/ImageViewer').then(m => ({ default: m.ImageViewer })));

function isMediaKind(value: string): value is MediaKind {
  return value === 'photo' || value === 'video' || value === 'link';
}

function uniqueList<T extends string>(values: readonly T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of values) {
    const trimmed = item.trim() as T;
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

export function GalleryPage() {
  const reduced = useReducedMotion();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [taxonomy, setTaxonomy] = useState<GalleryTaxonomy | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const [direct, setDirect] = useState<{ id: string; item?: MediaItem | null }>();
  const [detailRetry, setDetailRetry] = useState(0);
  const queryController = useRef<AbortController | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  useEffect(() => {
    if (!id) setViewerOpen(false);
  }, [id]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [openPopover, setOpenPopover] = useState<GalleryOpenPopover>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const queryEpoch = useRef(0);
  const loadingMoreRef = useRef(false);

  const selectedKinds = useMemo(
    () => uniqueList(params.getAll('type').filter(isMediaKind)),
    [params],
  );
  const selectedGames = useMemo(
    () => uniqueList(params.getAll('game')),
    [params],
  );
  const selectedCharacters = useMemo(
    () => uniqueList(params.getAll('char')),
    [params],
  );
  const selectedTags = useMemo(
    () => uniqueList(params.getAll('tag')),
    [params],
  );
  const sort: 'newest' | 'oldest' = params.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const rawFrom = params.get('from') ?? '';
  const rawTo = params.get('to') ?? '';
  const from = isISODate(rawFrom) ? rawFrom : '';
  const to = isISODate(rawTo) ? rawTo : '';

  const galleryQuery = useMemo<GalleryQuery>(() => ({
    kinds: selectedKinds,
    games: selectedGames,
    characters: selectedCharacters,
    tags: selectedTags,
    from: from || undefined,
    to: to || undefined,
    sort,
  }), [selectedKinds, selectedGames, selectedCharacters, selectedTags, from, to, sort]);

  const querySignature = JSON.stringify(galleryQuery);
  const suffix = params.size ? '?' + params.toString() : '';
  const listed = items?.find(item => item.id === id);
  const detail = id && direct?.id === id ? direct : undefined;
  const selected = listed ?? detail?.item ?? null;
  const notFound = !listed && detail?.item === null;
  const detailFailed = !listed && detail && detail.item === undefined;
  const hasMore = Boolean(items && items.length > 0 && page < pages && !failed && !notFound);
  const needsTaxonomy = openPopover === 'filter' || selectedCharacters.length > 0;

  useEffect(() => {
    if (!needsTaxonomy || taxonomy) return;
    let active = true;
    Promise.allSettled([
      repository.listCharacterCatalog(),
      repository.listTags(),
      repository.listGames(),
    ]).then(([charsRes, tagsRes, gamesRes]) => {
      if (!active) return;
      const chars = charsRes.status === 'fulfilled' ? charsRes.value : [];
      const tags = tagsRes.status === 'fulfilled' ? tagsRes.value : [];
      const games = gamesRes.status === 'fulfilled' ? gamesRes.value : FALLBACK_GAMES;
      setTaxonomy(buildGalleryTaxonomy(chars, tags, games));
    });
    return () => { active = false; };
  }, [needsTaxonomy, taxonomy]);

  useEffect(() => {
    const epoch = ++queryEpoch.current;
    const controller = new AbortController();
    queryController.current = controller;
    loadingMoreRef.current = false;
    setFailed(false);
    setLoadMoreFailed(false);
    setLoadingMore(false);
    setItems(null);
    setPage(1);
    setPages(1);
    repository.listMediaPage(galleryQuery, 1, controller.signal).then(result => {
      if (queryEpoch.current !== epoch) return;
      setItems(result.items);
      setPage(result.page);
      setPages(result.pages);
    }).catch(() => {
      if (queryEpoch.current === epoch) setFailed(true);
    });
    return () => { queryEpoch.current += 1; controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [querySignature, attempt]);

  useEffect(() => {
    let active = true;
    document.title = id ? 'Материал — Paimon' : 'Галерея — Paimon';
    setDirect(undefined);
    // A feed item already contains the full media payload. A deep link may
    // refer to another page, or still work when the index is unavailable.
    if (id && !listed && (items || failed)) {
      repository.getMedia(id).then(item => {
        if (active) setDirect({ id, item });
      }).catch(() => { if (active) setDirect({ id }); });
    }
    return () => { active = false; };
  }, [id, listed, Boolean(items), failed, detailRetry]);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.fullscreenElement) return;
      if (openPopover) return;
      if (id && !document.querySelector('[data-search-open]')) navigate('/media' + suffix);
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [id, openPopover, suffix, navigate]);

  const mutateParams = useCallback((mutator: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(params);
    mutator(next);
    if (id) navigate({ pathname: '/media', search: next.toString() }, { replace: true });
    else setParams(next, { replace: true });
  }, [id, navigate, params, setParams]);

  const handleSortChange = useCallback((nextSort: 'newest' | 'oldest') => {
    mutateParams(next => {
      if (nextSort === 'oldest') next.set('sort', 'oldest');
      else next.delete('sort');
    });
  }, [mutateParams]);

  const handleToggleKind = useCallback((kind: MediaKind) => {
    mutateParams(next => {
      const current = uniqueList(next.getAll('type').filter(isMediaKind));
      next.delete('type');
      const updated = current.includes(kind)
        ? current.filter(entry => entry !== kind)
        : [...current, kind];
      for (const entry of updated) next.append('type', entry);
    });
  }, [mutateParams]);

  const handleClearKinds = useCallback(() => {
    mutateParams(next => next.delete('type'));
  }, [mutateParams]);

  const handleToggleGame = useCallback((code: string) => {
    mutateParams(next => {
      const chars = uniqueList(next.getAll('char'));
      const locked = taxonomy ? getLockedCharacterGames(chars, taxonomy) : [];
      const current = uniqueList(next.getAll('game'));
      if (locked.length > 0 && current.length === 0) return;
      if (locked.includes(code) && current.includes(code)) return;

      next.delete('game');
      const updated = current.includes(code)
        ? current.filter(entry => entry !== code)
        : [...current, code];
      for (const entry of updated) next.append('game', entry);

      if (taxonomy && updated.length > 0) {
        const allowed = new Set([...updated, ...locked]);
        const validChars = chars.filter(charId => {
          const game = taxonomy.characterById.get(charId)?.game;
          return !game || allowed.has(game);
        });
        next.delete('char');
        for (const charId of validChars) next.append('char', charId);
      }
    });
  }, [mutateParams, taxonomy]);

  const handleClearGames = useCallback(() => {
    mutateParams(next => {
      const chars = uniqueList(next.getAll('char'));
      const locked = taxonomy ? getLockedCharacterGames(chars, taxonomy) : [];
      if (locked.length > 0) return;
      next.delete('game');
    });
  }, [mutateParams, taxonomy]);

  const handleToggleCharacter = useCallback((charId: string) => {
    mutateParams(next => {
      const current = uniqueList(next.getAll('char'));
      next.delete('char');
      const updated = current.includes(charId)
        ? current.filter(entry => entry !== charId)
        : [...current, charId];
      for (const entry of updated) next.append('char', entry);
    });
  }, [mutateParams]);

  const handleClearCharacters = useCallback(() => {
    mutateParams(next => next.delete('char'));
  }, [mutateParams]);

  const handleToggleTag = useCallback((tag: string) => {
    mutateParams(next => {
      const current = uniqueList(next.getAll('tag'));
      const lower = tag.toLocaleLowerCase('ru');
      const exists = current.some(entry => entry.toLocaleLowerCase('ru') === lower);
      next.delete('tag');
      const updated = exists
        ? current.filter(entry => entry.toLocaleLowerCase('ru') !== lower)
        : [...current, tag];
      for (const entry of updated) next.append('tag', entry);
    });
  }, [mutateParams]);

  const handleClearTags = useCallback(() => {
    mutateParams(next => next.delete('tag'));
  }, [mutateParams]);

  const handleDateRangeChange = useCallback((nextFrom: string, nextTo: string) => {
    mutateParams(next => {
      if (nextFrom) next.set('from', nextFrom); else next.delete('from');
      if (nextTo) next.set('to', nextTo); else next.delete('to');
    });
  }, [mutateParams]);

  const handleResetAllFilters = useCallback(() => {
    mutateParams(next => {
      next.delete('type');
      next.delete('game');
      next.delete('char');
      next.delete('tag');
      next.delete('from');
      next.delete('to');
    });
  }, [mutateParams]);

  const loadMore = useCallback(() => {
    if (loadingMoreRef.current || page >= pages) return;
    const epoch = queryEpoch.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    repository.listMediaPage(galleryQuery, page + 1, queryController.current?.signal).then(result => {
      if (queryEpoch.current !== epoch) return;
      setItems(current => {
        const existing = new Set((current ?? []).map(item => item.id));
        return [...(current ?? []), ...result.items.filter(item => !existing.has(item.id))];
      });
      setPage(result.page);
      setPages(result.pages);
    }).catch(() => {
      if (queryEpoch.current === epoch) setLoadMoreFailed(true);
    }).finally(() => {
      if (queryEpoch.current === epoch) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [querySignature, page, pages]);

  useEffect(() => {
    const target = sentinel.current;
    if (!target || !hasMore || loadingMore || loadMoreFailed) return;
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) loadMore();
    }, { rootMargin: '700px 0px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loadMoreFailed, loadMore]);

  return (
    <main id="main" className="gallery-page">
      <h1 className="sr-only">Галерея</h1>
      {detailFailed && <InlineState kind="error" title="Не удалось открыть материал" onRetry={() => setDetailRetry(value => value + 1)} />}
      {failed && !id ? (
        <PageState kind="error" heading="h2" onRetry={() => setAttempt(value => value + 1)} />
      ) : !items && !failed ? (
        <MediaGridSkeleton count={14} label="Загружаем галерею…" />
      ) : notFound ? (
        <PageState kind="missing" heading="h2" destination={{ to: '/media' + suffix, label: 'В галерею' }} />
      ) : !items?.length && !id ? (
        <motion.div className="gallery-empty" {...emptyStateReveal(reduced)}>
          <h2>Ничего не нашлось</h2>
          <motion.button type="button" onClick={handleResetAllFilters} {...tapMotion(reduced)}>Сбросить фильтры</motion.button>
        </motion.div>
      ) : (
        <MediaGrid virtual items={items ?? []} selected={selected} search={suffix} onView={() => setViewerOpen(true)} />
      )}

      {hasMore && (
        <div ref={sentinel} className="gallery-sentinel" aria-hidden={!loadingMore && !loadMoreFailed}>
          {loadingMore && <progress className="gallery-spinner" aria-label="Загружаем работы" />}
          {loadMoreFailed && !loadingMore && (
            <InlineState
              kind="error"
              compact
              title="Не удалось догрузить материалы"
              onRetry={loadMore}
              retryLabel="Повторить"
            />
          )}
        </div>
      )}

      {viewerOpen && selected && (
        <Suspense fallback={null}>
          <ImageViewer
            item={selected}
            items={items ?? [selected]}
            onClose={() => setViewerOpen(false)}
            onSelect={item => {
              navigate('/media/' + item.id + suffix, { replace: true });
              if (items && hasMore && !loadingMore && !loadMoreFailed) {
                const viewable = items.filter(entry => entry.kind === 'photo' || entry.kind === 'video');
                const index = viewable.findIndex(entry => entry.id === item.id);
                if (index >= viewable.length - 4) loadMore();
              }
            }}
          />
        </Suspense>
      )}

      <GalleryToolbar
        taxonomy={taxonomy}
        sort={sort}
        selectedKinds={selectedKinds}
        selectedGames={selectedGames}
        selectedCharacters={selectedCharacters}
        selectedTags={selectedTags}
        from={from}
        to={to}
        openPopover={openPopover}
        onOpenPopoverChange={setOpenPopover}
        onSortChange={handleSortChange}
        onToggleKind={handleToggleKind}
        onClearKinds={handleClearKinds}
        onToggleGame={handleToggleGame}
        onClearGames={handleClearGames}
        onToggleCharacter={handleToggleCharacter}
        onClearCharacters={handleClearCharacters}
        onToggleTag={handleToggleTag}
        onClearTags={handleClearTags}
        onDateRangeChange={handleDateRangeChange}
        onResetAll={handleResetAllFilters}
      />
    </main>
  );
}
