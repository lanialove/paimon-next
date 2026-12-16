import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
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
import { StaffLogin, StaffSecurity } from './StaffAuth';
import {
  loadStaffAccountsPage, loadStaffAssistancePage, loadStaffAuditPage, loadStaffCharactersPage,
  loadStaffDashboardPage, loadStaffMediaPage, loadStaffNewsPage, loadStaffPlayersPage,
  loadStaffSettingsPage, loadStaffStreamsPage, loadStaffTaxonomyPage, loadStaffTierlistCatalogPage,
  loadStaffTierlistsPage, loadStaffWishesPage, prefetchStaffRoute,
} from './staffPrefetch';
import {
  getStaffSession, staffLogout, STAFF_ROLE_LABELS, type StaffSession,
} from './staffAuthClient';
import './staff.css';

type AuthenticatedSession = Extract<StaffSession, { authenticated: true }>;

const DashboardPage = lazy(() => loadStaffDashboardPage().then(m => ({ default: m.DashboardPage })));
const AccountsPage = lazy(() => loadStaffAccountsPage().then(m => ({ default: m.AccountsPage })));
const StaffNewsPage = lazy(() => loadStaffNewsPage().then(m => ({ default: m.StaffNewsPage })));
const StaffNewsEditor = lazy(() => loadStaffNewsPage().then(m => ({ default: m.StaffNewsEditor })));
const StaffMediaPage = lazy(() => loadStaffMediaPage().then(m => ({ default: m.StaffMediaPage })));
const StaffTierlistsPage = lazy(() => loadStaffTierlistsPage().then(m => ({ default: m.StaffTierlistsPage })));
const StaffTierlistEditor = lazy(() => loadStaffTierlistsPage().then(m => ({ default: m.StaffTierlistEditor })));
const StaffTierlistCatalogPage = lazy(() => loadStaffTierlistCatalogPage().then(m => ({ default: m.StaffTierlistCatalogPage })));
const StaffTierlistCatalogEditor = lazy(() => loadStaffTierlistCatalogPage().then(m => ({ default: m.StaffTierlistCatalogEditor })));
const StaffTierlistCatalogJson = lazy(() => loadStaffTierlistCatalogPage().then(m => ({ default: m.StaffTierlistCatalogJson })));
const StreamsAdminPage = lazy(() => loadStaffStreamsPage().then(m => ({ default: m.StreamsAdminPage })));
const PlayersAdminPage = lazy(() => loadStaffPlayersPage().then(m => ({ default: m.PlayersAdminPage })));
const PlayerEditor = lazy(() => loadStaffPlayersPage().then(m => ({ default: m.PlayerEditor })));
const CharactersAdminPage = lazy(() => loadStaffCharactersPage().then(m => ({ default: m.CharactersAdminPage })));
const CharacterEditor = lazy(() => loadStaffCharactersPage().then(m => ({ default: m.CharacterEditor })));
const PositionsAdminPage = lazy(() => loadStaffCharactersPage().then(m => ({ default: m.PositionsAdminPage })));
const TagsAdminPage = lazy(() => loadStaffTaxonomyPage().then(m => ({ default: m.TagsAdminPage })));
const AffiliationsAdminPage = lazy(() => loadStaffTaxonomyPage().then(m => ({ default: m.AffiliationsAdminPage })));
const AssistanceAdminPage = lazy(() => loadStaffAssistancePage().then(m => ({ default: m.AssistanceAdminPage })));
const WishesAdminPage = lazy(() => loadStaffWishesPage().then(m => ({ default: m.WishesAdminPage })));
const SettingsAdminPage = lazy(() => loadStaffSettingsPage().then(m => ({ default: m.SettingsAdminPage })));
const AuditPage = lazy(() => loadStaffAuditPage().then(m => ({ default: m.AuditPage })));

function safeStaffPath(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : '/';
}

function StaffLoading() {
  return <main className="staff-app-loading" aria-busy="true" aria-label="Загружаем панель команды"><div className="staff-auth-brand"><img src="/assets/paimon-logo.svg" alt="" width="42" height="42" /><span>Murrlestia</span><small>Staff</small></div><Skeleton width="15rem" height="1rem" /></main>;
}

function StaffRouteLoading() {
  return <div className="staff-content-page" aria-busy="true" aria-label="Загружаем раздел"><Skeleton width="min(24rem, 70%)" height="3rem" /><Skeleton height="30rem" /></div>;
}

