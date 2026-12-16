import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { Delete02Icon, PencilEdit01Icon } from '@hugeicons/core-free-icons';
import { ModalDialog } from '../components/ModalDialog';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { StaffApiError } from './staffApi';
import { formatDateSafe } from '../utils/safe';
import {
  deleteStaffTierlist, getStaffTierlist, listStaffTierlists, listTierlistCatalog,
  updateStaffTierlist, type StaffTierlistDetail, type StaffTierlistSummary,
} from './staffTierlists';
import { TierlistTabs } from './TierlistTabs';

type PageProps = { csrf: string; onSessionExpired: () => void };
const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });

export function StaffTierlistsPage({ csrf, onSessionExpired }: PageProps) {
  const [items, setItems] = useState<StaffTierlistSummary[] | null>(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<StaffTierlistSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const load = useCallback(async () => {
    setError('');
    try { setItems(await listStaffTierlists()); } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить тирлисты');
    }
  }, [onSessionExpired]);
  useEffect(() => { void load(); }, [load]);
  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setError('');
    try {
      await deleteStaffTierlist(csrf, deleting.id);
      setDeleting(null);
      await load();
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось удалить тирлист');
    }
    finally { setBusy(false); }
  }
  if (!items && error) return <PageState kind="error" onRetry={() => void load()} />;
  if (!items) return <Skeleton height="30rem" />;
  const visible = items.filter(item => `${item.title} ${item.owner.tag}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')));
  return <div className="staff-content-page"><TierlistTabs />
    <header className="staff-page-heading"><div><span className="staff-kicker">Модерация</span><h1>Тирлисты игроков</h1><p>Просмотр, редактирование и удаление пользовательских раскладок.</p></div></header>
    {error && <p className="staff-inline-error" role="alert">{error}</p>}
    <div className="staff-filter-bar staff-panel"><div className="staff-filter-group staff-news-search"><label htmlFor="staff-tierlist-search">Поиск</label><input id="staff-tierlist-search" type="search" value={query} placeholder="Название или игрок" onChange={event => { const next = new URLSearchParams(searchParams); if (event.target.value) next.set('q', event.target.value); else next.delete('q'); setSearchParams(next); }} /></div><span className="staff-filter-count">Найдено: {visible.length}</span></div>
    {visible.length ? <div className="staff-tierlist-grid">{visible.map(item => <article className="staff-panel staff-tierlist-card" key={item.id}>
      <div className="staff-tierlist-card-heading"><div><h2>{item.title}</h2><p>{item.owner.tag || `Игрок ${item.owner.id}`}</p></div><div className="staff-account-actions"><Link aria-label={`Изменить ${item.title}`} to={`/tierlists/${item.id}/edit`}><HugeiconsIcon icon={PencilEdit01Icon} size={17} /></Link><button className="staff-danger-action" type="button" aria-label={`Удалить ${item.title}`} onClick={() => setDeleting(item)}><HugeiconsIcon icon={Delete02Icon} size={17} /></button></div></div>
      <div className="staff-tierlist-previews">{item.previewRows.map(row => <div key={row.code}><strong>{row.code}</strong><div>{row.characters.map(character => <SmoothImage key={character.id} src={character.image} alt={character.name} width={256} height={256} />)}</div></div>)}</div>
      <div className="staff-tierlist-card-meta"><span>{item.gameNames.join(', ')}</span><span>{item.rankedCount} из {item.totalCount} размечено</span><time dateTime={item.updatedAt}>{formatDateSafe(item.updatedAt, dateFormatter)}</time></div>
    </article>)}</div> : <section className="staff-panel staff-empty-panel"><p className="staff-empty">Тирлисты не найдены.</p></section>}
    {deleting && <ModalDialog label="Удалить тирлист" onClose={() => { if (!busy) setDeleting(null); }}><div className="staff-delete-dialog"><h2>Удалить «{deleting.title}»?</h2><p>Раскладка игрока {deleting.owner.tag || deleting.owner.id} будет удалена без возможности восстановления.</p><div className="staff-delete-actions"><button className="staff-secondary-button" disabled={busy} type="button" autoFocus onClick={() => setDeleting(null)}>Отмена</button><button className="staff-danger-button" disabled={busy} type="button" onClick={() => void remove()}>Удалить тирлист</button></div></div></ModalDialog>}
  </div>;
}

export function StaffTierlistEditor({ csrf, onSessionExpired }: PageProps) {
  const { id } = useParams();
  const [item, setItem] = useState<StaffTierlistDetail | null>(null);
  const [games, setGames] = useState<{ code: string; name: string }[]>([]);
  const [entries, setEntries] = useState('[]');
  const [descriptions, setDescriptions] = useState('{}');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setItem(null);
    setError('');
    Promise.all([getStaffTierlist(id || '', controller.signal), listTierlistCatalog(controller.signal)]).then(([tierlist, catalog]) => {
      setItem(tierlist);
      setEntries(JSON.stringify(tierlist.entries, null, 2));
      setDescriptions(JSON.stringify(tierlist.tierDescriptions, null, 2));
      setGames(catalog.games.filter(game => catalog.characters.some(character => character.game === game.code)));
    }).catch((reason: unknown) => {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить тирлист');
    });
    return () => controller.abort();
  }, [id, attempt, onSessionExpired]);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!item) return;
    setBusy(true);
    setError('');
    try {
      const parsedEntries = JSON.parse(entries);
      const parsedDescriptions = JSON.parse(descriptions);
      const data = new FormData(event.currentTarget);
      const updated = {
        ...item, title: String(data.get('title')), authorNote: String(data.get('authorNote')),
        gameCodes: data.getAll('games').map(String), entries: parsedEntries,
        tierDescriptions: parsedDescriptions,
      };
      const result = await updateStaffTierlist(csrf, updated);
      setItem(result);
      setEntries(JSON.stringify(result.entries, null, 2));
      setDescriptions(JSON.stringify(result.tierDescriptions, null, 2));
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить тирлист');
    } finally { setBusy(false); }
  }
  if (!item && error) return <PageState kind="error" onRetry={() => setAttempt(value => value + 1)} />;
  if (!item) return <Skeleton height="30rem" />;
  return <div className="staff-content-page"><TierlistTabs />
    <header className="staff-page-heading"><div><span className="staff-kicker">Раскладка игрока {item.owner.tag || item.owner.id}</span><h1>Модерация тирлиста</h1><p>Изменения сохраняются от имени staff и не отправляют Telegram-анонс.</p></div><Link className="staff-secondary-button" to="/tierlists">К списку</Link></header>
    {error && <p className="staff-inline-error" role="alert">{error}</p>}
    <form className="staff-panel staff-tierlist-editor" onSubmit={save}>
      <label>Название<input name="title" required maxLength={100} defaultValue={item.title} /></label>
      <label>Пояснительная записка<textarea name="authorNote" maxLength={2000} rows={4} defaultValue={item.authorNote} /></label>
      <fieldset><legend>Игры</legend><div className="staff-game-checkboxes">{games.map(game => <label key={game.code}><input name="games" type="checkbox" value={game.code} defaultChecked={item.gameCodes.includes(game.code)} />{game.name}</label>)}</div></fieldset>
      <label>Раскладка в JSON<textarea className="staff-json-textarea" value={entries} onChange={event => setEntries(event.target.value)} rows={20} spellCheck={false} /><small>Массив объектов character_id и tier. Неуказанные персонажи будут добавлены без тира.</small></label>
      <label>Описания тиров в JSON<textarea className="staff-json-textarea" value={descriptions} onChange={event => setDescriptions(event.target.value)} rows={7} spellCheck={false} /></label>
      <div className="staff-editor-actions"><button className="button button-light" disabled={busy} type="submit">Сохранить как staff</button><span>Версия: {item.version}</span></div>
    </form>
  </div>;
}
