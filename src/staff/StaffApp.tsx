import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  DashboardSquare01Icon, Image02Icon, Logout03Icon, News01Icon, RankingIcon, SquareArrowLeft01Icon,
  Calendar03Icon, UserCircleIcon, UserGroupIcon, Tag01Icon, HelpCircleIcon, SparklesIcon, Settings02Icon,
  Audit01Icon, Menu01Icon, Cancel01Icon,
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
import { StreamsAdminPage } from './StreamsAdminPage';
import { PlayerEditor, PlayersAdminPage } from './PlayersAdminPage';
import { CharacterEditor, CharactersAdminPage, PositionsAdminPage } from './CharactersAdminPage';
import { AffiliationsAdminPage, TagsAdminPage } from './TaxonomyAdminPage';
import { AssistanceAdminPage } from './AssistanceAdminPage';
import { WishesAdminPage } from './WishesAdminPage';
import { SettingsAdminPage } from './SettingsAdminPage';
import { AuditPage } from './AuditPage';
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

function StaffNavigationLinks({ manager, owner, onNavigate }: {
  manager: boolean;
  owner: boolean;
  onNavigate?: () => void;
}) {
  return <>
    <NavLink to="/" end onClick={onNavigate}><HugeiconsIcon icon={DashboardSquare01Icon} size={19} />Обзор</NavLink>
    <NavLink to="/news" onClick={onNavigate}><HugeiconsIcon icon={News01Icon} size={19} />Новости</NavLink>
    <NavLink to="/media" onClick={onNavigate}><HugeiconsIcon icon={Image02Icon} size={19} />Медиа</NavLink>
    <NavLink to="/tierlists" onClick={onNavigate}><HugeiconsIcon icon={RankingIcon} size={19} />Тирлисты</NavLink>
    {manager && <NavLink to="/calendar" onClick={onNavigate}><HugeiconsIcon icon={Calendar03Icon} size={19} />Календарь</NavLink>}
    {manager && <NavLink to="/players" onClick={onNavigate}><HugeiconsIcon icon={UserGroupIcon} size={19} />Игроки и роли</NavLink>}
    {manager && <NavLink to="/tags" onClick={onNavigate}><HugeiconsIcon icon={Tag01Icon} size={19} />Теги и связи</NavLink>}
    {manager && <NavLink to="/assistance" onClick={onNavigate}><HugeiconsIcon icon={HelpCircleIcon} size={19} />Помощь</NavLink>}
    {manager && <NavLink to="/wishes" onClick={onNavigate}><HugeiconsIcon icon={SparklesIcon} size={19} />Молитвы</NavLink>}
    {manager && <NavLink to="/settings" onClick={onNavigate}><HugeiconsIcon icon={Settings02Icon} size={19} />Настройки</NavLink>}
    {manager && <NavLink to="/audit" onClick={onNavigate}><HugeiconsIcon icon={Audit01Icon} size={19} />Журнал действий</NavLink>}
    <NavLink to="/account/security" onClick={onNavigate}><HugeiconsIcon icon={UserCircleIcon} size={19} />Мой аккаунт</NavLink>
    {owner && <NavLink to="/accounts" onClick={onNavigate}><HugeiconsIcon icon={UserGroupIcon} size={19} />Рабочие аккаунты</NavLink>}
  </>;
}

