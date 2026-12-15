import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  AlertCircleIcon,
  ArrowDown01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  CheckmarkCircle02Icon,
  Key01Icon,
  LockKeyIcon,
  Logout03Icon,
  RankingIcon,
  Shield01Icon,
  SparklesIcon,
  TelegramIcon,
  UserCircleIcon,
  ViewIcon,
  ViewOffIcon,
} from '@hugeicons/core-free-icons';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { measureCard } from '../components/measureCard';
import {
  CARD_SPRING,
  CONTROL_SPRING,
  EXIT_EASE,
  SITE_DURATION,
  cardHoverVariants,
  detailHeroReveal,
  detailSectionReveal,
  disclosureMotion,
  filterGridReveal,
  pageHeroReveal,
  popoverMotion,
  tapMotion,
  toolbarReveal,
  useHoverNudge,
} from '../components/siteMotion';
import {
  createPreauth, getAccountRecoveryStatus, logoutAccount, passwordLogin,
  requestAccountRecovery, resetAccountRecovery, revokeAllAccountSessions, setAccountPassword,
} from '../data/accountAuth';
import { useAccountSession } from '../data/accountSession';
import { legacyHref } from '../app/navigation';
import './account.css';

const MotionLink = motion.create(Link);
const quickCardVariants = cardHoverVariants(-3);

