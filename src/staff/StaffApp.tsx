import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  DashboardSquare01Icon, Image02Icon, Logout03Icon, News01Icon, RankingIcon, SquareArrowLeft01Icon,
  UserCircleIcon, UserGroupIcon,
} from '@hugeicons/core-free-icons';
import { BrandLink } from '../components/BrandLink';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import { legacyHref } from '../app/navigation';
import { AccountsPage } from './AccountsPage';
import { DashboardPage } from './DashboardPage';
import { StaffMediaPage } from './MediaAdminPage';
import { StaffNewsEditor, StaffNewsPage } from './NewsAdminPage';
import { StaffTierlistCatalogEditor, StaffTierlistCatalogJson, StaffTierlistCatalogPage } from './TierlistCatalogAdminPage';
import { StaffTierlistEditor, StaffTierlistsPage } from './TierlistsAdminPage';
import { StaffLogin, StaffSecurity } from './StaffAuth';
import {
  getStaffSession, staffLogout, STAFF_ROLE_LABELS, type StaffSession,
} from './staffAuthClient';
import './staff.css';

type AuthenticatedSession = Extract<StaffSession, { authenticated: true }>;

function safeStaffPath(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : '/';
}

function StaffLoading() {
  return <main className="staff-app-loading" aria-busy="true" aria-label="Загружаем панель команды"><div className="staff-auth-brand"><img src="/assets/paimon-logo.svg" alt="" width="42" height="42" /><span>Murrlestia</span><small>Staff</small></div><Skeleton width="15rem" height="1rem" /></main>;
}