function StaffShell({ session, onLogout, children }: {
  session: AuthenticatedSession;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const publicSite = legacyHref('/') ?? (import.meta.env.DEV ? 'http://localhost:8000/' : undefined);
  const owner = session.account.role === 'OWNER';
  const manager = session.permissions.includes('panel:manage');
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  return <div className="staff-app-shell">
    <a className="skip-link" href="#main">К содержимому</a>
    <aside className="staff-sidebar">
      <div className="staff-sidebar-brand"><BrandLink showName name="Murrlestia" /><span>Staff</span></div>
      <nav className="staff-navigation" aria-label="Панель команды"><span className="staff-nav-caption">Рабочая область</span><StaffNavigationLinks manager={manager} owner={owner} /></nav>
      <div className="staff-sidebar-bottom">{publicSite && <a className="staff-public-link" href={publicSite}><HugeiconsIcon icon={SquareArrowLeft01Icon} size={18} />Публичный сайт</a>}<div className="staff-user-card"><span className="staff-user-avatar">{session.account.displayName.slice(0, 1).toUpperCase() || 'M'}</span><div><strong>{session.account.displayName}</strong><span>{STAFF_ROLE_LABELS[session.account.role]}</span></div><button type="button" aria-label="Выйти" onClick={onLogout}><HugeiconsIcon icon={Logout03Icon} size={18} /></button></div></div>
    </aside>
    <header className="staff-mobile-header"><div className="staff-sidebar-brand"><BrandLink showName name="Murrlestia" /><span>Staff</span></div><button type="button" aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={menuOpen} aria-controls="staff-mobile-navigation" onClick={() => setMenuOpen(open => !open)}><HugeiconsIcon icon={menuOpen ? Cancel01Icon : Menu01Icon} size={20} /></button><button type="button" aria-label="Выйти" onClick={onLogout}><HugeiconsIcon icon={Logout03Icon} size={19} /></button></header>
    {menuOpen && <><button className="staff-mobile-menu-backdrop" aria-label="Закрыть меню" onClick={() => setMenuOpen(false)} /><nav id="staff-mobile-navigation" className="staff-mobile-navigation" aria-label="Все разделы панели"><span className="staff-nav-caption">Рабочая область</span><StaffNavigationLinks manager={manager} owner={owner} onNavigate={() => setMenuOpen(false)} />{publicSite && <a className="staff-public-link" href={publicSite}><HugeiconsIcon icon={SquareArrowLeft01Icon} size={18} />Публичный сайт</a>}</nav></>}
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
    const sections: [string, string][] = [
      ['/account/security', 'мой аккаунт'], ['/accounts', 'рабочие аккаунты'], ['/news', 'новости'],
      ['/media', 'медиа'], ['/tierlist', 'тирлисты'], ['/calendar', 'стримы'], ['/players', 'игроки'],
      ['/characters', 'карточки персонажей'], ['/positions', 'должности'], ['/tags', 'теги'],
      ['/affiliations', 'принадлежности'], ['/assistance', 'помощь игрокам'], ['/wishes', 'молитвы'],
      ['/settings', 'настройки'], ['/audit', 'журнал действий'],
    ];
    const section = sections.find(([path]) => location.pathname.startsWith(path))?.[1] ?? 'обзор сообщества';
    document.title = `Murrlestia Staff — ${section}`;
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
  const manager = session.permissions.includes('panel:manage');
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
    {manager && <>
      <Route path="/calendar" element={<StreamsAdminPage csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/players" element={<PlayersAdminPage csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/players/:id/edit" element={<PlayerEditor csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/characters" element={<CharactersAdminPage csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/characters/new" element={<CharacterEditor csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/characters/:id/edit" element={<CharacterEditor csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/positions" element={<PositionsAdminPage csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/tags" element={<TagsAdminPage csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/affiliations" element={<AffiliationsAdminPage csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/assistance" element={<AssistanceAdminPage csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/wishes" element={<WishesAdminPage csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/settings" element={<SettingsAdminPage csrf={session.csrfToken} onSessionExpired={expired} />} />
      <Route path="/audit" element={<AuditPage onSessionExpired={expired} />} />
    </>}
    <Route path="/account/security" element={<StaffSecurity session={session} onSaved={setSession} />} />
    {session.account.role === 'OWNER' && <Route path="/accounts" element={<AccountsPage session={session} onSessionExpired={expired} />} />}
    <Route path="*" element={<PageState kind="missing" destination={{ to: '/', label: 'К обзору' }} />} />
  </Routes></StaffShell></MotionConfig>;
}
