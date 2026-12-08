import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Skeleton } from '../components/Skeleton';
import { PageState } from '../components/PageState';
import { StaffApiError } from './staffApi';
import { getStaffAudit, type StaffAuditPage } from './staffOperations';

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

const actionLabels: Record<string, string> = {
  create: 'Создание', update: 'Изменение', delete: 'Удаление', restore: 'Восстановление',
  activate: 'Включение', deactivate: 'Отключение', cancel: 'Отмена', restart: 'Перезапуск',
  calculate: 'Расчёт', login: 'Вход', logout: 'Выход', sync: 'Синхронизация',
};
const entityLabels: Record<string, string> = {
  calendar_event: 'Стрим', user: 'Игрок', user_title: 'Титул', character: 'Карточка персонажа',
  position: 'Должность', tag: 'Тег', tag_alias: 'Алиас', character_affiliation: 'Принадлежность роли',
  affiliation: 'Принадлежность', game_mode: 'Режим помощи', helper: 'Помогатор', help_request: 'Заявка',
  wish_event: 'Молитвы', wish_reward_rule: 'Правило наград', wish_banner: 'Баннер молитв',
  wish_item: 'Предмет молитв', game: 'Игра', news: 'Новость', media: 'Медиа', tier_list: 'Тирлист',
  character_catalog: 'Канонический персонаж', staff_account: 'Рабочий аккаунт',
};
const label = (values: Record<string, string>, value: string) => values[value] ?? value;

export function AuditPage({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [search, setSearch] = useSearchParams();
  const [data, setData] = useState<StaffAuditPage>();
  const [error, setError] = useState('');
  const query = search.toString();
  const page = Math.max(1, Number(search.get('page')) || 1);
  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try { setData(await getStaffAudit(query, signal)); } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить журнал');
    }
  }, [onSessionExpired, query]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const filters = useMemo(() => data?.filters, [data]);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearch(next);
  };
  if (!data && error) return <PageState kind="error" onRetry={() => void load()} />;
  return <div className="staff-content-page">
    <header className="staff-page-heading"><div><span className="staff-kicker">Контроль</span><h1>Журнал действий</h1><p>Изменения рабочих аккаунтов и контента в Murrlestia Staff. Старый Telegram-аудит сюда не смешивается.</p></div></header>
    {error && <p className="staff-inline-error" role="alert">{error}<button onClick={() => void load()}>Повторить</button></p>}
    <section className="staff-panel staff-filter-bar" aria-label="Фильтры журнала">
      <label className="staff-filter-group">Действие<select value={search.get('action') ?? ''} onChange={event => update('action', event.target.value)}><option value="">Все действия</option>{filters?.actions.map(value => <option key={value} value={value}>{label(actionLabels, value)}</option>)}</select></label>
      <label className="staff-filter-group">Раздел<select value={search.get('entity_type') ?? ''} onChange={event => update('entity_type', event.target.value)}><option value="">Все разделы</option>{filters?.entityTypes.map(value => <option key={value} value={value}>{label(entityLabels, value)}</option>)}</select></label>
      <label className="staff-filter-group">Сотрудник<select value={search.get('account_id') ?? ''} onChange={event => update('account_id', event.target.value)}><option value="">Все сотрудники</option>{filters?.accounts.map(account => <option key={account.id} value={account.id}>{account.name} ({account.login})</option>)}</select></label>
      <label className="staff-filter-group">На странице<select value={search.get('page_size') ?? '50'} onChange={event => update('page_size', event.target.value)}>{[10, 25, 50, 100].map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      {query && <button className="staff-quiet-button" onClick={() => setSearch({})}>Сбросить</button>}
      {data && <span className="staff-filter-count">Записей: {data.total}</span>}
    </section>
    {!data ? <Skeleton height="32rem" /> : <section className="staff-panel staff-catalog-list">
      <div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Дата</th><th>Сотрудник</th><th>Действие</th><th>Сущность</th><th>Подробности</th></tr></thead><tbody>{data.items.map(item => <tr key={item.id}>
        <td data-label="Дата"><time dateTime={item.createdAt}>{dateFormatter.format(new Date(item.createdAt))}</time></td>
        <td data-label="Сотрудник"><div className="staff-account-name"><strong>{item.accountName}</strong>{item.accountLogin && <small>{item.accountLogin}</small>}</div></td>
        <td data-label="Действие">{label(actionLabels, item.action)}</td>
        <td data-label="Сущность"><span className="staff-entity"><strong>{label(entityLabels, item.entityType)}</strong>{item.entityId && <code>#{item.entityId}</code>}</span></td>
        <td data-label="Подробности">{Object.keys(item.details).length ? <details className="staff-audit-details"><summary>Показать JSON</summary><pre>{JSON.stringify(item.details, null, 2)}</pre></details> : '—'}</td>
      </tr>)}</tbody></table>{!data.items.length && <p className="staff-empty">По выбранным фильтрам записей нет.</p>}</div>
      {data.pages > 1 && <nav className="staff-pagination" aria-label="Страницы журнала"><button className="staff-secondary-button" disabled={page <= 1} onClick={() => update('page', String(page - 1))}>Назад</button><span>Страница {data.page} из {data.pages}</span><button className="staff-secondary-button" disabled={page >= data.pages} onClick={() => update('page', String(page + 1))}>Вперёд</button></nav>}
    </section>}
  </div>;
}
