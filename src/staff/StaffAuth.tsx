import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  changeStaffPassword, createStaffPreauth, staffLogin, type StaffSession,
} from './staffAuthClient';

type AuthenticatedSession = Extract<StaffSession, { authenticated: true }>;

function safeReturnPath(value: string) {
  return value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : '/';
}

function AuthError({ message }: { message: string }) {
  return message ? <p className="staff-auth-error" role="alert">{message}</p> : null;
}

export function StaffLogin({ onAuthenticated }: { onAuthenticated: () => Promise<void> }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeReturnPath(searchParams.get('next') || (location.pathname !== '/login'
    ? location.pathname + location.search : '/'));
  const [preauth, setPreauth] = useState('');
  const [preauthAttempt, setPreauthAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const preauthRequest = useRef<ReturnType<typeof createStaffPreauth> | null>(null);

  useEffect(() => {
    let active = true;
    setError('');
    preauthRequest.current ??= createStaffPreauth();
    preauthRequest.current.then(token => {
      if (active) setPreauth(token.preauthToken);
    }).catch((reason: unknown) => {
      preauthRequest.current = null;
      if (active) setError(reason instanceof Error ? reason.message : 'Не удалось подготовить вход');
    });
    return () => { active = false; };
  }, [preauthAttempt]);

  return <main id="main" className="staff-auth-page">
    <section className="staff-auth-card staff-panel">
      <div className="staff-auth-brand"><img src="/assets/paimon-logo.svg" alt="" width="42" height="42" /><span>Murrlestia</span><small>Staff</small></div>
      <span className="staff-kicker">Рабочий аккаунт</span><h1>Вход для команды</h1>
      <p className="staff-auth-intro">Войдите с данными рабочего аккаунта, выданными администратором.</p>
      {error && <p className="staff-auth-error" role="alert">
        {error}
        {!preauth && <> <button className="staff-text-button" type="button" onClick={() => setPreauthAttempt(value => value + 1)}>Повторить</button></>}
      </p>}
      <form className="staff-auth-form" onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true);
        setError('');
        void staffLogin(preauth, String(form.get('login')), String(form.get('password')), next)
          .then(onAuthenticated)
          .then(() => navigate(next, { replace: true }))
          .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Не удалось выполнить вход'))
          .finally(() => setBusy(false));
      }}>
        <label>Логин<input name="login" required maxLength={32} autoComplete="username" /></label>
        <label>Пароль<input name="password" type="password" required maxLength={128} autoComplete="current-password" /></label>
        <button className="button button-light" disabled={busy || !preauth} type="submit">Войти</button>
      </form>
      <p className="staff-auth-footnote">Если данные утеряны, обратитесь к администратору для повторной выдачи аккаунта.</p>
    </section>
  </main>;
}

export function StaffSecurity({ session, onSaved }: {
  session: AuthenticatedSession;
  onSaved: (session: StaffSession) => void;
}) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const next = safeReturnPath(searchParams.get('next') || '/');
  return <div className="staff-security-page"><header className="staff-page-heading"><div><span className="staff-kicker">Рабочий аккаунт</span><h1>Данные для входа</h1><p>Здесь можно изменить пароль своей рабочей учётной записи.</p></div></header>
    <section className="staff-panel staff-security-card"><form className="staff-auth-form" onSubmit={event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      setBusy(true);
      setError('');
      void changeStaffPassword(
        session.csrfToken, String(form.get('currentPassword') || ''),
        String(form.get('password')), String(form.get('confirmation')),
      ).then(result => {
        onSaved(result.session);
        navigate(next, { replace: true });
      }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Не удалось сохранить пароль')).finally(() => setBusy(false));
    }}>
      <AuthError message={error} />
      <p className="staff-security-login">Логин: <strong>{session.account.login}</strong></p>
      <label>Текущий пароль<input name="currentPassword" type="password" required maxLength={128} autoComplete="current-password" /></label>
      <label>Новый пароль<input name="password" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
      <label>Повторите пароль<input name="confirmation" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
      <button className="button button-light" disabled={busy} type="submit">Сохранить пароль</button>
    </form></section>
  </div>;
}
