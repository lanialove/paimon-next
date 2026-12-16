import { useCallback, useEffect, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, Delete02Icon, PencilEdit01Icon } from '@hugeicons/core-free-icons';
import { ModalDialog } from '../components/ModalDialog';
import { Skeleton } from '../components/Skeleton';
import { legacyHref } from '../app/navigation';
import { StaffApiError } from './staffApi';
import { formatDateSafe, safeExternalHref } from '../utils/safe';
import {
  deleteStaffStream, getStaffStreams, saveStaffStream,
  type StaffGame, type StaffStream, type StaffStreamInput,
} from './staffOperations';

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
const formatDate = (value: string) => formatDateSafe(value ? value + 'T12:00:00' : '', dateFormatter);

function emptyStream(games: StaffGame[]): StaffStreamInput {
  const today = new Date().toISOString().slice(0, 10);
  return { title: '', description: '', gameCode: games[0]?.code ?? '', startDate: today, endDate: today, url: '' };
}

function StreamEditor({ initial, games, csrf, onSaved, onClose, onSessionExpired }: {
  initial: StaffStreamInput;
  games: StaffGame[];
  csrf: string;
  onSaved: () => void;
  onClose: () => void;
  onSessionExpired: () => void;
}) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = 'id' in initial ? (initial as StaffStream).id : undefined;
  const update = <K extends keyof StaffStreamInput>(key: K, value: StaffStreamInput[K]) => setForm(current => ({ ...current, [key]: value }));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await saveStaffStream(form, csrf, id);
      onSaved();
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить стрим');
    } finally {
      setBusy(false);
    }
  };
  return <ModalDialog label={id ? 'Изменить стрим' : 'Добавить стрим'} onClose={() => { if (!busy) onClose(); }}>
    <form className="staff-form" onSubmit={submit}>
      <h2>{id ? 'Изменить стрим' : 'Добавить стрим'}</h2>
      <label>Название<input required maxLength={120} value={form.title} onChange={event => update('title', event.target.value)} /></label>
      <div className="staff-form-grid">
        <label>Игра<select required value={form.gameCode} onChange={event => update('gameCode', event.target.value)}>{games.map(game => <option key={game.code} value={game.code}>{game.name}</option>)}</select></label>
        <label>Ссылка<input type="url" maxLength={500} placeholder="https://…" value={form.url} onChange={event => update('url', event.target.value)} /></label>
        <label>Дата начала<input required type="date" value={form.startDate} onChange={event => update('startDate', event.target.value)} /></label>
        <label>Дата окончания<input required type="date" min={form.startDate} value={form.endDate} onChange={event => update('endDate', event.target.value)} /></label>
      </div>
      <label>Описание<textarea rows={4} maxLength={1000} value={form.description} onChange={event => update('description', event.target.value)} /></label>
      {error && <p className="staff-inline-error" role="alert">{error}</p>}
      <div className="staff-editor-actions"><button className="staff-secondary-button" type="button" disabled={busy} onClick={onClose}>Отмена</button><button className="button button-light" disabled={busy || !form.gameCode}>{busy ? 'Сохраняем…' : 'Сохранить'}</button></div>
    </form>
  </ModalDialog>;
}

export function StreamsAdminPage({ csrf, onSessionExpired }: { csrf: string; onSessionExpired: () => void }) {
  const [data, setData] = useState<{ streams: StaffStream[]; games: StaffGame[] }>();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<StaffStreamInput | StaffStream | null>(null);
  const [deleting, setDeleting] = useState<StaffStream | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try { setData(await getStaffStreams(signal)); } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить стримы');
    }
  }, [onSessionExpired]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteStaffStream(deleting.id, csrf);
      setDeleting(null);
      await load();
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось удалить стрим');
    } finally {
      setBusy(false);
    }
  };
  return <div className="staff-content-page">
    <header className="staff-page-heading"><div><span className="staff-kicker">Календарь</span><h1>Стримы</h1><p>Ручные трансляции дополняют игровые ивенты, баннеры и циклы из автоматических источников.</p></div><div className="staff-heading-actions">{legacyHref('/calendar') && <a className="staff-secondary-button" href={legacyHref('/calendar')}>Публичный календарь</a>}<button type="button" className="button button-light" disabled={!data?.games.length} onClick={() => data && setEditing(emptyStream(data.games))}><HugeiconsIcon icon={Add01Icon} size={18} />Добавить</button></div></header>
    {error && <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p>}
    {!data && !error ? <Skeleton height="28rem" /> : data ? <section className="staff-panel staff-catalog-list"><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Период</th><th>Стрим</th><th>Игра</th><th><span className="sr-only">Действия</span></th></tr></thead><tbody>{data.streams.map(stream => <tr key={stream.id}>
      <td data-label="Период">{formatDate(stream.startDate)}{stream.endDate !== stream.startDate ? ` — ${formatDate(stream.endDate)}` : ''}</td>
      <td data-label="Стрим"><div className="staff-primary-cell"><strong>{stream.title}</strong>{stream.description && <span>{stream.description}</span>}{safeExternalHref(stream.url) && <a href={safeExternalHref(stream.url)} target="_blank" rel="noopener noreferrer">Открыть трансляцию</a>}</div></td>
      <td data-label="Игра">{stream.gameName || data.games.find(game => game.code === stream.gameCode)?.name || stream.gameCode}</td>
      <td data-label="Действия"><div className="staff-account-actions"><button type="button" aria-label={`Изменить ${stream.title}`} onClick={() => setEditing(stream)}><HugeiconsIcon icon={PencilEdit01Icon} size={17} /></button><button type="button" className="staff-danger-action" aria-label={`Удалить ${stream.title}`} onClick={() => setDeleting(stream)}><HugeiconsIcon icon={Delete02Icon} size={17} /></button></div></td>
    </tr>)}</tbody></table>{!data.streams.length && <p className="staff-empty">Стримов пока нет.</p>}</div></section> : null}
    {editing && data && <StreamEditor initial={editing} games={data.games} csrf={csrf} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} onSessionExpired={onSessionExpired} />}
    {deleting && <ModalDialog label="Удалить стрим" onClose={() => { if (!busy) setDeleting(null); }}><div className="staff-delete-dialog"><h2>Удалить «{deleting.title}»?</h2><p>Событие исчезнет из нового и старого календаря.</p>{error && <p className="staff-inline-error" role="alert">{error}</p>}<div className="staff-delete-actions"><button type="button" className="staff-secondary-button" disabled={busy} autoFocus onClick={() => setDeleting(null)}>Отмена</button><button type="button" className="staff-danger-button" disabled={busy} onClick={() => void remove()}>Удалить</button></div></div></ModalDialog>}
  </div>;
}
