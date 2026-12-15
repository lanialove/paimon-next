import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import ReactMarkdown from 'react-markdown';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Delete02Icon, PencilEdit01Icon, Refresh01Icon } from '@hugeicons/core-free-icons';
import { ModalDialog } from '../components/ModalDialog';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { StaffApiError } from './staffApi';
import { formatDateSafe, safeExternalHref } from '../utils/safe';
import {
  createStaffNews, deleteStaffNews, getStaffNews, listStaffNews, syncStaffNews,
  updateStaffNews, type StaffNews,
} from './staffContent';

type ContentPageProps = { csrf: string; onSessionExpired: () => void };
const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

function emptyNews(): StaffNews {
  return {
    id: 0, title: '', summary: '', content: '', isPublished: false,
    publishedAt: null, createdAt: '', updatedAt: '', coverImage: null,
    coverAlt: '', tags: [], externalUrl: null, externalGame: null,
  };
}

function NewsSkeleton() {
  return <div className="staff-content-page" aria-busy="true"><div className="staff-page-heading"><div><Skeleton width="min(18rem, 100%)" height="3rem" /><Skeleton width="min(25rem, 100%)" height="1rem" /></div></div><div className="staff-panel staff-news-list">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} height="5rem" />)}</div></div>;
}

export function StaffNewsPage({ csrf, onSessionExpired }: ContentPageProps) {
  const [posts, setPosts] = useState<StaffNews[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleting, setDeleting] = useState<StaffNews | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const status = searchParams.get('status') || '';

  const load = useCallback(async () => {
    setError('');
    try { setPosts(await listStaffNews()); } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить новости');
    }
  }, [onSessionExpired]);
  useEffect(() => { void load(); }, [load]);

  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    setSearchParams(next);
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setError('');
    try {
      await deleteStaffNews(csrf, deleting.id);
      setDeleting(null);
      setNotice('Новость удалена');
      await load();
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось удалить новость');
    } finally { setBusy(false); }
  }

  async function synchronize() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await syncStaffNews(csrf);
      setNotice(`HoYoverse: добавлено ${result.created}, обновлено ${result.updated}`);
      await load();
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось синхронизировать новости');
    } finally { setBusy(false); }
  }

  if (!posts && error) return <PageState kind="error" onRetry={() => void load()} />;
  if (!posts) return <NewsSkeleton />;
  const visible = posts.filter(post => {
    const haystack = `${post.title} ${post.summary} ${post.tags.join(' ')}`.toLocaleLowerCase('ru');
    return (!query || haystack.includes(query.toLocaleLowerCase('ru')))
      && (!status || (status === 'published') === post.isPublished);
  });
  return <div className="staff-content-page">
    <header className="staff-page-heading"><div><span className="staff-kicker">Содержимое сайта</span><h1>Новости</h1><p>Публикации сообщества и импортированные новости HoYoverse.</p></div><div className="staff-heading-actions"><button className="staff-secondary-button" disabled={busy} type="button" onClick={() => void synchronize()}><HugeiconsIcon icon={Refresh01Icon} size={17} />Синхронизировать</button><Link className="button button-light" to="/news/new"><HugeiconsIcon icon={Add01Icon} size={18} />Добавить новость</Link></div></header>
    {error && <p className="staff-inline-error" role="alert">{error}</p>}{notice && <p className="staff-auth-notice" role="status">{notice}</p>}
    <div className="staff-filter-bar staff-panel"><div className="staff-filter-group staff-news-search"><label htmlFor="staff-news-query">Поиск</label><input id="staff-news-query" type="search" value={query} placeholder="Заголовок, описание или тег" onChange={event => updateFilter('q', event.target.value)} /></div><div className="staff-filter-group"><label htmlFor="staff-news-status">Статус</label><select id="staff-news-status" value={status} onChange={event => updateFilter('status', event.target.value)}><option value="">Все новости</option><option value="published">Опубликованные</option><option value="draft">Черновики</option></select></div><span className="staff-filter-count">Найдено: {visible.length}</span></div>
    <section className="staff-panel staff-news-list">{visible.length ? <div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Публикация</th><th>Статус</th><th>Дата</th><th><span className="sr-only">Действия</span></th></tr></thead><tbody>{visible.map(post => <tr key={post.id}>
      <td data-label="Публикация"><div className="staff-news-title-cell">{post.coverImage && <div className="staff-news-thumb"><SmoothImage src={post.coverImage} alt="" width={96} height={64} /></div>}<div><strong>{post.title}</strong><span>{post.summary}</span>{post.tags.length > 0 && <div className="staff-news-tags">{post.tags.map(tag => <span key={tag}>#{tag}</span>)}</div>}</div></div></td>
      <td data-label="Статус"><span className="staff-status" data-active={post.isPublished}>{post.isPublished ? 'Опубликована' : 'Черновик'}</span></td>
      <td data-label="Дата">{post.publishedAt ? <time dateTime={post.publishedAt}>{formatDateSafe(post.publishedAt, dateFormatter, 'Не публиковалась')}</time> : 'Не публиковалась'}</td>
      <td data-label="Действия"><div className="staff-account-actions"><Link aria-label={`Изменить ${post.title}`} to={`/news/${post.id}/edit`}><HugeiconsIcon icon={PencilEdit01Icon} size={17} /></Link><button className="staff-danger-action" type="button" aria-label={`Удалить ${post.title}`} onClick={() => setDeleting(post)}><HugeiconsIcon icon={Delete02Icon} size={17} /></button></div></td>
    </tr>)}</tbody></table></div> : <p className="staff-empty">Новости по выбранным условиям не найдены.</p>}</section>
    {deleting && <ModalDialog label="Удалить новость" onClose={() => { if (!busy) setDeleting(null); }}><div className="staff-delete-dialog"><h2>Удалить «{deleting.title}»?</h2><p>Публикация исчезнет с сайта. Локальная обложка также будет удалена.</p><div className="staff-delete-actions"><button className="staff-secondary-button" disabled={busy} type="button" onClick={() => setDeleting(null)}>Отмена</button><button className="staff-danger-button" disabled={busy} type="button" onClick={() => void remove()}>Удалить новость</button></div></div></ModalDialog>}
  </div>;
}

export function StaffNewsEditor({ csrf, onSessionExpired }: ContentPageProps) {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const [post, setPost] = useState<StaffNews | null>(isNew ? emptyNews() : null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [content, setContent] = useState('');

  useEffect(() => {
    if (isNew) {
      setPost(emptyNews());
      setContent('');
      setError('');
      return;
    }
    const controller = new AbortController();
    setPost(null);
    setError('');
    getStaffNews(id, controller.signal).then(result => {
      setPost(result);
      setContent(result.content);
    }).catch((reason: unknown) => {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить новость');
    });
    return () => controller.abort();
  }, [id, isNew, attempt, onSessionExpired]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      if (post && !isNew) await updateStaffNews(csrf, post.id, form);
      else await createStaffNews(csrf, form);
      navigate('/news');
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить новость');
    } finally { setBusy(false); }
  }

  if (!post && error) return <PageState kind="error" onRetry={() => setAttempt(value => value + 1)} />;
  if (!post) return <NewsSkeleton />;
  const safeExternalUrl = safeExternalHref(post.externalUrl);
  return <div className="staff-content-page staff-news-editor-page">
    <header className="staff-page-heading"><div><span className="staff-kicker">Новости</span><h1>{isNew ? 'Новая публикация' : 'Редактирование'}</h1><p>Заполните текст для ленты и полной страницы новости.</p></div><Link className="staff-secondary-button" to="/news">К списку</Link></header>
    {safeExternalUrl && <p className="staff-auth-notice">Импортировано из HoYoverse. <a href={safeExternalUrl} target="_blank" rel="noopener noreferrer">Открыть оригинал</a></p>}
    {error && <p className="staff-inline-error" role="alert">{error}</p>}
    <form className="staff-panel staff-news-editor" onSubmit={save}>
      <div className="staff-editor-main">
        <label>Заголовок<input name="title" required maxLength={120} defaultValue={post.title} /></label>
        <label>Краткое описание<textarea name="summary" required maxLength={300} rows={3} defaultValue={post.summary} /><small>Выводится в ленте новостей.</small></label>
        <label>Теги<input name="tags" defaultValue={post.tags.join(', ')} placeholder="обновление, событие" /><small>Через запятую, не более 10 тегов.</small></label>
        <div className="staff-markdown-field"><div className="staff-markdown-heading"><span>Полный текст в Markdown</span><div><button type="button" data-active={!preview} onClick={() => setPreview(false)}>Редактор</button><button type="button" data-active={preview} onClick={() => setPreview(true)}>Предпросмотр</button></div></div>{preview ? <div className="staff-markdown-preview"><ReactMarkdown>{content}</ReactMarkdown></div> : <textarea name="content" required maxLength={20000} rows={18} value={content} onChange={event => setContent(event.target.value)} />}{preview && <input type="hidden" name="content" value={content} />}<small>Поддерживаются заголовки, списки, цитаты, ссылки и изображения. HTML показывается как текст.</small></div>
      </div>
      <aside className="staff-editor-side">
        <section><h2>Публикация</h2><label className="staff-active-checkbox"><input name="is_published" type="checkbox" value="true" defaultChecked={post.isPublished} />Опубликовать на сайте</label><p>Черновик доступен только в панели команды.</p></section>
        <section><h2>Обложка</h2>{post.coverImage && <div className="staff-current-cover"><SmoothImage src={post.coverImage} alt={post.coverAlt || 'Текущая обложка'} width={640} height={360} /></div>}<label>Загрузить изображение<input name="photo" type="file" accept="image/png,image/jpeg,image/webp,image/gif" /><small>PNG, JPEG, WEBP или GIF до 10 МБ.</small></label><label>Описание обложки<input name="cover_alt" maxLength={200} defaultValue={post.coverAlt} /></label>{post.coverImage && <label className="staff-active-checkbox"><input name="remove_cover" type="checkbox" value="true" />Удалить текущую обложку</label>}</section>
      </aside>
      <div className="staff-editor-actions"><button className="button button-light" disabled={busy} type="submit">{isNew ? 'Создать новость' : 'Сохранить изменения'}</button><Link className="staff-secondary-button" to="/news">Отмена</Link></div>
    </form>
  </div>;
}