class StaffErrorBoundary extends Component<{ children: ReactNode; pathname: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(previous: Readonly<{ pathname: string }>) {
    if (this.state.failed && previous.pathname !== this.props.pathname) this.setState({ failed: false });
  }
  render() {
    if (this.state.failed) return <PageState kind="error" destination={{ to: '/', label: 'К обзору' }} />;
    return <Suspense fallback={<StaffRouteLoading />}>{this.props.children}</Suspense>;
  }
}

function StaffNavigationLink({ to, end = false, onNavigate, children }: {
  to: string;
  end?: boolean;
  onNavigate?: () => void;
  children: React.ReactNode;
}) {
  return <NavLink to={to} end={end} onClick={onNavigate} onPointerEnter={() => prefetchStaffRoute(to)} onFocus={() => prefetchStaffRoute(to)}>{children}</NavLink>;
}

function StaffNavigationLinks({ manager, owner, onNavigate }: {
  manager: boolean;
  owner: boolean;
  onNavigate?: () => void;
}) {
  return <>
    <StaffNavigationLink to="/" end onNavigate={onNavigate}><HugeiconsIcon icon={DashboardSquare01Icon} size={19} />Обзор</StaffNavigationLink>
    <StaffNavigationLink to="/news" onNavigate={onNavigate}><HugeiconsIcon icon={News01Icon} size={19} />Новости</StaffNavigationLink>
    <StaffNavigationLink to="/media" onNavigate={onNavigate}><HugeiconsIcon icon={Image02Icon} size={19} />Медиа</StaffNavigationLink>
    <StaffNavigationLink to="/tierlists" onNavigate={onNavigate}><HugeiconsIcon icon={RankingIcon} size={19} />Тирлисты</StaffNavigationLink>
    {manager && <StaffNavigationLink to="/calendar" onNavigate={onNavigate}><HugeiconsIcon icon={Calendar03Icon} size={19} />Календарь</StaffNavigationLink>}
    {manager && <StaffNavigationLink to="/players" onNavigate={onNavigate}><HugeiconsIcon icon={UserGroupIcon} size={19} />Игроки и роли</StaffNavigationLink>}
    {manager && <StaffNavigationLink to="/tags" onNavigate={onNavigate}><HugeiconsIcon icon={Tag01Icon} size={19} />Теги и связи</StaffNavigationLink>}
    {manager && <StaffNavigationLink to="/assistance" onNavigate={onNavigate}><HugeiconsIcon icon={HelpCircleIcon} size={19} />Помощь</StaffNavigationLink>}
    {manager && <StaffNavigationLink to="/wishes" onNavigate={onNavigate}><HugeiconsIcon icon={SparklesIcon} size={19} />Молитвы</StaffNavigationLink>}
    {manager && <StaffNavigationLink to="/settings" onNavigate={onNavigate}><HugeiconsIcon icon={Settings02Icon} size={19} />Настройки</StaffNavigationLink>}
    {manager && <StaffNavigationLink to="/audit" onNavigate={onNavigate}><HugeiconsIcon icon={Audit01Icon} size={19} />Журнал действий</StaffNavigationLink>}
    <StaffNavigationLink to="/account/security" onNavigate={onNavigate}><HugeiconsIcon icon={UserCircleIcon} size={19} />Мой аккаунт</StaffNavigationLink>
    {owner && <StaffNavigationLink to="/accounts" onNavigate={onNavigate}><HugeiconsIcon icon={UserGroupIcon} size={19} />Рабочие аккаунты</StaffNavigationLink>}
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
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuDialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const main = document.getElementById('main');
    const previousOverflow = document.body.style.overflow;
    const previousInert = main?.inert ?? false;
    document.body.style.overflow = 'hidden';
    if (main) main.inert = true;
    menuDialogRef.current?.querySelector<HTMLElement>('a[href]')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(menuDialogRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? []).filter(element => !element.hidden);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      if (main) main.inert = previousInert;
      document.removeEventListener('keydown', onKeyDown);
      menuButtonRef.current?.focus({ preventScroll: true });
    };
  }, [menuOpen]);
  return <div className="staff-app-shell">
    <a className="skip-link" href="#main">К содержимому</a>
    <aside className="staff-sidebar">
      <div className="staff-sidebar-brand"><BrandLink showName name="Murrlestia" /><span>Staff</span></div>
      <nav className="staff-navigation" aria-label="Панель команды"><span className="staff-nav-caption">Рабочая область</span><StaffNavigationLinks manager={manager} owner={owner} /></nav>
      <div className="staff-sidebar-bottom">{publicSite && <a className="staff-public-link" href={publicSite}><HugeiconsIcon icon={SquareArrowLeft01Icon} size={18} />Публичный сайт</a>}<div className="staff-user-card"><span className="staff-user-avatar">{session.account.displayName.slice(0, 1).toUpperCase() || 'M'}</span><div><strong>{session.account.displayName}</strong><span>{STAFF_ROLE_LABELS[session.account.role]}</span></div><button type="button" aria-label="Выйти" onClick={onLogout}><HugeiconsIcon icon={Logout03Icon} size={18} /></button></div></div>
    </aside>
    <header className="staff-mobile-header"><div className="staff-sidebar-brand"><BrandLink showName name="Murrlestia" /><span>Staff</span></div><button ref={menuButtonRef} type="button" aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={menuOpen} aria-controls="staff-mobile-navigation" aria-haspopup="dialog" onClick={() => setMenuOpen(open => !open)}><HugeiconsIcon icon={menuOpen ? Cancel01Icon : Menu01Icon} size={20} /></button><button type="button" aria-label="Выйти" onClick={onLogout}><HugeiconsIcon icon={Logout03Icon} size={19} /></button></header>
    {menuOpen && <><button type="button" className="staff-mobile-menu-backdrop" aria-label="Закрыть меню" onClick={() => setMenuOpen(false)} /><div ref={menuDialogRef} className="staff-mobile-navigation" role="dialog" aria-modal="true" aria-label="Меню панели"><nav id="staff-mobile-navigation" className="staff-mobile-navigation-links" aria-label="Все разделы панели"><span className="staff-nav-caption">Рабочая область</span><StaffNavigationLinks manager={manager} owner={owner} onNavigate={() => setMenuOpen(false)} />{publicSite && <a className="staff-public-link" href={publicSite}><HugeiconsIcon icon={SquareArrowLeft01Icon} size={18} />Публичный сайт</a>}</nav></div></>}
    <main id="main" className="staff-main">{children}</main>
  </div>;
}

