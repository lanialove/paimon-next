import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Skeleton } from '../components/Skeleton';
import { ModalDialog } from '../components/ModalDialog';
import { StaffApiError } from './staffApi';
import { StaffConfirmDialog, type StaffConfirmState } from './StaffConfirmDialog';
import { formatDateSafe } from '../utils/safe';
import {
  cancelStaffHelpRequest, createStaffAssistanceMode, getStaffAssistance,
  getStaffHelpRequest, reassignStaffHelpRequest,
  setStaffAssistanceModeActive, setStaffHelperActive,
  type StaffAssistance, type StaffHelpRequestDetails, type StaffHelper,
} from './staffOperations';

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const formatDate = (value: string | null) => formatDateSafe(value, dateFormatter);

function HelpRequestDialog({ id, csrf, helpers, statusLabels, onClose, onChanged, onSessionExpired }: {
  id: number;
  csrf: string;
  helpers: StaffHelper[];
  statusLabels: Record<string, string>;
  onClose: () => void;
  onChanged: () => void;
  onSessionExpired: () => void;
}) {
  const [data, setData] = useState<StaffHelpRequestDetails>();
  const [helperId, setHelperId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try { setData(await getStaffHelpRequest(id, signal)); } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить заявку');
    }
  }, [id, onSessionExpired]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const reassign = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!helperId) return;
    setBusy(true); setError('');
    try {
      await reassignStaffHelpRequest(id, Number(helperId), csrf);
      await load(); onChanged();
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось назначить помогатора');
    }
    finally { setBusy(false); }
  };
  return <ModalDialog label={`Заявка #${id}`} onClose={() => { if (!busy) onClose(); }}><div className="staff-form staff-help-detail">
    {!data && error && <><p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p><div className="staff-editor-actions"><button type="button" className="staff-secondary-button" onClick={onClose}>Закрыть</button></div></>}
    {!data && !error && <Skeleton height="24rem" />}
    {data && <>
      <div className="staff-panel-heading"><div><h2>Заявка #{id}</h2><p>{data.request.gameName}: {data.request.modeName}</p></div><span className="staff-role-badge">{statusLabels[data.request.status] || data.request.status}</span></div>
      <dl className="staff-help-summary"><div><dt>Проситель</dt><dd>{data.request.requesterTag || `Игрок #${data.request.requesterId}`}</dd></div><div><dt>Текущий помогатор</dt><dd>{data.request.helperTag || 'Не назначен'}</dd></div><div><dt>Создана</dt><dd>{formatDate(data.request.createdAt)}</dd></div><div><dt>Изменена</dt><dd>{formatDate(data.request.updatedAt)}</dd></div></dl>
      <form className="staff-stacked-form" onSubmit={reassign}><label>Переназначить помогатора<select required value={helperId} onChange={event => setHelperId(event.target.value)}><option value="" disabled>Выберите помогатора</option>{helpers.filter(helper => helper.isActive && !helper.isPaused && helper.dmAvailable).map(helper => <option key={helper.id} value={helper.id}>{helper.tag || `Игрок #${helper.id}`}</option>)}</select></label><button className="button button-light" disabled={busy || !helperId}>Сохранить назначение</button></form>
      {error && <p className="staff-inline-error" role="alert">{error}</p>}
      <section><h3>История предложений</h3><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Помогатор</th><th>Статус</th><th>Создано</th><th>Ответ</th></tr></thead><tbody>{data.offers.map(offer => <tr key={offer.id}><td data-label="Помогатор">{offer.helperTag || `Игрок #${offer.helperId}`}</td><td data-label="Статус">{offer.status}</td><td data-label="Создано">{formatDate(offer.createdAt)}</td><td data-label="Ответ">{formatDate(offer.respondedAt)}</td></tr>)}</tbody></table>{!data.offers.length && <p className="staff-empty">Предложений ещё не было.</p>}</div></section>
    </>}
  </div></ModalDialog>;
}

