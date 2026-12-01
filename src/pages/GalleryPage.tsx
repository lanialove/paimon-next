import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDownNarrowWideIcon, FilterIcon } from '@hugeicons/core-free-icons';
import { MediaGrid } from '../components/MediaGrid';
import { ImageViewer } from '../components/ImageViewer';
import { repository } from '../data/repository';
import type { MediaItem } from '../data/types';

export function GalleryPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [directItem, setDirectItem] = useState<MediaItem | null | undefined>(undefined);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [panel, setPanel] = useState<'sort' | 'filter' | null>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const rawKind = params.get('type');
  const kind = rawKind === 'photo' || rawKind === 'video' || rawKind === 'link' ? rawKind : undefined;
  const sort = params.get('sort') === 'oldest' ? 'oldest' : 'newest';
  const tag = params.get('tag') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const suffix = params.size ? '?' + params.toString() : '';
  const selected = items?.find(item => item.id === id) ?? (directItem?.id === id ? directItem : null);

  useEffect(() => {
    let active = true;
    setFailed(false);
    setItems(null);
    setPage(1);
    setPages(1);
    repository.listMediaPage({ kind, tag, from, to, sort }).then(result => {
      if (active) {
        setItems(result.items);
        setPage(result.page);
        setPages(result.pages);
        setTotal(result.total);
      }
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [kind, tag, from, to, sort]);

  useEffect(() => {
    let active = true;
    document.title = id ? 'Материал — Paimon' : 'Галерея — Paimon';
    setDirectItem(undefined);
    if (id) repository.getMedia(id).then(result => {
      if (active) setDirectItem(result);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!toolbar.current?.contains(event.target as Node)) setPanel(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (panel) {
        setPanel(null);
        toolbar.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
      } else if (id && !document.querySelector('[data-search-open]')) navigate('/media' + suffix);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [id, panel, suffix, navigate]);

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (id) navigate({ pathname: '/media', search: next.toString() }, { replace: true });
    else setParams(next, { replace: true });
  }

  function loadMore() {
    if (loadingMore || page >= pages) return;
    setLoadingMore(true);
    setFailed(false);
    repository.listMediaPage({ kind, tag, from, to, sort }, page + 1).then(result => {
      setItems(current => {
        const existing = new Set((current ?? []).map(item => item.id));
        return [...(current ?? []), ...result.items.filter(item => !existing.has(item.id))];
      });
      setPage(result.page);
      setPages(result.pages);
      setTotal(result.total);
    }).catch(() => setFailed(true)).finally(() => setLoadingMore(false));
  }

  return <main id="main" className="gallery-page">
    <h1 className="sr-only">Галерея</h1>
    {failed ? <p role="alert">Не удалось загрузить галерею.</p> :
      !items ? <p role="status">Загружаем галерею…</p> :
      id && directItem === null && !selected ? <div className="gallery-empty"><h2>Материал не найден</h2><Link to={'/media' + suffix}>Вернуться в галерею</Link></div> :
      !items.length && !id ? <div className="gallery-empty"><h2>Ничего не нашлось</h2><button onClick={() => setParams({})}>Сбросить фильтры</button></div> :
      <MediaGrid items={items} selected={selected} search={suffix} onView={() => setViewerOpen(true)} />}
    {items && page < pages && !id && <div className="gallery-load-more">
      <button type="button" disabled={loadingMore} onClick={loadMore}>{loadingMore ? 'Загружаем…' : 'Показать ещё'}</button>
      <span>{items.length} из {total}</span>
    </div>}
    {viewerOpen && selected && items && <ImageViewer item={selected} items={items} onClose={() => setViewerOpen(false)} onSelect={item => navigate('/media/' + item.id + suffix, { replace: true })} />}
    <div ref={toolbar} className="gallery-tools">
      <div className="gallery-pill island">
        <button aria-label="Сортировка" title="Сортировка" aria-expanded={panel === 'sort'} onClick={() => setPanel(panel === 'sort' ? null : 'sort')}><HugeiconsIcon icon={ArrowDownNarrowWideIcon} /></button>
        <span>Галерея</span>
        <button aria-label="Фильтры" title="Фильтры" className={kind || tag || from || to ? 'has-filter' : ''} aria-expanded={panel === 'filter'} onClick={() => setPanel(panel === 'filter' ? null : 'filter')}><HugeiconsIcon icon={FilterIcon} /></button>
      </div>
      <AnimatePresence mode="wait">{panel && <motion.div key={panel} className="gallery-panel surface-panel" initial={{opacity:0, y:6}} animate={{opacity:1, y:0}} exit={{opacity:0, y:6}}>
        {panel === 'sort' ? <label>Сортировка<select value={sort} onChange={e => { update('sort', e.target.value === 'newest' ? '' : 'oldest'); setPanel(null); }}>
          <option value="newest">Сначала новые</option><option value="oldest">Сначала старые</option></select></label> :
          <form onSubmit={e => e.preventDefault()}>
            <label>Тег<input type="search" placeholder="Название тега" value={tag} onChange={e => update('tag', e.target.value)} /></label>
            <label>Тип<select value={kind ?? ''} onChange={e => update('type', e.target.value)}><option value="">Все материалы</option><option value="photo">Фото</option><option value="video">Видео</option><option value="link">Ссылки</option></select></label>
            <label>С даты<input type="date" value={from} max={to || undefined} onChange={e => update('from', e.target.value)} /></label>
            <label>По дату<input type="date" value={to} min={from || undefined} onChange={e => update('to', e.target.value)} /></label>
            <button type="button" onClick={() => setParams({})}>Сбросить</button>
          </form>}
      </motion.div>}</AnimatePresence>
    </div>
  </main>;
}