function AccountBanner({
  kind,
  message,
  action,
}: {
  kind: 'error' | 'success';
  message: string;
  action?: { label: string; onClick: () => void };
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      key={`${kind}:${message}`}
      className={`account-banner account-banner--${kind}`}
      role={kind === 'error' ? 'alert' : 'status'}
      {...popoverMotion(reduced, -6)}
    >
      <HugeiconsIcon
        icon={kind === 'error' ? AlertCircleIcon : CheckmarkCircle02Icon}
        size={19}
        className="account-banner-icon"
        aria-hidden="true"
      />
      <p>{message}</p>
      {action && (
        <button className="account-text-button account-banner-action" type="button" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </motion.div>
  );
}

function PasswordField({
  label,
  name,
  autoComplete,
  minLength,
  maxLength = 128,
  required = true,
  value,
  onChange,
}: {
  label: string;
  name: string;
  autoComplete: string;
  minLength?: number;
  maxLength?: number;
  required?: boolean;
  value?: string;
  onChange?: (value: string) => void;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="account-field">
      <label htmlFor={id}>{label}</label>
      <div className="account-password-wrap">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange ? event => onChange(event.target.value) : undefined}
        />
        <button
          type="button"
          className="account-password-toggle"
          aria-label={visible ? `Скрыть поле «${label}»` : `Показать поле «${label}»`}
          aria-pressed={visible}
          onClick={() => setVisible(current => !current)}
        >
          <HugeiconsIcon icon={visible ? ViewOffIcon : ViewIcon} size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function RecoveryStepper({ step }: { step: 1 | 2 | 3 }) {
  const steps = ['Логин', 'Подтверждение', 'Новый пароль'] as const;
  return (
    <ol className="account-steps" aria-label="Шаги восстановления">
      {steps.map((title, index) => {
        const num = index + 1;
        const state = num < step ? 'done' : num === step ? 'active' : 'upcoming';
        return (
          <li key={title} className="account-step" data-state={state} aria-current={state === 'active' ? 'step' : undefined}>
            <span className="account-step-num" aria-hidden="true">
              {state === 'done' ? <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} /> : num}
            </span>
            <span className="account-step-label">{title}</span>
          </li>
        );
      })}
    </ol>
  );
}

function AccountAvatarBadge({ url, name }: { url: string | null; name: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const valid = Boolean(url && failedSrc !== url);
  const initial = Array.from(name.trim())[0]?.toLocaleUpperCase('ru') || 'П';
  return (
    <span className="account-profile-avatar" aria-hidden="true">
      {valid ? (
        <SmoothImage
          src={url!}
          alt=""
          width={144}
          height={144}
          priority
          skeletonShape="circle"
          onError={() => setFailedSrc(url ?? undefined)}
        />
      ) : (
        <span className="account-profile-fallback">{initial}</span>
      )}
    </span>
  );
}

function QuickActionCard({
  to,
  href,
  icon,
  title,
  subtitle,
  external = false,
  reduced,
}: {
  to?: string;
  href?: string;
  icon: typeof UserCircleIcon;
  title: string;
  subtitle: string;
  external?: boolean;
  reduced: boolean | null;
}) {
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced, 3);
  const content = (
    <>
      <span className="account-quick-icon" aria-hidden="true">
        <HugeiconsIcon icon={icon} size={22} />
      </span>
      <span className="account-quick-copy">
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </span>
      <motion.span className="account-quick-arrow" animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
        <HugeiconsIcon icon={external ? ArrowUpRight01Icon : ArrowRight01Icon} size={18} />
      </motion.span>
    </>
  );

  if (to) {
    return (
      <MotionLink
        to={to}
        ref={measureCard}
        className="account-quick-card card-surface"
        initial="rest"
        whileHover={reduced ? undefined : 'hover'}
        whileTap={reduced ? undefined : 'tap'}
        variants={quickCardVariants}
        transition={CARD_SPRING}
        {...hoverProps}
      >
        {content}
      </MotionLink>
    );
  }
  return (
    <motion.a
      href={href}
      ref={measureCard}
      className="account-quick-card card-surface"
      initial="rest"
      whileHover={reduced ? undefined : 'hover'}
      whileTap={reduced ? undefined : 'tap'}
      variants={quickCardVariants}
      transition={CARD_SPRING}
      {...hoverProps}
    >
      {content}
    </motion.a>
  );
}

function AccountSkeleton() {
  return (
    <main id="main" className="inner-page account-page" aria-busy="true" aria-label="Загружаем личный кабинет">
      <div className="account-auth-shell">
        <header className="account-heading">
          <Skeleton width="8.5rem" height="0.95rem" shape="pill" />
          <Skeleton width="min(26rem, 85%)" height="3.2rem" />
          <Skeleton width="min(30rem, 95%)" height="1.1rem" />
        </header>
        <section className="account-auth-panel card-surface" ref={measureCard}>
          <Skeleton fill height="6.25rem" shape="card" />
          <Skeleton width="100%" height="1px" />
          <Skeleton fill height="3.25rem" />
          <Skeleton fill height="3.25rem" />
          <Skeleton width="8.5rem" height="2.85rem" shape="pill" />
        </section>
      </div>
    </main>
  );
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
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [draftPassword, setDraftPassword] = useState('');
  const loginFieldId = useId();
  const recoveryLoginFieldId = useId();
  const settingsLoginFieldId = useId();
  const passwordPanelId = useId();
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

  useEffect(() => {
    setDraftPassword('');
  }, [mode, recoveryConfirmation]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try { await action(); }
    catch (caught) { setError((caught as Error).message); }
    finally { setBusy(false); }
  }

  if (!session && failed) {
    return <main id="main" className="page-state-main"><PageState kind="error" onRetry={() => void load()} /></main>;
  }
  if (!session) return <AccountSkeleton />;

  if (!session.authenticated) {
    const loginTarget = `/login?next=${encodeURIComponent(returnTarget)}`;
    const legacyLogin = legacyHref(loginTarget)
      ?? (import.meta.env.DEV ? `http://localhost:8000${loginTarget}` : undefined);
    const heading = mode === 'reset'
      ? 'Новый пароль'
      : mode === 'recovery'
        ? 'Восстановление доступа'
        : 'Вход в личный кабинет';
    const lead = mode === 'reset'
      ? 'Задайте надёжный пароль от 15 символов. Активные сессии завершатся автоматически.'
      : mode === 'recovery'
        ? 'Подтвердите запрос через Паймон в Telegram без почты и лишних кодов.'
        : 'Один профиль для тирлистов, молитв и настроек сообщества.';
    const recoveryStep: 1 | 2 | 3 = mode === 'reset' ? 3 : recoveryConfirmation ? 2 : 1;

    return (
      <main id="main" className="inner-page account-page">
        <div className="account-auth-shell">
          <motion.header className="account-heading" {...pageHeroReveal(reduced, 0)}>
            <span className="section-kicker">Аккаунт игрока</span>
            <h1>{heading}</h1>
            <p>{lead}</p>
          </motion.header>

          <motion.section className="account-auth-panel card-surface" ref={measureCard} {...detailHeroReveal(reduced, 0.06)}>
            <AnimatePresence initial={false}>
              {error && (
                <AccountBanner
                  kind="error"
                  message={error}
                  action={!preauth ? { label: 'Повторить', onClick: () => setPreauthAttempt(value => value + 1) } : undefined}
                />
              )}
              {notice && <AccountBanner kind="success" message={notice} />}
            </AnimatePresence>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${mode}:${Boolean(recoveryConfirmation)}`}
                className="account-auth-step"
                {...filterGridReveal(reduced)}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, transition: { duration: SITE_DURATION.popoverExit, ease: EXIT_EASE } }}
              >
                {mode === 'login' && (
                  <>
                    <div className="account-telegram-box">
                      <div className="account-telegram-copy">
                        <span className="account-telegram-badge">
                          <HugeiconsIcon icon={TelegramIcon} size={18} aria-hidden="true" />
                          <span>Рекомендуемый способ</span>
                        </span>
                        <p>Войдите через Telegram, если раньше пользовались им, а резервный пароль можно настроить уже внутри кабинета.</p>
                      </div>
                      {legacyLogin && (
                        <motion.a
                          className="button button-light account-telegram-cta"
                          href={legacyLogin}
                          data-motion-control=""
                          {...tapMotion(reduced)}
                        >
                          <HugeiconsIcon icon={TelegramIcon} size={18} aria-hidden="true" />
                          <span>Войти через Telegram</span>
                        </motion.a>
                      )}
                    </div>

                    <div className="account-separator"><span>или по логину и паролю</span></div>

                    <form
                      className="account-form"
                      onSubmit={event => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        void run(async () => {
                          const result = await passwordLogin(
                            preauth,
                            String(data.get('login') ?? ''),
                            String(data.get('password') ?? ''),
                            returnTarget,
                          );
                          await load();
                          navigate(result.redirect);
                        });
                      }}
                    >
                      <div className="account-field">
                        <label htmlFor={loginFieldId}>Логин</label>
                        <input id={loginFieldId} name="login" required maxLength={32} autoComplete="username" />
                      </div>
                      <PasswordField label="Пароль" name="password" autoComplete="current-password" />
                      <div className="account-form-footer">
                        <motion.button
                          className="button button-light"
                          disabled={busy || !preauth}
                          type="submit"
                          data-motion-control=""
                          {...tapMotion(reduced, busy || !preauth)}
                        >
                          Войти
                        </motion.button>
                        <button
                          className="account-text-button"
                          type="button"
                          onClick={() => { setRequestedMode('recovery'); setError(''); setNotice(''); }}
                        >
                          Восстановить через Telegram
                        </button>
                      </div>
                    </form>
                  </>
                )}

                {mode === 'recovery' && !recoveryConfirmation && (
                  <>
                    <RecoveryStepper step={recoveryStep} />
                    <p className="account-step-lead">
                      Введите логин от кабинета, затем откройте Паймон в Telegram и подтвердите запрос одноразовой ссылкой.
                    </p>
                    <form
                      className="account-form"
                      onSubmit={event => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        void run(async () => {
                          const result = await requestAccountRecovery(preauth, String(data.get('login') ?? ''));
                          setRecoveryConfirmation({ token: result.confirmationToken, botUrl: result.botUrl });
                        });
                      }}
                    >
                      <div className="account-field">
                        <label htmlFor={recoveryLoginFieldId}>Логин</label>
                        <input id={recoveryLoginFieldId} name="login" required maxLength={32} autoComplete="username" />
                      </div>
                      <div className="account-form-footer">
                        <motion.button
                          className="button button-light"
                          disabled={busy || !preauth}
                          type="submit"
                          data-motion-control=""
                          {...tapMotion(reduced, busy || !preauth)}
                        >
                          Перейти к подтверждению
                        </motion.button>
                        <button
                          className="account-text-button account-back-link"
                          type="button"
                          onClick={() => { setRequestedMode('login'); setError(''); setNotice(''); }}
                        >
                          <HugeiconsIcon icon={ArrowLeft02Icon} size={16} aria-hidden="true" />
                          <span>Вернуться ко входу</span>
                        </button>
                      </div>
                    </form>
                  </>
                )}

                {mode === 'recovery' && recoveryConfirmation && (
                  <>
                    <RecoveryStepper step={recoveryStep} />
                    <div className="account-wait-card">
                      <span className="account-wait-icon" aria-hidden="true">
                        <HugeiconsIcon icon={TelegramIcon} size={22} />
                      </span>
                      <div className="account-wait-copy">
                        <strong>Ожидаем подтверждения в Telegram</strong>
                        <p>Откройте Паймон и подтвердите запрос от своего аккаунта. Ссылка действует 15 минут.</p>
                      </div>
                    </div>
                    <div className="account-auth-actions">
                      <motion.a
                        className="button button-light"
                        href={recoveryConfirmation.botUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-motion-control=""
                        {...tapMotion(reduced)}
                      >
                        <span>Открыть Паймон</span>
                        <HugeiconsIcon icon={ArrowUpRight01Icon} size={17} aria-hidden="true" />
                      </motion.a>
                      <motion.button
                        className="button account-secondary-action"
                        disabled={busy}
                        type="button"
                        data-motion-control=""
                        {...tapMotion(reduced, busy)}
                        onClick={() => void run(async () => {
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
                        })}
                      >
                        Я подтвердил в Telegram
                      </motion.button>
                    </div>
                    <p className="account-muted">После сообщения «Восстановление подтверждено» нажмите кнопку проверки выше.</p>
                    <button
                      className="account-text-button"
                      type="button"
                      onClick={() => { setRecoveryConfirmation(null); setError(''); setNotice(''); }}
                    >
                      Начать заново
                    </button>
                  </>
                )}

                {mode === 'reset' && (
                  <>
                    <RecoveryStepper step={recoveryStep} />
                    <p className="account-step-lead">
                      Подтверждение действует один раз. После смены пароля все активные сессии завершатся.
                    </p>
                    <form
                      className="account-form"
                      onSubmit={event => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        void run(async () => {
                          await resetAccountRecovery(
                            preauth,
                            resetToken,
                            String(data.get('newPassword') ?? ''),
                            String(data.get('confirmPassword') ?? ''),
                          );
                          const token = await createPreauth();
                          setPreauth(token.preauthToken);
                          navigate(`/account?next=${encodeURIComponent(returnTarget)}`, { replace: true });
                          setRequestedMode('login');
                          setNotice('Пароль обновлён. Войдите с новым паролем.');
                        });
                      }}
                    >
                      <PasswordField
                        label="Новый пароль"
                        name="newPassword"
                        autoComplete="new-password"
                        minLength={15}
                        value={draftPassword}
                        onChange={setDraftPassword}
                      />
                      <PasswordStrengthHint length={draftPassword.length} />
                      <PasswordField
                        label="Повторите пароль"
                        name="confirmPassword"
                        autoComplete="new-password"
                        minLength={15}
                      />
                      <div className="account-form-footer">
                        <motion.button
                          className="button button-light"
                          disabled={busy || !preauth}
                          type="submit"
                          data-motion-control=""
                          {...tapMotion(reduced, busy || !preauth)}
                        >
                          Сменить пароль
                        </motion.button>
                      </div>
                    </form>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </motion.section>
        </div>
      </main>
    );
  }

  const { user, methods, csrfToken } = session;
  const editorHref = legacyHref('/tierlists/mine');
  const displayName = user.tag || 'Путешественник';

  return (
    <main id="main" className="inner-page account-page account-cabinet">
      <motion.section className="account-profile-card card-surface" ref={measureCard} {...pageHeroReveal(reduced, 0)}>
        <AccountAvatarBadge url={user.avatarUrl} name={displayName} />
        <div className="account-profile-copy">
          <span className="section-kicker">Личный кабинет</span>
          <h1>{displayName}</h1>
          <div className="account-method-badges">
            {methods.telegram && (
              <span className="account-method-pill" data-active="true">
                <HugeiconsIcon icon={TelegramIcon} size={14} aria-hidden="true" />
                <span>Telegram подключён</span>
              </span>
            )}
            <span className="account-method-pill" data-active={methods.password || undefined}>
              <HugeiconsIcon icon={Key01Icon} size={14} aria-hidden="true" />
              <span>{methods.password ? `Логин: ${methods.login}` : 'Резервный пароль не задан'}</span>
            </span>
          </div>
        </div>
      </motion.section>

      <AnimatePresence initial={false}>
        {error && <AccountBanner kind="error" message={error} />}
        {notice && <AccountBanner kind="success" message={notice} />}
      </AnimatePresence>

      <motion.section className="account-quick-section" aria-label="Быстрые переходы" {...toolbarReveal(reduced, 0.06)}>
        <div className="account-quick-grid">
          <QuickActionCard
            to={`/users/${encodeURIComponent(user.slug)}`}
            icon={UserCircleIcon}
            title="Мой профиль"
            subtitle="Карточка игрока, роли и публикации"
            reduced={reduced}
          />
          <QuickActionCard
            to="/wishes"
            icon={SparklesIcon}
            title="Молитвы"
            subtitle="Баланс круток, баннеры и история"
            reduced={reduced}
          />
          {editorHref && (
            <QuickActionCard
              href={editorHref}
              icon={RankingIcon}
              title="Мои тирлисты"
              subtitle="Редактор и личные рейтинги"
              external
              reduced={reduced}
            />
          )}
        </div>
      </motion.section>

      <motion.section className="account-manage-grid" {...detailSectionReveal(reduced, 0.1)}>
        <div className="account-panel card-surface" ref={measureCard}>
          <button
            type="button"
            className="account-panel-trigger"
            aria-expanded={passwordOpen}
            aria-controls={passwordPanelId}
            onClick={() => setPasswordOpen(open => !open)}
          >
            <span className="account-panel-icon" aria-hidden="true">
              <HugeiconsIcon icon={LockKeyIcon} size={20} />
            </span>
            <span className="account-panel-title">
              <strong>Логин и пароль</strong>
              <span>{methods.password ? 'Обновить резервный вход без Telegram' : 'Добавить резервный вход по паролю'}</span>
            </span>
            <motion.span
              className="account-panel-chevron"
              animate={{ rotate: passwordOpen ? 180 : 0 }}
              transition={reduced ? { duration: 0 } : CONTROL_SPRING}
              aria-hidden="true"
            >
              <HugeiconsIcon icon={ArrowDown01Icon} size={18} />
            </motion.span>
          </button>

          <AnimatePresence initial={false}>
            {passwordOpen && (
              <motion.div id={passwordPanelId} {...disclosureMotion(reduced)}>
                <div className="account-panel-body">
                  <p className="account-muted">
                    {methods.password
                      ? `Текущий логин: ${methods.login}. Если забудете пароль, доступ легко восстановить через Паймон в Telegram.`
                      : 'Добавьте логин и пароль от 15 символов, чтобы входить на сайт без привязанного рядом Telegram.'}
                  </p>
                  <form
                    className="account-form"
                    onSubmit={event => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      void run(async () => {
                        const result = await setAccountPassword(
                          csrfToken,
                          String(data.get('login') ?? ''),
                          String(data.get('newPassword') ?? ''),
                          String(data.get('confirmPassword') ?? ''),
                          String(data.get('currentPassword') ?? ''),
                        );
                        setSession(result.session);
                        setDraftPassword('');
                        setNotice('Пароль сохранён.');
                      });
                    }}
                  >
                    <div className="account-field">
                      <label htmlFor={settingsLoginFieldId}>Логин</label>
                      <input
                        id={settingsLoginFieldId}
                        name="login"
                        required
                        minLength={3}
                        maxLength={32}
                        defaultValue={methods.login ?? ''}
                        autoComplete="username"
                      />
                    </div>
                    {methods.password && (
                      <PasswordField label="Текущий пароль" name="currentPassword" autoComplete="current-password" />
                    )}
                    <PasswordField
                      label={methods.password ? 'Новый пароль' : 'Пароль'}
                      name="newPassword"
                      autoComplete="new-password"
                      minLength={15}
                      value={draftPassword}
                      onChange={setDraftPassword}
                    />
                    <PasswordStrengthHint length={draftPassword.length} />
                    <PasswordField label="Повторите пароль" name="confirmPassword" autoComplete="new-password" minLength={15} />
                    <motion.button
                      className="button button-light"
                      disabled={busy}
                      type="submit"
                      data-motion-control=""
                      {...tapMotion(reduced, busy)}
                    >
                      Сохранить пароль
                    </motion.button>
                  </form>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="account-panel account-sessions-panel card-surface" ref={measureCard}>
          <div className="account-sessions-head">
            <span className="account-panel-icon" aria-hidden="true">
              <HugeiconsIcon icon={Shield01Icon} size={20} />
            </span>
            <div className="account-panel-title">
              <strong>Сессии на устройствах</strong>
              <span>Сессия сохраняется в браузере до явного выхода или очистки данных.</span>
            </div>
          </div>
          <div className="account-session-actions">
            <motion.button
              className="button account-secondary-action"
              disabled={busy}
              type="button"
              data-motion-control=""
              {...tapMotion(reduced, busy)}
              onClick={() => void run(async () => { await logoutAccount(csrfToken); await load(); })}
            >
              <HugeiconsIcon icon={Logout03Icon} size={17} aria-hidden="true" />
              <span>Выйти</span>
            </motion.button>
            <button
              className="account-danger-button"
              disabled={busy}
              type="button"
              onClick={() => void run(async () => { await revokeAllAccountSessions(csrfToken); await load(); })}
            >
              Выйти со всех устройств
            </button>
          </div>
        </div>
      </motion.section>
    </main>
  );
}

function PasswordStrengthHint({ length }: { length: number }) {
  const ready = length >= 15;
  return (
    <div className="account-password-hint" data-ready={ready || undefined}>
      <span className="account-password-bar" aria-hidden="true">
        <span style={{ width: `${Math.min(100, Math.round((length / 15) * 100))}%` }} />
      </span>
      <small>
        {length === 0
          ? 'Минимум 15 символов, подходят пробелы и менеджеры паролей'
          : ready
            ? `Надёжная длина (${length} символов)`
            : `Ещё ${15 - length} симв. до минимума (${length}/15)`}
      </small>
    </div>
  );
}