export function AssistanceAdminPage({ csrf, onSessionExpired }: { csrf: string; onSessionExpired: () => void }) {
  const [data, setData] = useState<StaffAssistance>();
  const [mode, setMode] = useState({ gameCode: '', name: '' });
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<number | null>(null);
  const [confirmState, setConfirmState] = useState<StaffConfirmState | null>(null);
  const search = params.toString();
  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try {
      const result = await getStaffAssistance(search ? `?${search}` : '', signal);
      setData(result);
      setMode(current => ({ ...current, gameCode: current.gameCode || result.games[0]?.code || '' }));
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить помощь игрокам');
    }
  }, [search, onSessionExpired]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const updateFilter = (key: string, value: string) => { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); setParams(next, { replace: true }); };
  const run = async (operation: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await operation(); await load(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось выполнить операцию');
    }
    finally { setBusy(false); }
  };
  const create = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => { await createStaffAssistanceMode(mode.gameCode, mode.name, csrf); setMode(current => ({ ...current, name: '' })); });
  };
  return <div className="staff-content-page">
    <header className="staff-page-heading"><div><span className="staff-kicker">Координация</span><h1>Помощь игрокам</h1><p>Режимы, доступность помогаторов и состояние заявок из Telegram.</p></div></header>
    {error && <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p>}
    {!data && !error ? <Skeleton height="34rem" /> : data ? <>
      <section className="staff-panel staff-directory-section"><div className="staff-panel-heading"><div><h2>Добавить режим</h2><p>Новый режим становится доступен для выбора помогаторами и в заявках.</p></div></div><form className="staff-inline-form" onSubmit={create}><label>Игра<select value={mode.gameCode} onChange={event => setMode({ ...mode, gameCode: event.target.value })}>{data.games.map(game => <option key={game.code} value={game.code}>{game.name}</option>)}</select></label><label>Название режима<input required maxLength={100} value={mode.name} onChange={event => setMode({ ...mode, name: event.target.value })} /></label><button className="button button-light" disabled={busy || !mode.gameCode}>Добавить</button></form></section>
      <section className="staff-panel staff-catalog-list"><div className="staff-panel-heading"><div><h2>Режимы игр</h2><p>Скрытие не удаляет связи и историю заявок.</p></div></div><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Игра</th><th>Режим</th><th>Помогаторы</th><th>Статус</th><th>Действие</th></tr></thead><tbody>{data.modes.map(item => <tr key={item.id}><td data-label="Игра">{item.gameName}</td><td data-label="Режим"><strong className="staff-action-name">{item.name}</strong></td><td data-label="Помогаторы">{item.helperCount}</td><td data-label="Статус"><span className="staff-status" data-active={item.isActive}>{item.isActive ? 'Активен' : 'Скрыт'}</span></td><td data-label="Действие"><button type="button" className="staff-quiet-button" disabled={busy} onClick={() => void run(() => setStaffAssistanceModeActive(item.id, !item.isActive, csrf))}>{item.isActive ? 'Скрыть' : 'Активировать'}</button></td></tr>)}{!data.modes.length && <tr><td colSpan={5}>Режимы не настроены.</td></tr>}</tbody></table></div></section>
      <section className="staff-panel staff-catalog-list"><div className="staff-panel-heading"><div><h2>Помогаторы</h2><p>Отключение администратором не меняет их выбранные режимы.</p></div></div><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Игрок</th><th>Режимы</th><th>ЛС</th><th>Завершено</th><th>Статус</th><th>Действие</th></tr></thead><tbody>{data.helpers.map(helper => <tr key={helper.id}><td data-label="Игрок"><strong className="staff-action-name">{helper.tag || `Игрок #${helper.id}`}</strong></td><td data-label="Режимы">{helper.modes || 'Не выбраны'}</td><td data-label="ЛС">{helper.dmAvailable ? 'Доступны' : 'Нужен /start'}</td><td data-label="Завершено">{helper.completedCount}</td><td data-label="Статус">{!helper.isActive ? 'Отключён' : helper.isPaused ? 'На паузе' : 'Принимает заявки'}</td><td data-label="Действие"><button type="button" className="staff-quiet-button" disabled={busy} onClick={() => void run(() => setStaffHelperActive(helper.id, !helper.isActive, csrf))}>{helper.isActive ? 'Отключить' : 'Включить'}</button></td></tr>)}{!data.helpers.length && <tr><td colSpan={6}>Помогаторов пока нет.</td></tr>}</tbody></table></div></section>
      <section className="staff-panel staff-catalog-list"><div className="staff-panel-heading"><div><h2>Заявки</h2><p>Отмена закрывает активную заявку и ожидающие предложения.</p></div></div><div className="staff-filter-bar"><div className="staff-filter-group"><label htmlFor="staff-help-status">Статус</label><select id="staff-help-status" value={params.get('status') ?? ''} onChange={event => updateFilter('status', event.target.value)}><option value="">Все статусы</option>{Object.entries(data.statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div><div className="staff-filter-group"><label htmlFor="staff-help-game">Игра</label><select id="staff-help-game" value={params.get('game') ?? ''} onChange={event => updateFilter('game', event.target.value)}><option value="">Все игры</option>{data.games.map(game => <option key={game.code} value={game.code}>{game.name}</option>)}</select></div></div><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>ID</th><th>Проситель</th><th>Игра и режим</th><th>Помогатор</th><th>Время</th><th>Статус</th><th>Действие</th></tr></thead><tbody>{data.requests.map(request => <tr key={request.id}><td data-label="ID">#{request.id}</td><td data-label="Проситель">{request.requesterTag || `Игрок #${request.requesterId}`}</td><td data-label="Игра и режим"><div className="staff-primary-cell"><strong>{request.modeName}</strong><span>{request.gameName}</span></div></td><td data-label="Помогатор">{request.helperTag || '—'}</td><td data-label="Время">{formatDate(request.scheduledFor)}</td><td data-label="Статус"><span className="staff-role-badge">{data.statusLabels[request.status] || request.status}</span></td><td data-label="Действие"><div className="staff-help-actions"><button type="button" className="staff-secondary-button" onClick={() => setSelectedRequest(request.id)}>Подробнее</button>{request.canCancel && <button type="button" className="staff-danger-outline-button" disabled={busy} onClick={() => setConfirmState({ title: `Отменить заявку #${request.id}?`, description: 'Активная заявка и ожидающие предложения будут закрыты.', confirmLabel: 'Отменить заявку', onConfirm: () => run(() => cancelStaffHelpRequest(request.id, csrf)) })}>Отменить</button>}</div></td></tr>)}{!data.requests.length && <tr><td colSpan={7}>Заявки не найдены.</td></tr>}</tbody></table></div></section>
    </> : null}{data && selectedRequest && <HelpRequestDialog id={selectedRequest} csrf={csrf} helpers={data.helpers} statusLabels={data.statusLabels} onClose={() => setSelectedRequest(null)} onChanged={() => void load()} onSessionExpired={onSessionExpired} />}
    <StaffConfirmDialog state={confirmState} busy={busy} onClose={() => setConfirmState(null)} />
  </div>;
}
