import { useCallback, useEffect, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Add01Icon, PencilEdit01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { ModalDialog } from '../components/ModalDialog';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import { StaffApiError } from './staffApi';
import { formatDateSafe } from '../utils/safe';
import {
  createStaffAccount, deleteStaffAccount, listStaffAccounts, STAFF_ROLE_LABELS,
  updateStaffAccount, type StaffAccount, type StaffRole, type StaffSession,
} from './staffAuthClient';

type AuthenticatedSession = Extract<StaffSession, { authenticated: true }>;
type EditorState = { account?: StaffAccount } | null;

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

function AccountsSkeleton() {
  return <div className="staff-accounts-page" aria-busy="true"><div className="staff-page-heading"><div><Skeleton width="9rem" height=".8rem" /><Skeleton width="22rem" height="3rem" /></div></div><div className="staff-panel staff-accounts-panel">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} height="4.5rem" />)}</div></div>;
}

export function AccountsPage({ session, onSessionExpired }: {
  session: AuthenticatedSession;
  onSessionExpired: () => void;
}) {
  const [accounts, setAccounts] = useState<StaffAccount[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [editor, setEditor] = useState<EditorState>(null);
  const [deleting, setDeleting] = useState<StaffAccount | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try { setAccounts(await listStaffAccounts()); } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить аккаунты');
    }
  }, [onSessionExpired]);
  useEffect(() => { void load(); }, [load]);

  async function saveAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const login = String(form.get('login'));
    const displayName = String(form.get('displayName'));
    const role = String(form.get('role')) as StaffRole;
    const password = String(form.get('password'));
    setBusy(true);
    setActionError('');
    try {
      if (editor?.account) {
        await updateStaffAccount(session.csrfToken, {
          ...editor.account, login, displayName, role,
          isActive: editor.account.id === session.account.id ? true : form.get('isActive') === 'on',
        }, password);
        setNotice('Аккаунт обновлён');
      } else {
        await createStaffAccount(session.csrfToken, { login, displayName, role, password });
        setNotice('Рабочий аккаунт создан');
      }
      setEditor(null);
      await load();
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setActionError(reason instanceof Error ? reason.message : 'Не удалось сохранить аккаунт');
    } finally { setBusy(false); }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    setActionError('');
    try {
      await deleteStaffAccount(session.csrfToken, deleting.id);
      setDeleting(null);
      setNotice('Аккаунт удалён');
      await load();
    } catch (reason) {
      if (reason instanceof StaffApiError && reason.status === 401) { onSessionExpired(); return; }
      setActionError(reason instanceof Error ? reason.message : 'Не удалось удалить аккаунт');
    } finally { setBusy(false); }
  }

  if (!accounts && error) return <PageState kind="error" onRetry={() => void load()} />;
  if (!accounts) return <AccountsSkeleton />;
  return <div className="staff-accounts-page">
    <header className="staff-page-heading"><div><span className="staff-kicker">Доступ команды</span><h1>Рабочие аккаунты</h1><p>Создание учётных записей, роли, пароли и отключение доступа.</p></div><button className="button button-light" type="button" onClick={() => { setError(''); setActionError(''); setEditor({}); }}><HugeiconsIcon icon={Add01Icon} size={18} />Создать аккаунт</button></header>
    {error && <p className="staff-inline-error" role="alert">{error}</p>}
    {notice && <p className="staff-auth-notice" role="status">{notice}</p>}
    <section className="staff-panel staff-accounts-panel"><div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Сотрудник</th><th>Логин</th><th>Роль</th><th>Статус</th><th>Последний вход</th><th><span className="sr-only">Действия</span></th></tr></thead><tbody>{accounts.map(account => <tr key={account.id}>
      <td data-label="Сотрудник"><span className="staff-account-name"><strong>{account.displayName}</strong>{account.id === session.account.id && <small>Это вы</small>}</span></td>
      <td data-label="Логин"><code>{account.login}</code></td>
      <td data-label="Роль"><span className="staff-role-badge" data-role={account.role}>{STAFF_ROLE_LABELS[account.role]}</span></td>
      <td data-label="Статус"><span className="staff-status" data-active={account.isActive}>{account.isActive ? 'Активен' : 'Отключён'}</span></td>
      <td data-label="Последний вход">{account.lastLoginAt ? <time dateTime={account.lastLoginAt}>{formatDateSafe(account.lastLoginAt, dateFormatter, 'Ещё не входил')}</time> : 'Ещё не входил'}</td>
      <td data-label="Действия"><div className="staff-account-actions"><button type="button" aria-label={`Изменить ${account.displayName}`} onClick={() => { setError(''); setNotice(''); setActionError(''); setEditor({ account }); }}><HugeiconsIcon icon={PencilEdit01Icon} size={17} /></button>{account.id !== session.account.id && <button className="staff-danger-action" type="button" aria-label={`Удалить ${account.displayName}`} onClick={() => { setError(''); setNotice(''); setActionError(''); setDeleting(account); }}><HugeiconsIcon icon={Delete02Icon} size={17} /></button>}</div></td>
    </tr>)}</tbody></table></div></section>
    <section className="staff-panel staff-role-help"><h2>Роли</h2><dl><div><dt>Главный админ</dt><dd>Весь функционал панели и управление рабочими аккаунтами.</dd></div><div><dt>Админ</dt><dd>Весь функционал панели без управления аккаунтами.</dd></div><div><dt>Контент</dt><dd>Новости, модерация медиа и тирлистов.</dd></div></dl></section>
    {editor && <ModalDialog label={editor.account ? 'Изменить рабочий аккаунт' : 'Создать рабочий аккаунт'} onClose={() => { if (!busy) setEditor(null); }}>
      <form className="staff-auth-form staff-account-form" onSubmit={saveAccount}>
        <h2>{editor.account ? 'Изменить аккаунт' : 'Новый аккаунт'}</h2>
        {actionError && <p className="staff-auth-error" role="alert">{actionError}</p>}
        <label>Имя сотрудника<input name="displayName" required maxLength={100} defaultValue={editor.account?.displayName} autoComplete="name" /></label>
        <label>Логин<input name="login" required minLength={3} maxLength={32} defaultValue={editor.account?.login} autoComplete="off" /></label>
        <label>Роль<select name="role" defaultValue={editor.account?.role || 'CONTENT'} disabled={editor.account?.id === session.account.id}>{Object.entries(STAFF_ROLE_LABELS).map(([role, label]) => <option key={role} value={role}>{label}</option>)}</select></label>
        {editor.account?.id === session.account.id && <input type="hidden" name="role" value="OWNER" />}
        {editor.account && editor.account.id !== session.account.id && <label className="staff-active-checkbox"><input name="isActive" type="checkbox" defaultChecked={editor.account.isActive} />Аккаунт активен</label>}
        <label>{editor.account ? 'Новый пароль, если требуется заменить' : 'Пароль'}<input name="password" type="password" required={!editor.account} minLength={15} maxLength={128} autoComplete="new-password" /></label>
        <small>Пароль должен содержать от 15 до 128 символов и не содержать логин.</small>
        <button className="button button-light" disabled={busy} type="submit">{editor.account ? 'Сохранить изменения' : 'Создать аккаунт'}</button>
      </form>
    </ModalDialog>}
    {deleting && <ModalDialog label="Удалить рабочий аккаунт" onClose={() => { if (!busy) setDeleting(null); }}>
      <div className="staff-delete-dialog"><h2>Удалить {deleting.displayName}?</h2>{actionError && <p className="staff-auth-error" role="alert">{actionError}</p>}<p>Доступ будет закрыт сразу, активные сессии завершатся. Это действие нельзя отменить.</p><div className="staff-delete-actions"><button className="staff-secondary-button" disabled={busy} type="button" onClick={() => setDeleting(null)}>Отмена</button><button className="staff-danger-button" disabled={busy} type="button" onClick={() => void confirmDelete()}>Удалить аккаунт</button></div></div>
    </ModalDialog>}
  </div>;
}