export function StaffApp() {
  const location = useLocation();
  const [session, setSession] = useState<StaffSession | null>(null);
  const [loadError, setLoadError] = useState('');
  const pending = useRef<Promise<StaffSession> | null>(null);
  const load = useCallback(async () => {
    if (pending.current) return;
    setLoadError('');
    try {
      pending.current = getStaffSession();
      setSession(await pending.current);
    } catch (reason) {
      setLoadError(reason instanceof Error ? reason.message : 'Не удалось проверить сессию');
    } finally { pending.current = null; }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (session && !session.authenticated) {
      document.title = 'Murrlestia Staff — вход';
      return;
    }
    const isManager = Boolean(session?.authenticated && session.permissions.includes('panel:manage'));
    const isOwner = Boolean(session?.authenticated && session.account.role === 'OWNER');
    const path = location.pathname;
    const sections: [string, string, boolean][] = [
      ['/account/security', 'мой аккаунт', true],
      ['/accounts', 'рабочие аккаунты', isOwner],
      ['/news', 'новости', true],
      ['/media', 'медиа', true],
      ['/tierlist', 'тирлисты', true],
      ['/calendar', 'стримы', isManager],
      ['/players', 'игроки', isManager],
      ['/characters', 'карточки персонажей', isManager],
      ['/positions', 'должности', isManager],
      ['/tags', 'теги', isManager],
      ['/affiliations', 'принадлежности', isManager],
      ['/assistance', 'помощь игрокам', isManager],
      ['/wishes', 'молитвы', isManager],
      ['/settings', 'настройки', isManager],
      ['/audit', 'журнал действий', isManager],
    ];
    let section: string;
    if (path === '/' || path === '/login') section = 'обзор сообщества';
    else section = sections.find(([prefix, , allowed]) => allowed && path.startsWith(prefix))?.[1] ?? 'страница не найдена';
    document.title = `Murrlestia Staff — ${section}`;
  }, [location.pathname, session]);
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
  return <MotionConfig reducedMotion="user"><StaffShell session={session} onLogout={logout}><StaffErrorBoundary pathname={location.pathname}><Routes>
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
  </Routes></StaffErrorBoundary></StaffShell></MotionConfig>;
}
