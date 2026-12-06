import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import {
  createPreauth, getAccountSession, logoutAccount, passwordLogin, recoverAccount,
  regenerateAccountRecoveryCodes, revokeAllAccountSessions, setAccountPassword,
  type AccountSession,
} from '../data/accountAuth';
import { deleteAccountPasskey, loginAccountPasskey, registerAccountPasskey } from '../data/passkeys';
import { legacyHref } from '../app/navigation';
import './account.css';

function RecoveryCodes({ codes }: { codes: string[] }) {
  if (!codes.length) return null;
  return <section className="account-recovery-codes" aria-labelledby="recovery-codes-title">
    <h2 id="recovery-codes-title">Сохраните коды восстановления</h2>
    <p>Они показываются только сейчас. Каждый код действует один раз.</p>
    <ol>{codes.map(code => <li key={code}><code>{code}</code></li>)}</ol>
  </section>;
}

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
  const [mode, setMode] = useState<'login' | 'recovery'>('login');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const passkeysSupported = typeof window.PublicKeyCredential !== 'undefined' && !!navigator.credentials;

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
    try { await action(); }
    catch (caught) {
      const exception = caught as Error;
      setError(exception.name === 'NotAllowedError' ? 'Операция отменена или время ожидания истекло' : exception.message);
    } finally { setBusy(false); }
  }

  if (!session && failed) return <main id="main" className="page-state-main"><PageState kind="error" onRetry={() => void load()} /></main>;
  if (!session) return <AccountSkeleton />;

  if (!session.authenticated) {
    const legacyLogin = legacyHref('/login?next=/account')
      ?? (import.meta.env.DEV ? 'http://localhost:8000/login?next=/account' : undefined);
    return <main id="main" className="inner-page account-page">
      <header className="account-heading">
        <span className="section-kicker">Аккаунт игрока</span>
        <h1>{mode === 'recovery' ? 'Восстановление доступа' : 'Вход в личный кабинет'}</h1>
        <p>Один профиль для тирлистов, молитв и настроек. Выберите способ, который не требует лишних действий.</p>
      </header>
      <section className="account-auth-panel card-surface">
        {error && <p className="account-error" role="alert">{error}</p>}
        {mode === 'login' ? <>
          <p className="account-migration">Раньше входили через Telegram? Войдите через него ещё раз, затем откройте «Способы входа» в ЛК и задайте пароль или passkey.</p>
          <div className="account-auth-actions">
            {legacyLogin && <a className="button button-light" href={legacyLogin}>Войти через Telegram</a>}
            <button className="button account-secondary-action" type="button" disabled={busy || !preauth || !passkeysSupported}
              onClick={() => void run(async () => { await loginAccountPasskey(preauth); await load(); })}>
              Войти с passkey
            </button>
          </div>
          {!passkeysSupported && <p className="account-muted">Этот браузер не поддерживает passkeys.</p>}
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
          <button className="account-text-button" type="button" onClick={() => { setMode('recovery'); setError(''); }}>
            Восстановить доступ кодом
          </button>
        </> : <>
          <form className="account-form" onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void run(async () => {
              await recoverAccount(preauth, String(data.get('login')), String(data.get('recoveryCode')),
                String(data.get('newPassword')), String(data.get('confirmPassword')));
              const token = await createPreauth();
              setPreauth(token.preauthToken);
              setMode('login');
            });
          }}>
            <label>Логин<input name="login" required maxLength={32} autoComplete="username" /></label>
            <label>Код восстановления<input name="recoveryCode" required maxLength={32} autoComplete="off" /></label>
            <label>Новый пароль<input name="newPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
            <label>Повторите пароль<input name="confirmPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
            <button className="button button-light" disabled={busy || !preauth} type="submit">Сменить пароль</button>
          </form>
          <button className="account-text-button" type="button" onClick={() => { setMode('login'); setError(''); }}>Вернуться ко входу</button>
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
    <div className="account-quick-links">
      <Link className="button button-light" to={`/users/${user.slug}`}>Мой профиль</Link>
      {editorHref && <a className="button account-secondary-action" href={editorHref}>Мои тирлисты</a>}
      {wishesHref && <a className="button account-secondary-action" href={wishesHref}>Молитвы</a>}
    </div>
    <RecoveryCodes codes={recoveryCodes} />
    <section className="account-settings-grid">
      <details className="account-settings-panel card-surface">
        <summary>Пароль и восстановление</summary>
        <p>{methods.password ? `Логин: ${methods.login}` : 'Добавьте резервный вход без Telegram.'}</p>
        <form className="account-form" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await setAccountPassword(csrfToken, String(data.get('login')),
              String(data.get('newPassword')), String(data.get('confirmPassword')), String(data.get('currentPassword')));
            setSession(result.session);
            setRecoveryCodes(result.recoveryCodes);
          });
        }}>
          <label>Логин<input name="login" required minLength={3} maxLength={32} defaultValue={methods.login ?? ''} autoComplete="username" /></label>
          {methods.password && <label>Текущий пароль<input name="currentPassword" type="password" required maxLength={128} autoComplete="current-password" /></label>}
          <label>{methods.password ? 'Новый пароль' : 'Пароль'}<input name="newPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
          <label>Повторите пароль<input name="confirmPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
          <small>Не менее 15 символов. Можно использовать пробелы и менеджер паролей.</small>
          <button className="button button-light" disabled={busy} type="submit">Сохранить пароль</button>
        </form>
        {methods.password && <form className="account-form account-codes-form" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await regenerateAccountRecoveryCodes(csrfToken, String(data.get('currentPassword')));
            setRecoveryCodes(result.recoveryCodes);
          });
        }}>
          <label>Текущий пароль<input name="currentPassword" type="password" required maxLength={128} autoComplete="current-password" /></label>
          <button className="button account-secondary-action" disabled={busy} type="submit">Перевыпустить коды</button>
        </form>}
      </details>
      <section className="account-settings-panel card-surface">
        <h2>Passkeys</h2>
        <p>Биометрия, PIN устройства или физический ключ. Приватный ключ остаётся на устройстве.</p>
        <ul className="account-passkey-list">
          {methods.passkeys.map(passkey => <li key={passkey.id}>
            <span>{passkey.nickname}</span>
            <button className="account-text-button" type="button" disabled={busy} onClick={() => void run(async () => {
              const password = (document.querySelector('[data-delete-passkey-password]') as HTMLInputElement | null)?.value ?? '';
              await deleteAccountPasskey(csrfToken, passkey.id, password);
              await load();
            })}>Удалить</button>
          </li>)}
        </ul>
        {methods.password && <label className="account-inline-label">Пароль для удаления ключа<input data-delete-passkey-password type="password" autoComplete="current-password" /></label>}
        <label className="account-inline-label">Название нового ключа<input data-passkey-nickname defaultValue="Мой passkey" maxLength={64} /></label>
        <button className="button account-secondary-action" type="button" disabled={busy || !passkeysSupported} onClick={() => void run(async () => {
          const nickname = (document.querySelector('[data-passkey-nickname]') as HTMLInputElement).value;
          await registerAccountPasskey(csrfToken, nickname);
          await load();
        })}>Добавить passkey</button>
      </section>
    </section>
    <section className="account-session-actions">
      <button className="button account-secondary-action" disabled={busy} type="button" onClick={() => void run(async () => { await logoutAccount(csrfToken); await load(); })}>Выйти</button>
      <button className="account-text-button" disabled={busy} type="button" onClick={() => void run(async () => { await revokeAllAccountSessions(csrfToken); await load(); })}>Выйти со всех устройств</button>
    </section>
  </main>;
}
