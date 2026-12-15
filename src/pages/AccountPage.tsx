import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import {
  SITE_EASE,
  detailHeroReveal,
  detailSectionReveal,
  filterGridReveal,
  pageHeroReveal,
  popoverMotion,
  tapMotion,
  toolbarReveal,
} from '../components/siteMotion';
import {
  createPreauth, getAccountRecoveryStatus, logoutAccount, passwordLogin,
  requestAccountRecovery, resetAccountRecovery, revokeAllAccountSessions, setAccountPassword,
} from '../data/accountAuth';
import { useAccountSession } from '../data/accountSession';
import { legacyHref } from '../app/navigation';
import './account.css';

const MotionLink = motion.create(Link);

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
  const reduced = useReducedMotion();
  const { session, failed, refresh, setSession } = useAccountSession();
  const [preauth, setPreauth] = useState('');
  const [preauthAttempt, setPreauthAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [requestedMode, setRequestedMode] = useState<'login' | 'recovery'>('login');
  const [recoveryConfirmation, setRecoveryConfirmation] = useState<{ token: string; botUrl: string } | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  const resetToken = searchParams.get('token') ?? '';
  const returnTarget = searchParams.get('next') || '/account';
  const mode = resetToken ? 'reset' : requestedMode;

  const preauthRequest = useRef<Promise<void> | null>(null);
  const load = useCallback(async () => {
    await refresh().catch(() => undefined);
  }, [refresh]);

  useEffect(() => {
    document.title = 'Личный кабинет — Paimon';
  }, []);
  useEffect(() => {
    if (!session || session.authenticated || preauth || failed || preauthRequest.current) return;
    setError('');
    preauthRequest.current = createPreauth()
      .then(token => setPreauth(token.preauthToken))
      .catch(() => setError('Не удалось подготовить вход. Повторите попытку.'))
      .finally(() => { preauthRequest.current = null; });
    void preauthRequest.current;
  }, [session, preauth, failed, preauthAttempt]);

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
    const loginTarget = `/login?next=${encodeURIComponent(returnTarget)}`;
    const legacyLogin = legacyHref(loginTarget)
      ?? (import.meta.env.DEV ? `http://localhost:8000${loginTarget}` : undefined);
    const heading = mode === 'reset' ? 'Новый пароль' : mode === 'recovery' ? 'Восстановление через Telegram' : 'Вход в личный кабинет';
    return <main id="main" className="inner-page account-page">
      <motion.header className="account-heading" {...pageHeroReveal(reduced, 0)}>
        <span className="section-kicker">Аккаунт игрока</span>
        <h1>{heading}</h1>
        <p>Один профиль для тирлистов, молитв и настроек. Выберите способ, который не требует лишних действий.</p>
      </motion.header>
      <motion.section className="account-auth-panel card-surface" {...detailHeroReveal(reduced, 0.08)}>
        <AnimatePresence initial={false}>
          {error && <motion.p key="error" className="account-error" role="alert" {...popoverMotion(reduced, -6)}>
            {error}
            {!preauth && <> <button className="account-text-button" type="button" onClick={() => setPreauthAttempt(value => value + 1)}>Повторить</button></>}
          </motion.p>}
          {notice && <motion.p key="notice" className="account-success" role="status" {...popoverMotion(reduced, -6)}>{notice}</motion.p>}
        </AnimatePresence>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${mode}:${Boolean(recoveryConfirmation)}`}
            className="account-auth-step"
            {...filterGridReveal(reduced)}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, transition: { duration: 0.24, ease: SITE_EASE } }}
          >
            {mode === 'login' && <>
              <p className="account-migration">Раньше входили через Telegram? Войдите через него ещё раз, затем задайте резервный пароль в ЛК.</p>
              <div className="account-auth-actions">
                {legacyLogin && <motion.a className="button button-light" href={legacyLogin} data-motion-control="" {...tapMotion(reduced)}>Войти через Telegram</motion.a>}
              </div>
              <div className="account-separator"><span>Логин и пароль</span></div>
              <form className="account-form" onSubmit={event => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void run(async () => {
                  const result = await passwordLogin(
                    preauth, String(data.get('login')), String(data.get('password')), returnTarget,
                  );
                  await load();
                  navigate(result.redirect);
                });
              }}>
                <label>Логин<input name="login" required maxLength={32} autoComplete="username" /></label>
                <label>Пароль<input name="password" type="password" required maxLength={128} autoComplete="current-password" /></label>
                <motion.button className="button button-light" disabled={busy || !preauth} type="submit" data-motion-control="" {...tapMotion(reduced, busy || !preauth)}>Войти</motion.button>
              </form>
              <button className="account-text-button" type="button" onClick={() => { setRequestedMode('recovery'); setError(''); setNotice(''); }}>
                Восстановить через Telegram
              </button>
            </>}
            {mode === 'recovery' && !recoveryConfirmation && <>
              <p>Введите логин, затем откройте Паймон в Telegram и подтвердите запрос одноразовой ссылкой.</p>
              <form className="account-form" onSubmit={event => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void run(async () => {
                  const result = await requestAccountRecovery(preauth, String(data.get('login')));
                  setRecoveryConfirmation({ token: result.confirmationToken, botUrl: result.botUrl });
                });
              }}>
                <label>Логин<input name="login" required maxLength={32} autoComplete="username" /></label>
                <motion.button className="button button-light" disabled={busy || !preauth} type="submit" data-motion-control="" {...tapMotion(reduced, busy || !preauth)}>Перейти к подтверждению</motion.button>
              </form>
              <button className="account-text-button" type="button" onClick={() => { setRequestedMode('login'); setError(''); setNotice(''); }}>Вернуться ко входу</button>
            </>}
            {mode === 'recovery' && recoveryConfirmation && <>
              <p>Откройте Паймон и подтвердите запрос от своего Telegram-аккаунта. Ссылка действует 15 минут.</p>
              <div className="account-auth-actions">
                <motion.a className="button button-light" href={recoveryConfirmation.botUrl} target="_blank" rel="noopener noreferrer" data-motion-control="" {...tapMotion(reduced)}>Открыть Паймон</motion.a>
              </div>
              <p>После сообщения «Восстановление подтверждено» вернитесь сюда.</p>
              <motion.button className="button account-secondary-action" disabled={busy} type="button" data-motion-control="" {...tapMotion(reduced, busy)} onClick={() => void run(async () => {
                const result = await getAccountRecoveryStatus(preauth, recoveryConfirmation.token);
                if (result.status === 'verified') {
                  navigate(`/account/recovery/reset?token=${encodeURIComponent(recoveryConfirmation.token)}&next=${encodeURIComponent(returnTarget)}`);
                  setRecoveryConfirmation(null);
                } else if (result.status === 'pending') {
                  setNotice('Telegram ещё не подтверждён. Откройте бота и повторите проверку после ответа.');
                } else {
                  setRecoveryConfirmation(null);
                  setError('Запрос недействителен или истёк. Создайте новое подтверждение.');
                }
              })}>Я подтвердил в Telegram</motion.button>
              <button className="account-text-button" type="button" onClick={() => setRecoveryConfirmation(null)}>Начать заново</button>
            </>}
            {mode === 'reset' && <>
              <p>Подтверждение действует один раз. После смены пароля все активные сессии завершатся.</p>
              <form className="account-form" onSubmit={event => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void run(async () => {
                  await resetAccountRecovery(preauth, resetToken, String(data.get('newPassword')), String(data.get('confirmPassword')));
                  const token = await createPreauth();
                  setPreauth(token.preauthToken);
                  navigate(`/account?next=${encodeURIComponent(returnTarget)}`, { replace: true });
                  setRequestedMode('login');
                  setNotice('Пароль обновлён. Войдите с новым паролем.');
                });
              }}>
                <label>Новый пароль<input name="newPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
                <label>Повторите пароль<input name="confirmPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
                <motion.button className="button button-light" disabled={busy || !preauth} type="submit" data-motion-control="" {...tapMotion(reduced, busy || !preauth)}>Сменить пароль</motion.button>
              </form>
            </>}
          </motion.div>
        </AnimatePresence>
      </motion.section>
    </main>;
  }

  const { user, methods, csrfToken } = session;
  const editorHref = legacyHref('/tierlists/mine');
  return <main id="main" className="inner-page account-page">
    <motion.header className="account-heading" {...pageHeroReveal(reduced, 0)}>
      <span className="section-kicker">Личный кабинет</span>
      <h1>{user.tag || 'Путешественник'}</h1>
      <p>Сессия сохраняется на этом устройстве до выхода или очистки данных браузера.</p>
    </motion.header>
    <AnimatePresence initial={false}>
      {error && <motion.p key="error" className="account-error" role="alert" {...popoverMotion(reduced, -6)}>{error}</motion.p>}
      {notice && <motion.p key="notice" className="account-success" role="status" {...popoverMotion(reduced, -6)}>{notice}</motion.p>}
    </AnimatePresence>
    <motion.div className="account-quick-links" {...toolbarReveal(reduced, 0.08)}>
      <MotionLink className="button button-light" to={`/users/${user.slug}`} data-motion-control="" {...tapMotion(reduced)}>Мой профиль</MotionLink>
      {editorHref && <motion.a className="button account-secondary-action" href={editorHref} data-motion-control="" {...tapMotion(reduced)}>Мои тирлисты</motion.a>}
      <MotionLink className="button account-secondary-action" to="/wishes" data-motion-control="" {...tapMotion(reduced)}>Молитвы</MotionLink>
    </motion.div>
    <motion.section className="account-settings-grid" {...detailSectionReveal(reduced, 0.12)}>
      <details className="account-settings-panel card-surface">
        <summary>Логин и пароль</summary>
        <p>{methods.password ? `Логин: ${methods.login}` : 'Добавьте резервный вход без Telegram.'}</p>
        <p>Если вы забудете пароль, доступ восстанавливается через Паймон в Telegram.</p>
        <form className="account-form" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const result = await setAccountPassword(csrfToken, String(data.get('login') ?? ''),
              String(data.get('newPassword') ?? ''), String(data.get('confirmPassword') ?? ''), String(data.get('currentPassword') ?? ''));
            setSession(result.session);
            setNotice('Пароль сохранён.');
          });
        }}>
          <label>Логин<input name="login" required minLength={3} maxLength={32} defaultValue={methods.login ?? ''} autoComplete="username" /></label>
          {methods.password && <label>Текущий пароль<input name="currentPassword" type="password" required maxLength={128} autoComplete="current-password" /></label>}
          <label>{methods.password ? 'Новый пароль' : 'Пароль'}<input name="newPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
          <label>Повторите пароль<input name="confirmPassword" type="password" required minLength={15} maxLength={128} autoComplete="new-password" /></label>
          <small>Не менее 15 символов. Можно использовать пробелы и менеджер паролей.</small>
          <motion.button className="button button-light" disabled={busy} type="submit" data-motion-control="" {...tapMotion(reduced, busy)}>Сохранить пароль</motion.button>
        </form>
      </details>
    </motion.section>
    <motion.section className="account-session-actions" {...detailSectionReveal(reduced, 0.16)}>
      <motion.button className="button account-secondary-action" disabled={busy} type="button" data-motion-control="" {...tapMotion(reduced, busy)} onClick={() => void run(async () => { await logoutAccount(csrfToken); await load(); })}>Выйти</motion.button>
      <button className="account-text-button" disabled={busy} type="button" onClick={() => void run(async () => { await revokeAllAccountSessions(csrfToken); await load(); })}>Выйти со всех устройств</button>
    </motion.section>
  </main>;
}
