import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link01Icon } from '@hugeicons/core-free-icons';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { StaffApiError } from './staffApi';
import { formatDateSafe, safeExternalHref } from '../utils/safe';
import {
  listStaffMedia, setStaffMediaVisibility, type StaffMediaItem, type StaffMediaPage,
} from './staffContent';

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

function MediaSkeleton() {
  return <div className="staff-content-page" aria-busy="true"><div className="staff-page-heading"><div><Skeleton width="min(16rem, 100%)" height="3rem" /><Skeleton width="min(28rem, 100%)" height="1rem" /></div></div><div className="staff-media-grid">{Array.from({ length: 8 }, (_, index) => <Skeleton key={index} height="22rem" />)}</div></div>;
}

export function StaffMediaPage({ csrf, onSessionExpired }: { csrf: string; onSessionExpired: () => void }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<StaffMediaPage | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busyId, setBusyId] = useState(0);
  const search = searchParams.toString();

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    listStaffMedia(search ? `?${search}` : '', controller.signal).then(setData).catch((reason: unknown) => {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить медиа');
    });
    return () => controller.abort();
  }, [search, attempt, onSessionExpired]);

  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    setSearchParams(next);
  }

  function setPage(page: number) {
    const next = new URLSearchParams(searchParams);
    if (page > 1) next.set('page', String(page)); else next.delete('page');
    setSearchParams(next);
  }

  async function toggle(item: StaffMediaItem) {
    setBusyId(item.id);
    setError('');
    try {
      const updated = await setStaffMediaVisibility(csrf, item.id, !item.isPublic);
      setData(current => current ? {
        ...current, items: current.items.map(entry => entry.id === item.id ? updated : entry),
      } : current);
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось изменить видимость');
    } finally { setBusyId(0); }
  }

  if (!data && error) return <PageState kind="error" onRetry={() => setAttempt(value => value + 1)} />;
  if (!data) return <MediaSkeleton />;
  return <div className="staff-content-page">
    <header className="staff-page-heading"><div><span className="staff-kicker">Модерация</span><h1>Медиа</h1><p>Управление видимостью фото, видео и ссылок в публичной галерее.</p></div></header>
    {error && <p className="staff-inline-error" role="alert">{error}</p>}
    <div className="staff-filter-bar staff-panel"><div className="staff-filter-group"><label htmlFor="staff-media-kind">Тип</label><select id="staff-media-kind" value={searchParams.get('kind') || ''} onChange={event => updateFilter('kind', event.target.value)}><option value="">Все материалы</option><option value="photo">Фото</option><option value="video">Видео</option><option value="video_link">Ссылки</option></select></div><div className="staff-filter-group"><label htmlFor="staff-media-visibility">Видимость</label><select id="staff-media-visibility" value={searchParams.get('visibility') || ''} onChange={event => updateFilter('visibility', event.target.value)}><option value="">Все статусы</option><option value="public">Публичные</option><option value="hidden">Скрытые</option></select></div><span className="staff-filter-count">Всего: {data.total}</span></div>
    {data.items.length ? <div className="staff-media-grid">{data.items.map(item => <article className="staff-panel staff-media-card" data-media-id={item.id} key={item.id}>
      <div className="staff-media-preview">{item.kind === 'photo' ? <SmoothImage src={item.url} alt={item.caption || 'Материал галереи'} width={item.width || 640} height={item.height || 480} /> : item.kind === 'video' ? <video src={item.url} controls preload="metadata" playsInline /> : safeExternalHref(item.url) ? <a href={safeExternalHref(item.url)} target="_blank" rel="noopener noreferrer"><HugeiconsIcon icon={Link01Icon} size={32} /><span>Открыть ссылку</span></a> : <span>Некорректная ссылка</span>}<span className="staff-media-status" data-active={item.isPublic}>{item.isPublic ? 'Публично' : 'Скрыто'}</span></div>
      <div className="staff-media-body"><p className="staff-media-caption">{item.caption || 'Без описания'}</p><div className="staff-media-meta"><span>{item.author?.tag || 'Неизвестный автор'}</span><time dateTime={item.usedAt}>{formatDateSafe(item.usedAt, dateFormatter)}</time></div>{item.tags.length > 0 && <div className="staff-news-tags">{item.tags.map(tag => <span key={tag.id}>#{tag.name}</span>)}</div>}<button className={item.isPublic ? 'staff-danger-outline-button' : 'staff-secondary-button'} disabled={busyId === item.id} type="button" onClick={() => void toggle(item)}>{item.isPublic ? 'Скрыть из галереи' : 'Вернуть в галерею'}</button></div>
    </article>)}</div> : <section className="staff-panel staff-empty-panel"><p className="staff-empty">Материалы по выбранным фильтрам не найдены.</p></section>}
    {data.pages > 1 && <nav className="staff-pagination" aria-label="Страницы медиа"><button className="staff-secondary-button" disabled={data.page <= 1} type="button" onClick={() => setPage(data.page - 1)}>Назад</button><span>Страница {data.page} из {data.pages}</span><button className="staff-secondary-button" disabled={data.page >= data.pages} type="button" onClick={() => setPage(data.page + 1)}>Вперёд</button></nav>}
  </div>;
}
