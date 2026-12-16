import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { Skeleton } from '../components/Skeleton';
import { StaffApiError } from './staffApi';
import { StaffConfirmDialog, type StaffConfirmState } from './StaffConfirmDialog';
import { createStaffGame, deleteStaffGame, getStaffGameDirectory, type StaffGameDependencies, type StaffGameDirectory } from './staffOperations';

const DEPENDENCY_LABELS: Record<keyof StaffGameDependencies, string> = {
  players: 'игроки', calendarEvents: 'события', calendarActivities: 'циклы',
  tierlists: 'тирлисты', assistanceModes: 'режимы помощи', catalogCharacters: 'персонажи каталога',
};
const dependencyText = (dependencies: StaffGameDependencies) => Object.entries(dependencies)
  .map(([key, count]) => `${DEPENDENCY_LABELS[key as keyof StaffGameDependencies]}: ${count}`)
  .join(', ') || 'Нет';

export function SettingsAdminPage({ csrf, onSessionExpired }: { csrf: string; onSessionExpired: () => void }) {
  const [data, setData] = useState<StaffGameDirectory>();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<StaffConfirmState | null>(null);
  const load = useCallback(async () => {
    setError('');
    try { setData(await getStaffGameDirectory()); } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить настройки');
    }
  }, [onSessionExpired]);
  useEffect(() => { void load(); }, [load]);
  const create = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try { await createStaffGame(name, csrf); setName(''); await load(); }
    catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось добавить игру');
    }
    finally { setBusy(false); }
  };
  const remove = (code: string, title: string, users: number) => {
    setConfirmState({
      title: `Удалить игру «${title}»?`,
      description: `Она исчезнет из профилей ${users} игроков.`,
      confirmLabel: 'Удалить игру',
      onConfirm: async () => {
        setBusy(true); setError('');
        try { await deleteStaffGame(code, csrf); await load(); }
        catch (reason) {
          if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
          setError(reason instanceof Error ? reason.message : 'Не удалось удалить игру');
        }
        finally { setBusy(false); }
      },
    });
  };
  return <div className="staff-content-page">
    <header className="staff-page-heading"><div><span className="staff-kicker">Конфигурация</span><h1>Настройки и справочники</h1><p>Компактное управление общими списками без дублирования старой административной навигации.</p></div></header>
    {error && <p className="staff-inline-error" role="alert">{error}<button type="button" onClick={() => void load()}>Повторить</button></p>}
    <div className="staff-settings-grid"><Link to="/positions" className="staff-panel staff-setting-link"><div><h2>Должности</h2><p>Справочник должностей пользовательских ролей.</p></div><HugeiconsIcon icon={ArrowRight01Icon} size={20} /></Link><Link to="/affiliations" className="staff-panel staff-setting-link"><div><h2>Принадлежности</h2><p>Организации и иерархия для карточек игроков.</p></div><HugeiconsIcon icon={ArrowRight01Icon} size={20} /></Link><Link to="/tierlist-catalog" className="staff-panel staff-setting-link"><div><h2>Канонический каталог</h2><p>Игровые свойства, изображения и дни рождения персонажей.</p></div><HugeiconsIcon icon={ArrowRight01Icon} size={20} /></Link></div>
    <section className="staff-panel staff-directory-section"><div className="staff-panel-heading"><div><h2>Игры</h2><p>Используются в профилях игроков и команде /mygames.</p></div></div><p className="staff-settings-note">Добавление игры не создаёт внешний календарь. Автоматические источники подключаются отдельно в коде для поддерживаемых игр.</p>
      <form className="staff-inline-form" onSubmit={create}><label>Название игры<input required maxLength={100} placeholder="Например, Wuthering Waves" value={name} onChange={event => setName(event.target.value)} /></label><button className="button button-light" disabled={busy}>Добавить игру</button></form>
      {!data && !error ? <Skeleton height="18rem" /> : data ? <div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Название</th><th>Код</th><th>Игроков</th><th>Связи</th><th>Календарь</th><th><span className="sr-only">Действия</span></th></tr></thead><tbody>{data.games.map(game => <tr key={game.code}><td data-label="Название"><strong className="staff-action-name">{game.name}</strong></td><td data-label="Код"><code>{game.code}</code></td><td data-label="Игроков">{game.userCount}</td><td data-label="Связи">{dependencyText(game.dependencies)}{game.deleteReason && <small className="staff-game-delete-note">{game.deleteReason}</small>}</td><td data-label="Календарь">{data.automaticCalendarGames.includes(game.code) ? 'Автоматический' : 'Не подключён'}</td><td data-label="Действия"><div className="staff-account-actions"><button type="button" className="staff-danger-action" aria-label={`Удалить ${game.name}`} title={game.deleteReason || undefined} disabled={busy || !game.canDelete} onClick={() => remove(game.code, game.name, game.userCount)}><HugeiconsIcon icon={Delete02Icon} size={17} /></button></div></td></tr>)}</tbody></table></div> : null}
    </section>
    <StaffConfirmDialog state={confirmState} busy={busy} onClose={() => setConfirmState(null)} />
  </div>;
}