function StaffShell({ session, onLogout, children }: {
  session: AuthenticatedSession;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const publicSite = legacyHref('/') ?? (import.meta.env.DEV ? 'http://localhost:8000/' : undefined);
  const owner = session.account.role === 'OWNER';
  return <div className="staff-app-shell">
    <a className="skip-link" href="#main">К содержимому</a>
    <aside className="staff-sidebar">
      <div className="staff-sidebar-brand"><BrandLink showName name="Murrlestia" /><span>Staff</span></div>
      <nav className="staff-navigation" aria-label="Панель команды"><span className="staff-nav-caption">Рабочая область</span><NavLink to="/" end><HugeiconsIcon icon={DashboardSquare01Icon} size={19} />Обзор</NavLink><NavLink to="/news"><HugeiconsIcon icon={News01Icon} size={19} />Новости</NavLink><NavLink to="/media"><HugeiconsIcon icon={Image02Icon} size={19} />Медиа</NavLink><NavLink to="/tierlists"><HugeiconsIcon icon={RankingIcon} size={19} />Тирлисты</NavLink><NavLink to="/account/security"><HugeiconsIcon icon={UserCircleIcon} size={19} />Мой аккаунт</NavLink>{owner && <NavLink to="/accounts"><HugeiconsIcon icon={UserGroupIcon} size={19} />Рабочие аккаунты</NavLink>}</nav>
      <div className="staff-sidebar-bottom">{publicSite && <a className="staff-public-link" href={publicSite}><HugeiconsIcon icon={SquareArrowLeft01Icon} size={18} />Публичный сайт</a>}<div className="staff-user-card"><span className="staff-user-avatar">{session.account.displayName.slice(0, 1).toUpperCase() || 'M'}</span><div><strong>{session.account.displayName}</strong><span>{STAFF_ROLE_LABELS[session.account.role]}</span></div><button type="button" aria-label="Выйти" onClick={onLogout}><HugeiconsIcon icon={Logout03Icon} size={18} /></button></div></div>
    </aside>
    <header className="staff-mobile-header"><div className="staff-sidebar-brand"><BrandLink showName name="Murrlestia" /><span>Staff</span></div><NavLink to="/" end><HugeiconsIcon icon={DashboardSquare01Icon} size={18} />Обзор</NavLink><NavLink className="staff-mobile-tool" to="/news" aria-label="Новости"><HugeiconsIcon icon={News01Icon} size={18} /></NavLink><NavLink className="staff-mobile-tool" to="/media" aria-label="Медиа"><HugeiconsIcon icon={Image02Icon} size={18} /></NavLink><NavLink className="staff-mobile-tool" to="/tierlists" aria-label="Тирлисты"><HugeiconsIcon icon={RankingIcon} size={18} /></NavLink>{owner && <NavLink className="staff-mobile-accounts" to="/accounts" aria-label="Рабочие аккаунты"><HugeiconsIcon icon={UserGroupIcon} size={18} /></NavLink>}<button type="button" aria-label="Выйти" onClick={onLogout}><HugeiconsIcon icon={Logout03Icon} size={19} /></button></header>
    <main id="main" className="staff-main">{children}</main>
  </div>;
}

export function StaffApp() {
  const location = useLocation();
  const [session, setSession] = useState<StaffSession | null>(null);
  const [loadError, setLoadError] = useState('');
  const load = useCallback(async () => {
    setLoadError('');
    try { setSession(await getStaffSession()); } catch (reason) {
      setLoadError(reason instanceof Error ? reason.message : 'Не удалось проверить сессию');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    document.title = location.pathname === '/account/security'
      ? 'Murrlestia Staff — мой аккаунт'
      : location.pathname === '/accounts'
        ? 'Murrlestia Staff — рабочие аккаунты'
        : location.pathname.startsWith('/news')
          ? 'Murrlestia Staff — новости'
          : location.pathname === '/media'
            ? 'Murrlestia Staff — медиа'
            : location.pathname.startsWith('/tierlist')
              ? 'Murrlestia Staff — тирлисты' : 'Murrlestia Staff — обзор сообщества';
  }, [location.pathname]);
  const expired = useCallback(() => setSession({ authenticated: false }), []);
  const logout = useCallback(() => {
    if (!session?.authenticated) return;
    void staffLogout(session.csrfToken).then(() => setSession({ authenticated: false })).catch((reason: unknown) => {
      setLoadError(reason instanceof Error ? reason.message : 'Не удалось выйти');
    });
  }, [session]);

  if (loadError) return <main className="staff-app-loading"><PageState kind="error" onRetry={() => void load()} /></main>;
  if (!session) return <StaffLoading />;
  if (!session.authenticated) return <StaffLogin onAuthenticated={load} />;
  if (location.pathname === '/login') return <Navigate to={safeStaffPath(new URLSearchParams(location.search).get('next'))} replace />;
  return <MotionConfig reducedMotion="user"><StaffShell session={session} onLogout={logout}><Routes>
    <Route path="/" element={<DashboardPage onSessionExpired={expired} />} />
    <Route path="/news" element={<StaffNewsPage csrf={session.csrfToken} onSessionExpired={expired} />} />
    <Route path="/news/new" element={<StaffNewsEditor csrf={session.csrfToken} onSessionExpired={expired} />} />
    <Route path="/news/:id/edit" element={<StaffNewsEditor csrf={session.csrfToken} onSessionExpired={expired} />} />
    <Route path="/media" element={<StaffMediaPage csrf={session.csrfToken} onSessionExpired={expired} />} />
    <Route path="/tierlists" element={<StaffTierlistsPage csrf={session.csrfToken} onSessionExpired={expired} />} />
    <Route path="/tierlists/:id/edit" element={<StaffTierlistEditor csrf={session.csrfToken} onSessionExpired={expired} />} />
    <Route path="/tierlist-catalog" element={<StaffTierlistCatalogPage csrf={session.csrfToken} onSessionExpired={expired} />} />
    <Route path="/tierlist-catalog/new" element={<StaffTierlistCatalogEditor csrf={session.csrfToken} onSessionExpired={expired} />} />
    <Route path="/tierlist-catalog/json" element={<StaffTierlistCatalogJson csrf={session.csrfToken} onSessionExpired={expired} />} />
    <Route path="/tierlist-catalog/:id/edit" element={<StaffTierlistCatalogEditor csrf={session.csrfToken} onSessionExpired={expired} />} />
    <Route path="/account/security" element={<StaffSecurity session={session} onSaved={setSession} />} />
    {session.account.role === 'OWNER' && <Route path="/accounts" element={<AccountsPage session={session} onSessionExpired={expired} />} />}
    <Route path="*" element={<PageState kind="missing" destination={{ to: '/', label: 'К обзору' }} />} />
  </Routes></StaffShell></MotionConfig>;
}
