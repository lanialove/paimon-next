import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, ArrowLeft01Icon, Delete02Icon, PencilEdit01Icon } from '@hugeicons/core-free-icons';
import { Skeleton } from '../components/Skeleton';
import { legacyHref } from '../app/navigation';
import { StaffApiError } from './staffApi';
import { DirectoryTabs } from './DirectoryTabs';
import { StaffConfirmDialog, type StaffConfirmState } from './StaffConfirmDialog';
import {
  addStaffPlayerTitle, deleteStaffPlayerTitle, getStaffPlayer, getStaffPlayers, updateStaffPlayer,
  type StaffGame, type StaffPlayer, type StaffPlayerSummary, type StaffCharacterSummary,
} from './staffOperations';

type PlayerDetails = Awaited<ReturnType<typeof getStaffPlayer>>;
type PageProps = { csrf: string; onSessionExpired: () => void };
const playerName = (player: { id: number; tag: string | null }) => player.tag || `Игрок #${player.id}`;

export function PlayersAdminPage({ onSessionExpired }: PageProps) {
  const [data, setData] = useState<{ players: StaffPlayerSummary[]; games: StaffGame[] }>();
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const load = useCallback(async () => {
    setError('');
    try { setData(await getStaffPlayers()); } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить игроков');
    }
  }, [onSessionExpired]);
  useEffect(() => { void load(); }, [load]);
  const players = data?.players.filter(player => `${playerName(player)} ${player.titles} ${player.gameNames}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru'))) ?? [];
  return <div className="staff-content-page"><DirectoryTabs />
    <header className="staff-page-heading"><div><span className="staff-kicker">Сообщество</span><h1>Игроки</h1><p>Публичные профили, дни рождения, игры, должности и титулы участников.</p></div></header>
    <div className="staff-filter-bar staff-panel"><div className="staff-filter-group staff-news-search"><label htmlFor="staff-players-q">Поиск</label><input id="staff-players-q" type="search" value={query} placeholder="Имя, титул или игра" onChange={event => { const next = new URLSearchParams(params); if (event.target.value) next.set('q', event.target.value); else next.delete('q'); setParams(next, { replace: true }); }} /></div><span className="staff-filter-count">{players.length} из {data?.players.length ?? 0}</span></div>
    {error && <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p>}
    {!data && !error ? <Skeleton height="30rem" /> : data ? <section className="staff-panel staff-catalog-list"><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Игрок</th><th>Титулы</th><th>Должность</th><th>День рождения</th><th>Игры</th><th><span className="sr-only">Действия</span></th></tr></thead><tbody>{players.map(player => <tr key={player.id}>
      <td data-label="Игрок"><div className="staff-primary-cell"><strong>{playerName(player)}</strong><span>{player.bio || 'Без описания'}</span></div></td><td data-label="Титулы">{player.titles || '—'}</td><td data-label="Должность">{player.chatPosition || '—'}</td><td data-label="День рождения">{player.birthday || '—'}</td><td data-label="Игры">{player.gameNames || '—'}</td><td data-label="Действия"><div className="staff-account-actions"><Link aria-label={`Изменить ${playerName(player)}`} to={`/players/${player.id}/edit`}><HugeiconsIcon icon={PencilEdit01Icon} size={17} /></Link></div></td>
    </tr>)}</tbody></table>{!players.length && <p className="staff-empty">Игроки не найдены.</p>}</div></section> : null}
  </div>;
}

export function PlayerEditor({ csrf, onSessionExpired }: PageProps) {
  const { id } = useParams();
  const userId = Number(id);
  const navigate = useNavigate();
  const [data, setData] = useState<PlayerDetails>();
  const [form, setForm] = useState<StaffPlayer>();
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<StaffConfirmState | null>(null);
  const validUserId = Number.isInteger(userId) && userId > 0;
  const load = useCallback(async (signal?: AbortSignal) => {
    if (!validUserId) {
      setError('Некорректный идентификатор игрока');
      return;
    }
    setError('');
    try {
      const result = await getStaffPlayer(userId, signal);
      setData(result);
      setForm(result.player);
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить игрока');
    }
  }, [userId, validUserId, onSessionExpired]);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await updateStaffPlayer(userId, form, csrf);
      setData(result); setForm(result.player); setNotice('Профиль сохранён');
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить профиль');
    }
    finally { setBusy(false); }
  };
  const addTitle = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!data || !title.trim()) return;
    setBusy(true); setError('');
    try {
      const created = await addStaffPlayerTitle(userId, title.trim(), csrf);
      setData({ ...data, titles: [...data.titles, created] }); setTitle('');
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось добавить титул');
    }
    finally { setBusy(false); }
  };
  const removeTitle = (titleId: number, name: string) => {
    if (!data) return;
    setConfirmState({
      title: `Удалить титул «${name}»?`,
      confirmLabel: 'Удалить титул',
      onConfirm: async () => {
        setBusy(true); setError('');
        try {
          await deleteStaffPlayerTitle(userId, titleId, csrf);
          setData(current => current ? { ...current, titles: current.titles.filter(item => item.id !== titleId) } : current);
        } catch (reason) {
          if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
          setError(reason instanceof Error ? reason.message : 'Не удалось удалить титул');
        }
        finally { setBusy(false); }
      },
    });
  };
  if (!data || !form) return <div className="staff-content-page"><DirectoryTabs />{error ? <p className="staff-inline-error" role="alert">{error}{validUserId && <button type="button" onClick={() => void load()}>Повторить</button>}</p> : <Skeleton height="32rem" />}</div>;
  return <div className="staff-content-page"><DirectoryTabs />
    <header className="staff-page-heading"><div><span className="staff-kicker">Игроки</span><h1>{playerName(form)}</h1><p>Изменения применяются к публичному профилю и календарю дней рождения.</p></div><div className="staff-heading-actions"><Link className="staff-secondary-button" to="/players"><HugeiconsIcon icon={ArrowLeft01Icon} size={16} />К игрокам</Link>{legacyHref(`/users/${userId}`) && <a className="staff-secondary-button" href={legacyHref(`/users/${userId}`)}>Публичный профиль</a>}</div></header>
    {error && <p className="staff-inline-error" role="alert">{error}</p>}{notice && <p className="staff-auth-notice" role="status">{notice}</p>}
    <form className="staff-panel staff-directory-editor" onSubmit={save}>
      <label className="staff-field-wide">О игроке<textarea rows={7} maxLength={600} value={form.bio} onChange={event => setForm({ ...form, bio: event.target.value })} /></label>
      <label>Должность в чате<input maxLength={100} value={form.chatPosition} onChange={event => setForm({ ...form, chatPosition: event.target.value })} /></label>
      <label>День рождения<input placeholder="ДД.ММ" pattern="[0-9]{2}\.[0-9]{2}" value={form.birthday} onChange={event => setForm({ ...form, birthday: event.target.value })} /><small>Например, 24.05. Пустое поле удалит дату.</small></label>
      <fieldset className="staff-field-wide"><legend>Игры</legend><div className="staff-game-checkboxes">{data.games.map(game => <label key={game.code}><input type="checkbox" checked={form.gameCodes.includes(game.code)} onChange={event => setForm({ ...form, gameCodes: event.target.checked ? [...form.gameCodes, game.code] : form.gameCodes.filter(code => code !== game.code) })} />{game.name}</label>)}</div></fieldset>
      <div className="staff-editor-actions staff-field-wide"><button className="button button-light" disabled={busy}>Сохранить профиль</button><button className="staff-secondary-button" type="button" onClick={() => navigate('/players')}>Отмена</button></div>
    </form>
    <section className="staff-panel staff-directory-section"><div className="staff-panel-heading"><div><h2>Титулы</h2><p>Титулы отображаются в каталоге и профиле игрока.</p></div></div><div className="staff-badge-list">{data.titles.map(item => <span className="staff-role-badge" key={item.id}>{item.name}<button type="button" aria-label={`Удалить титул ${item.name}`} disabled={busy} onClick={() => removeTitle(item.id, item.name)}><HugeiconsIcon icon={Delete02Icon} size={14} /></button></span>)}{!data.titles.length && <p className="staff-empty">Титулов пока нет.</p>}</div><form className="staff-inline-form" onSubmit={addTitle}><label>Новый титул<input required maxLength={100} value={title} onChange={event => setTitle(event.target.value)} /></label><button className="staff-secondary-button" disabled={busy}><HugeiconsIcon icon={Add01Icon} size={16} />Добавить</button></form></section>
    <section className="staff-panel staff-directory-section"><div className="staff-panel-heading"><div><h2>Карточки персонажей</h2><p>До трёх пользовательских ролей на игрока.</p></div></div><div className="staff-linked-cards">{data.characters.map((character: StaffCharacterSummary) => <Link key={character.id} to={`/characters/${character.id}/edit`}><strong>{character.name}</strong><span>{character.gameName || 'Без игры'}{character.isPrimary ? ' — основной' : ''}</span></Link>)}{!data.characters.length && <p className="staff-empty">Карточек пока нет.</p>}</div></section>
    <StaffConfirmDialog state={confirmState} busy={busy} onClose={() => setConfirmState(null)} />
  </div>;
}
