import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { legacyHref } from '../app/navigation';
import { StaffApiError } from './staffApi';
import { StaffConfirmDialog, type StaffConfirmState } from './StaffConfirmDialog';
import { formatDateSafe } from '../utils/safe';
import {
  calculateStaffWishWinners, createStaffWishBanner, createStaffWishItem, deleteStaffWishItem,
  getStaffWishes, restartStaffWishEvent, setStaffWishAllowance, setStaffWishBannerActive, syncStaffWishes,
  updateStaffWishReward, type StaffWishItemInput, type StaffWishRewardRule, type StaffWishes,
} from './staffOperations';

const VIEWS = [
  ['event', 'Ивент'], ['rewards', 'Задания'], ['banners', 'Баннеры'],
  ['participants', 'Участники'], ['archive', 'Архив'],
] as const;
const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const formatDate = (value: string) => formatDateSafe(value, dateFormatter);

export function WishesAdminPage({ csrf, onSessionExpired }: { csrf: string; onSessionExpired: () => void }) {
  const [data, setData] = useState<StaffWishes>();
  const [params, setParams] = useSearchParams();
  const view = VIEWS.some(([id]) => id === params.get('view')) ? params.get('view') as typeof VIEWS[number][0] : 'event';
  const [allowance, setAllowance] = useState(300);
  const [bannerName, setBannerName] = useState('');
  const [item, setItem] = useState<Omit<StaffWishItemInput, 'bannerId'>>({ name: '', displayName: '', rarity: 5, itemType: 'character', featured: false, imageUrl: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<StaffConfirmState | null>(null);
  const selectedBanner = Number(params.get('banner')) || undefined;
  const selectedGame = params.get('game') || 'genshin';
  const load = useCallback(async (bannerId = selectedBanner, signal?: AbortSignal) => {
    setError('');
    try {
      const result = await getStaffWishes(bannerId, selectedGame, signal);
      setData(result); setAllowance(result.event.pullAllowance);
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить молитвы');
    }
  }, [selectedBanner, selectedGame, onSessionExpired]);
  useEffect(() => {
    const controller = new AbortController();
    void load(selectedBanner, controller.signal);
    return () => controller.abort();
  }, [load, selectedBanner]);
  const run = async (operation: () => Promise<unknown>, message = '') => {
    setBusy(true); setError(''); setNotice('');
    try { await operation(); await load(); if (message) setNotice(message); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось выполнить операцию');
    }
    finally { setBusy(false); }
  };
  const chooseView = (value: string) => { const next = new URLSearchParams(params); next.set('view', value); setParams(next); };
  const chooseGame = (gameCode: string) => {
    const next = new URLSearchParams(params);
    next.set('game', gameCode); next.delete('banner'); setParams(next);
  };
  const chooseBanner = (id: number) => { const next = new URLSearchParams(params); next.set('view', 'banners'); next.set('banner', String(id)); setParams(next); };
  const updateRule = (rule: StaffWishRewardRule) => setData(current => current ? { ...current, rewardRules: current.rewardRules.map(item => item.code === rule.code ? rule : item) } : current);
  const saveAllowance = (event: React.FormEvent) => { event.preventDefault(); void run(() => setStaffWishAllowance(allowance, selectedGame, csrf), 'Лимит сохранён'); };
  const createBanner = (event: React.FormEvent) => {
    event.preventDefault();
    void run(async () => { await createStaffWishBanner(bannerName, selectedGame, csrf); setBannerName(''); }, 'Баннер создан');
  };
  const createItem = (event: React.FormEvent) => {
    event.preventDefault();
    if (!data?.selectedBannerId) return;
    const bannerId = data.selectedBannerId;
    void run(async () => {
      await createStaffWishItem({ ...item, bannerId }, csrf);
      setItem({ name: '', displayName: '', rarity: 5, itemType: 'character', featured: false, imageUrl: '' });
    }, 'Предмет добавлен');
  };
  const synchronize = () => {
    void run(async () => {
      const result = await syncStaffWishes(selectedGame, csrf);
      const failure = Object.values(result).find(value => value.error);
      if (failure) throw new Error(failure.error);
    }, 'Баннеры синхронизированы');
  };
  return <div className="staff-content-page">
    <header className="staff-page-heading"><div><span className="staff-kicker">Месячный ивент</span><h1>Молитвы</h1><p>Локальная механика сообщества: содержимое баннеров, награды, участники и результаты.</p></div><div className="staff-heading-actions"><button type="button" className="staff-secondary-button" disabled={busy} onClick={synchronize}>Синхронизировать баннеры</button>{legacyHref('/wishes') && <a className="staff-secondary-button" href={legacyHref('/wishes')}>Открыть страницу молитв</a>}</div></header>
    <nav className="staff-content-tabs" aria-label="Игра для молитв">{data?.games.filter(game => ['genshin', 'hsr', 'zzz'].includes(game.code)).map(game => <button key={game.code} type="button" className={selectedGame === game.code ? 'active' : ''} aria-pressed={selectedGame === game.code} onClick={() => chooseGame(game.code)}>{game.name}</button>)}</nav>
    <nav className="staff-content-tabs" aria-label="Управление молитвами">{VIEWS.map(([id, label]) => <button key={id} type="button" className={view === id ? 'active' : ''} aria-pressed={view === id} onClick={() => chooseView(id)}>{label}</button>)}</nav>
    {error && <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p>}{notice && <p className="staff-auth-notice" role="status">{notice}</p>}
    {!data && !error ? <Skeleton height="36rem" /> : data ? <>
      {view === 'event' && <><section className="staff-panel staff-directory-section"><div className="staff-panel-heading"><div><h2>Текущий ивент: {data.event.period}</h2><p>Изменение лимита пересчитывает остаток молитв всех участников.</p></div><span className="staff-role-badge">{data.event.status === 'ACTIVE' ? 'Активен' : 'Архивирован'}</span></div><form className="staff-inline-form" onSubmit={saveAllowance}><label>Молитв на участника<input type="number" min={10} step={10} required value={allowance} onChange={event => setAllowance(Number(event.target.value))} /></label><button className="button button-light" disabled={busy}>Сохранить лимит</button></form><div className="staff-editor-actions"><button type="button" className="staff-secondary-button" disabled={busy} onClick={() => void run(() => calculateStaffWishWinners(selectedGame, csrf), 'Победители рассчитаны')}>Рассчитать победителей</button><button type="button" className="staff-danger-outline-button" disabled={busy} onClick={() => setConfirmState({ title: 'Перезапустить ивент?', description: 'Текущий ивент будет архивирован, счётчики нового начнутся с нуля.', confirmLabel: 'Перезапустить', onConfirm: () => run(() => restartStaffWishEvent(selectedGame, csrf), 'Ивент перезапущен') })}>Перезапустить ивент</button></div></section>
        <section className="staff-panel staff-directory-section"><div className="staff-panel-heading"><div><h2>Победители</h2><p>Выбираются среди участников, использовавших все доступные молитвы.</p></div></div><div className="staff-badge-list">{data.winners.map(winner => <span className="staff-role-badge" key={winner.kind}>{winner.kind === 'LUCKIEST' ? 'Самый удачливый' : 'Самый неудачливый'}: {winner.tag || `Игрок #${winner.userId}`}</span>)}{!data.winners.length && <p className="staff-empty">Победители ещё не рассчитаны.</p>}</div></section></>}
      {view === 'rewards' && <div className="staff-reward-list">{data.rewardRules.map(rule => <section className="staff-panel staff-directory-section" key={rule.code}><div className="staff-panel-heading"><div><h2>{rule.title}</h2><p>{rule.description}</p></div><label className="staff-active-checkbox"><input type="checkbox" checked={rule.isActive} onChange={event => updateRule({ ...rule, isActive: event.target.checked })} />Активно</label></div><div className="staff-reward-levels">{rule.levels.map(level => <fieldset key={level.level}><legend>Уровень {level.level}</legend><label>Порог<input type="number" min={1} max={100} value={level.threshold} onChange={event => updateRule({ ...rule, levels: rule.levels.map(item => item.level === level.level ? { ...item, threshold: Number(event.target.value) } : item) })} /></label><label>Молитв<input type="number" min={1} max={1000} value={level.reward} onChange={event => updateRule({ ...rule, levels: rule.levels.map(item => item.level === level.level ? { ...item, reward: Number(event.target.value) } : item) })} /></label></fieldset>)}</div><div className="staff-form-grid"><label>Лимит в день<input type="number" min={1} placeholder="Без ограничения" value={rule.dailyLimit ?? ''} onChange={event => updateRule({ ...rule, dailyLimit: event.target.value ? Number(event.target.value) : null })} /></label><label>Лимит в месяц<input type="number" min={1} placeholder="Без ограничения" value={rule.monthlyLimit ?? ''} onChange={event => updateRule({ ...rule, monthlyLimit: event.target.value ? Number(event.target.value) : null })} /></label></div><button type="button" className="staff-secondary-button" disabled={busy} onClick={() => void run(() => updateStaffWishReward(rule, csrf), 'Правило сохранено')}>Сохранить правило</button></section>)}</div>}
      {view === 'banners' && <><section className="staff-panel staff-directory-section"><form className="staff-inline-form" onSubmit={createBanner}><label>Название нового баннера<input required maxLength={100} value={bannerName} onChange={event => setBannerName(event.target.value)} /></label><button className="button button-light" disabled={busy}>Добавить баннер</button></form><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Название</th><th>Статус</th><th>Действие</th><th>Предметы</th></tr></thead><tbody>{data.banners.map(banner => <tr key={banner.id}><td data-label="Название"><strong className="staff-action-name">{banner.name}</strong></td><td data-label="Статус">{banner.isActive ? 'Активен' : 'Скрыт'}</td><td data-label="Действие"><button type="button" className="staff-quiet-button" disabled={busy} onClick={() => void run(() => setStaffWishBannerActive(banner.id, !banner.isActive, csrf))}>{banner.isActive ? 'Скрыть' : 'Активировать'}</button></td><td data-label="Предметы"><button type="button" className="staff-secondary-button" onClick={() => chooseBanner(banner.id)}>{data.selectedBannerId === banner.id ? 'Выбран' : 'Показать'}</button></td></tr>)}</tbody></table></div></section>
        <section className="staff-panel staff-directory-section"><div className="staff-panel-heading"><div><h2>Предметы баннера</h2><p>{data.banners.find(banner => banner.id === data.selectedBannerId)?.name}</p></div></div>{!data.banners.length && <p className="staff-empty">Баннеры ещё не синхронизированы.</p>}<form className="staff-wish-item-form" onSubmit={createItem}><label>Название EN<input required maxLength={100} value={item.name} onChange={event => setItem({ ...item, name: event.target.value })} /></label><label>Название RU<input maxLength={100} value={item.displayName} onChange={event => setItem({ ...item, displayName: event.target.value })} /></label><label>Редкость<select value={item.rarity} onChange={event => setItem({ ...item, rarity: Number(event.target.value) })}><option value={5}>5★</option><option value={4}>4★</option><option value={3}>3★</option></select></label><label>Тип<select value={item.itemType} onChange={event => setItem({ ...item, itemType: event.target.value as 'character' | 'weapon' })}><option value="character">Персонаж</option><option value="weapon">Оружие</option></select></label><label>Путь к изображению<input placeholder="/static/wishes/items/name.webp" value={item.imageUrl} onChange={event => setItem({ ...item, imageUrl: event.target.value })} /></label><label className="staff-active-checkbox"><input type="checkbox" checked={item.featured} onChange={event => setItem({ ...item, featured: event.target.checked })} />Featured</label><button className="button button-light" disabled={busy || !data.selectedBannerId}>Добавить предмет</button></form><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Изображение</th><th>Название RU</th><th>Название EN</th><th>Редкость</th><th>Тип</th><th>Featured</th><th>Действие</th></tr></thead><tbody>{data.items.map(wishItem => <tr key={wishItem.id}><td data-label="Изображение">{wishItem.imageUrl && <SmoothImage framed frameClassName="staff-wish-item-icon" src={legacyHref(wishItem.imageUrl) ?? wishItem.imageUrl} alt="" width={48} height={48} />}</td><td data-label="Название RU">{wishItem.displayName || wishItem.name}</td><td data-label="Название EN">{wishItem.name}</td><td data-label="Редкость">{wishItem.rarity}★</td><td data-label="Тип">{wishItem.itemType === 'character' ? 'Персонаж' : 'Оружие'}</td><td data-label="Featured">{wishItem.featured ? 'Да' : 'Нет'}</td><td data-label="Действие"><button type="button" className="staff-danger-outline-button" disabled={busy} onClick={() => setConfirmState({ title: `Удалить «${wishItem.displayName || wishItem.name}»?`, description: 'Предмет будет удалён из текущего баннера.', confirmLabel: 'Удалить', onConfirm: () => run(() => deleteStaffWishItem(wishItem.id, csrf)) })}>Удалить</button></td></tr>)}</tbody></table></div></section></>}
      {view === 'participants' && <><section className="staff-panel staff-catalog-list"><div className="staff-panel-heading"><div><h2>Участники</h2><p>Статистика текущего ивента.</p></div></div><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Игрок</th><th>Использовано</th><th>5★</th><th>Featured 5★</th><th>4★</th><th>Средний pity 5★</th><th>Текущий pity</th></tr></thead><tbody>{data.stats.map(stat => <tr key={stat.id}><td data-label="Игрок">{stat.tag || `Игрок #${stat.id}`}</td><td data-label="Использовано">{stat.used}</td><td data-label="5★">{stat.fiveStarCount}</td><td data-label="Featured 5★">{stat.featuredFiveCount}</td><td data-label="4★">{stat.fourStarCount}</td><td data-label="Средний pity 5★">{stat.averageFivePity?.toFixed(1) ?? '—'}</td><td data-label="Текущий pity">{stat.pity5} / {stat.pity4}</td></tr>)}{!data.stats.length && <tr><td colSpan={7}>Пока нет участников.</td></tr>}</tbody></table></div></section>
        <section className="staff-panel staff-catalog-list"><div className="staff-panel-heading"><div><h2>Последние начисления</h2><p>Награды за задания текущего ивента.</p></div></div><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Игрок</th><th>Задание</th><th>Молитвы</th><th>Дата</th></tr></thead><tbody>{data.rewardGrants.map((grant, index) => <tr key={`${grant.ruleCode}-${grant.createdAt}-${index}`}><td data-label="Игрок">{grant.tag || `Игрок #${grant.userId}`}</td><td data-label="Задание">{grant.title}, уровень {grant.level}</td><td data-label="Молитвы">+{grant.amount}</td><td data-label="Дата">{formatDate(grant.createdAt)}</td></tr>)}{!data.rewardGrants.length && <tr><td colSpan={4}>Начислений пока нет.</td></tr>}</tbody></table></div></section></>}
      {view === 'archive' && <section className="staff-panel staff-catalog-list"><div className="staff-panel-heading"><div><h2>Архив ивентов</h2><p>Перезапуск сохраняет предыдущий ивент и копирует содержимое его баннеров.</p></div></div><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>ID</th><th>Период</th><th>Лимит</th><th>Статус</th><th>Создан</th></tr></thead><tbody>{data.events.map(event => <tr key={event.id}><td data-label="ID">#{event.id}</td><td data-label="Период">{event.period}</td><td data-label="Лимит">{event.pullAllowance}</td><td data-label="Статус">{event.status === 'ACTIVE' ? 'Активен' : 'Архивирован'}</td><td data-label="Создан">{formatDate(event.createdAt)}</td></tr>)}</tbody></table></div></section>}
    </> : null}
    <StaffConfirmDialog state={confirmState} busy={busy} onClose={() => setConfirmState(null)} />
  </div>;
}
