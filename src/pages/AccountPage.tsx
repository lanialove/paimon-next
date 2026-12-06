import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import {
  addAccountRecoveryEmail, createPreauth, getAccountSession, logoutAccount, passwordLogin,
  removeAccountRecoveryEmail, requestAccountRecovery, resetAccountRecovery,
  revokeAllAccountSessions, setAccountPassword, type AccountSession,
} from '../data/accountAuth';
import { legacyHref } from '../app/navigation';
import './account.css';

function AccountSkeleton() {
  return <main id="main" className="inner-page account-page" aria-busy="true" aria-label="Загружаем личный кабинет">
    <Skeleton width="9rem" height="1rem" />
    <Skeleton width="min(28rem, 85%)" height="4rem" />
    <section className="account-auth-panel card-surface">
      <Skeleton width="13rem" height="1.5rem" />
      <Skeleton fill height="3.5rem" />
      <Skeleton fill height="3.5rem" />
      <Skeleton fill height="3.5rem" />
    </section>
  </main>;
}

export function AccountPage() {
  const [session, setSession] = useState<AccountSession | null>(null);
  const [preauth, setPreauth] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [requestedMode, setRequestedMode] = useState<'login' | 'recovery'>('login');
  const location = useLocation();
  const navigate = useNavigate();
  const resetToken = new URLSearchParams(location.search).get('token') ?? '';
  const mode = resetToken ? 'reset' : requestedMode;

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const current = await getAccountSession();
      setSession(current);
      if (!current.authenticated) {
        const token = await createPreauth();
        setPreauth(token.preauthToken);
      }
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    document.title = 'Личный кабинет — Paimon';
    void load();
  }, [load]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await action(); }
    catch (caught) { setError((caught as Error).message); }
    finally { setBusy(false); }
  }

  if (!session && failed) return <main id="main" className="page-state-main"><PageState kind="error" onRetry={() => void load()} /></main>;
  if (!session) return <AccountSkeleton />;

  if (!session.authenticated) {
    const legacyLogin = legacyHref('/login?next=/account')
      ?? (import.meta.env.DEV ? 'http://localhost:8000/login?next=/account' : undefined);
    const heading = mode === 'reset' ? 'Новый пароль' : mode === 'recovery' ? 'Восстановление по email' : 'Вход в личный кабинет';
    return <main id="main" className="inner-page account-page">
      <header className="account-heading">
        <span className="section-kicker">Аккаунт игрока</span>
        <h1>{heading}</h1>
        <p>Один профиль для тирлистов, молитв и настроек. Выберите способ, который не требует лишних действий.</p>
      </header>
      <section className="account-auth-panel card-surface">
        {error && <p className="account-error" role="alert">{error}</p>}
        {notice && <p className="account-success" role="status">{notice}</p>}
        {mode === 'login' && <>
          <p className="account-migration">Раньше входили через Telegram? Войдите через него ещё раз, затем задайте резервный пароль и подтвердите email в ЛК.</p>
          <div className="account-auth-actions">
            {legacyLogin && <a className="button button-light" href={legacyLogin}>Войти через Telegram</a>}
          </div>
          <div className="account-separator"><span>Логин и пароль</span></div>
          <form className="account-form" onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void run(async () => {
              await passwordLogin(preauth, String(data.get('login')), String(data.get('password')));
              await load();
            });
          }}>
            <label>Логин<input name="login" required maxLength={32} autoComplete="username" /></label>
            <label>Пароль<input name="password" type="password" required maxLength={128} autoComplete="current-password" /></label>
            <button className="button button-light" disabled={busy || !preauth} type="submit">Войти</button>
          </form>
          <button className="account-text-button" type="button" onClick={() => { setRequestedMode('recovery'); setError(''); setNotice(''); }}>
            Восстановить доступ по email
          </button>
        </>}
        {mode === 'recovery' && <>
          <p>Если к логину привязан подтверждённый email, мы отправим одноразовую ссылку для смены пароля.</p>
          <form className="account-form" onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void run(async () => {
              await requestAccountRecovery(preauth, String(data.get('login')));
              setNotice('Если к логину привязан подтверждённый email, письмо со ссылкой отправлено.');
            });
          }}>
            <label>Логин<input name="login" required maxLength={32} autoComplete="username" /></label>
            <button className="button button-light" disabled={busy || !preauth} type="submit">Отправить письмо</button>
          </form>
          <button className="account-text-button" type="button" onClick={() => { setRequestedMode('login'); setError(''); setNotice(''); }}>Вернуться ко входу</button>
        </>}
        {mode === 'reset' && <>
          <p>Ссылка действует один раз. После смены пароля все активные сессии завершатся.</p>
          <form className="account-form" onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void run(async () => {
              await resetAccountRecovery(preauth, resetToken, String(data.get('newPassword')), String(data.get('confirmPassword')));
              const token = await createPreauth();
              setPreauth(token.preauthToken);
              navigate('/account', { replace: true });
              setRequestedMode('login');
              setNotice('Пароль обновлён. Войдите с новым паролем.');
            });
          }}>
            <label>Новый пароль<input name="newPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
            <label>Повторите пароль<input name="confirmPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
            <button className="button button-light" disabled={busy || !preauth} type="submit">Сменить пароль</button>
          </form>
        </>}
      </section>
    </main>;
  }

  const { user, methods, csrfToken } = session;
  const wishesHref = legacyHref('/wishes');
  const editorHref = legacyHref('/tierlists/mine');
  return <main id="main" className="inner-page account-page">
    <header className="account-heading">
      <span className="section-kicker">Личный кабинет</span>
      <h1>{user.tag || 'Путешественник'}</h1>
      <p>Сессия сохраняется на этом устройстве до выхода или очистки данных браузера.</p>
    </header>
    {error && <p className="account-error" role="alert">{error}</p>}
    {notice && <p className="account-success" role="status">{notice}</p>}
    <div className="account-quick-links">
      <Link className="button button-light" to={`/users/${user.slug}`}>Мой профиль</Link>
      {editorHref && <a className="button account-secondary-action" href={editorHref}>Мои тирлисты</a>}
      {wishesHref && <a className="button account-secondary-action" href={wishesHref}>Молитвы</a>}
    </div>
    <section className="account-settings-grid">
      <details className="account-settings-panel card-surface">
        <summary>Логин и пароль</summary>
        <p>{methods.password ? `Логин: ${methods.login}` : 'Добавьте резервный вход без Telegram.'}</p>
        <form className="account-form" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await setAccountPassword(csrfToken, String(data.get('login')),
              String(data.get('newPassword')), String(data.get('confirmPassword')), String(data.get('currentPassword')));
            setSession(result.session);
            setNotice('Пароль сохранён.');
          });
        }}>
          <label>Логин<input name="login" required minLength={3} maxLength={32} defaultValue={methods.login ?? ''} autoComplete="username" /></label>
          {methods.password && <label>Текущий пароль<input name="currentPassword" type="password" required maxLength={128} autoComplete="current-password" /></label>}
          <label>{methods.password ? 'Новый пароль' : 'Пароль'}<input name="newPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
          <label>Повторите пароль<input name="confirmPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
          <small>Не менее 15 символов. Можно использовать пробелы и менеджер паролей.</small>
          <button className="button button-light" disabled={busy} type="submit">Сохранить пароль</button>
        </form>
      </details>
      <details className="account-settings-panel card-surface">
        <summary>Почта для восстановления</summary>
        <p>{methods.emailVerified ? `Подтверждённый email: ${methods.recoveryEmail}` : 'Подтвердите email, чтобы получать одноразовые ссылки для сброса пароля.'}</p>
        <form className="account-form" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            await addAccountRecoveryEmail(csrfToken, String(data.get('email')), String(data.get('currentPassword')));
            setNotice('Проверьте почту и перейдите по ссылке подтверждения.');
          });
        }}>
          <label>Email<input name="email" type="email" required maxLength={254} defaultValue={methods.recoveryEmail ?? ''} autoComplete="email" /></label>
          {methods.password && <label>Текущий пароль<input name="currentPassword" type="password" required maxLength={128} autoComplete="current-password" /></label>}
          <button className="button button-light" disabled={busy} type="submit">Отправить подтверждение</button>
        </form>
        {methods.emailVerified && <form className="account-form account-secondary-form" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await removeAccountRecoveryEmail(csrfToken, String(data.get('currentPassword')));
            setSession(result.session);
            setNotice('Email восстановления удалён.');
          });
        }}>
          {methods.password && <label>Текущий пароль<input name="currentPassword" type="password" required maxLength={128} autoComplete="current-password" /></label>}
          <button className="button account-secondary-action" disabled={busy} type="submit">Удалить email</button>
        </form>}
      </details>
    </section>
    <section className="account-session-actions">
      <button className="button account-secondary-action" disabled={busy} type="button" onClick={() => void run(async () => { await logoutAccount(csrfToken); await load(); })}>Выйти</button>
      <button className="account-text-button" disabled={busy} type="button" onClick={() => void run(async () => { await revokeAllAccountSessions(csrfToken); await load(); })}>Выйти со всех устройств</button>
    </section>
  </main>;
}
