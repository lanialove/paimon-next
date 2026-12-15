import { createElement, lazy, Suspense, useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { BrandLink } from '../components/BrandLink';
import { safeMatchMedia } from '../utils/safe';
import { Link, NavLink, useLocation } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Calendar03Icon, Cancel01Icon, Home01Icon, Image02Icon, Menu01Icon, Search01Icon, UserCircleIcon } from '@hugeicons/core-free-icons';
import { accountEntry, accountLoginHref, adminEntry, galleryEntry, groups, helpEntry, navHref, utilityEntries, type NavEntry } from './navigation';
import { loadSiteSearch, prefetchRoute, prefetchSearch } from './prefetch';
import { useAccountSession } from '../data/accountSession';
import { CONTROL_SPRING, NAV_SPRING, popoverMotion, tapMotion } from '../components/siteMotion';
import avatar from '../assets/paimon-avatar.webp';

const SiteSearch = lazy(() => loadSiteSearch().then(m => ({ default: m.SiteSearch })));

function AccountAvatar({ url, lowPriority = false }: { url?: string | null; lowPriority?: boolean }) {
  const reduced = useReducedMotion();
  const [source, setSource] = useState(url || avatar);
  useEffect(() => { setSource(url || avatar); }, [url]);
  return <motion.img className="account-avatar" src={source} alt="" width={192} height={192} decoding="async"
    fetchPriority={lowPriority ? 'low' : undefined} onError={() => setSource(avatar)}
    whileHover={reduced ? undefined : { scale: 1.06 }}
    whileTap={reduced ? undefined : { scale: 0.95 }}
    transition={CONTROL_SPRING} />;
}

type OpenNavMenu = { label: string; source: 'hover' | 'press' };

export function Destination({entry, children, className, onClick}: {entry:NavEntry; children:ReactNode; className?:string; onClick?:()=>void}) {
  const href = navHref(entry);
  if (!href) return null;
  return entry.internal ? <NavLink to={href} className={className} onClick={onClick}
    onPointerEnter={() => prefetchRoute(href)} onFocus={() => prefetchRoute(href)}>{children}</NavLink> :
    <a href={href} className={className} onClick={onClick}>{children}</a>;
}

function UtilityIcon({ entry, active }: { entry: NavEntry; active: boolean }) {
  const maskId = useId();
  if (!active) return <HugeiconsIcon icon={entry.icon} size={17} aria-hidden="true" />;

  const [[shape, shapeProps], ...marks] = entry.icon;
  return <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
    <mask id={maskId}>
      <rect width="24" height="24" fill="white" />
      {marks.map(([tag, props]) => createElement(tag, { ...props, stroke: 'black', fill: 'none' }))}
    </mask>
    {createElement(shape, { ...shapeProps, fill: 'currentColor', mask: `url(#${maskId})` })}
  </svg>;
}

export function Header({search, openSearch, closeSearch}: { search:boolean; openSearch:()=>void; closeSearch:(restoreFocus?: boolean)=>void }) {
  const { pathname, search: locationSearch, hash } = useLocation();
  const { session } = useAccountSession();
  const accountDestination = {
    ...accountEntry,
    href: accountLoginHref(pathname, locationSearch, hash),
    label: session?.authenticated ? 'Личный кабинет' : accountEntry.label,
  };
  const reduced = useReducedMotion();
  const popoverBaseId = useId();
  const drawerId = useId();
  const [menu, setMenu] = useState<OpenNavMenu | null>(null);
  const [hovered, setHovered] = useState('');
  const [focused, setFocused] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [scrolled, setScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY > 8);
  const root = useRef<HTMLElement>(null);
  const hoverClose = useRef<number | undefined>(undefined);
  const searchTrigger = useRef<HTMLButtonElement | null>(null);
  const gallery = pathname.startsWith('/media');
  const calendar = pathname.startsWith('/calendar');
  const onHelpPage = pathname === helpEntry.href;
  const helpLabel = onHelpPage && <Link className="header-section-name" to={helpEntry.href} onClick={dismiss}>{helpEntry.label}</Link>;
  const activeGroup = groups.find(group => group.entries.some(link => link.internal && (pathname === link.href || pathname.startsWith(link.href + '/'))));
  const highlighted = focused || hovered || menu?.label || (gallery ? galleryEntry.label : activeGroup?.label);

  function navItem(label: string, hasMenu = false) {
    return {
      onPointerEnter: (event: ReactPointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        cancelHoverClose();
        setFocused('');
        setHovered(label);
        setMenu(hasMenu ? { label, source: 'hover' } : null);
      },
      onFocus: (event: FocusEvent) => {
        if (event.currentTarget.matches(':focus-visible')) setFocused(label);
      },
      onBlur: () => setFocused(''),
    };
  }

  function highlight(label: string) {
    return highlighted === label && <motion.span className="nav-highlight" aria-hidden="true"
      layoutId={reduced ? undefined : 'desktop-nav-highlight'}
      transition={reduced ? { duration: 0 } : NAV_SPRING} />;
  }

  function cancelHoverClose() { window.clearTimeout(hoverClose.current); }

  function leaveNav(event: ReactPointerEvent) {
    if (event.pointerType !== 'mouse') return;
    setHovered('');
    cancelHoverClose();
    hoverClose.current = window.setTimeout(() => {
      const focusInPopover = document.activeElement?.closest('.desktop-nav .nav-popover');
      setMenu(open => open?.source === 'hover' && !focusInPopover ? null : open);
    }, 160);
  }

  function dismiss() { cancelHoverClose(); setMenu(null); setDrawer(false); }
  function find(button: HTMLButtonElement) { searchTrigger.current = button; dismiss(); openSearch(); }
  function close(restoreFocus = true) { closeSearch(restoreFocus); if (!restoreFocus) return; requestAnimationFrame(() => {
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) return;
    const trigger = searchTrigger.current;
    if (trigger?.isConnected) trigger.focus();
    else document.querySelector<HTMLButtonElement>(safeMatchMedia('(max-width: 960px)')?.matches ? '.mobile-find' : '.utility-find')?.focus();
  }); }

  useEffect(() => { dismiss(); }, [pathname, search]);
  useEffect(() => { setHovered(''); setFocused(''); }, [search]);
  useEffect(() => {
    const syncScroll = () => setScrolled(window.scrollY > 8);
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, [pathname]);
  useEffect(() => {
    const outside = (e:PointerEvent) => { if (!root.current?.contains(e.target as Node)) dismiss(); };
    const escape = (e:KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const trigger = root.current?.querySelector<HTMLButtonElement>('.nav-link[aria-expanded="true"], .mobile-menu[aria-expanded="true"]');
      const panel = document.getElementById(trigger?.getAttribute('aria-controls') ?? '');
      if (panel?.contains(document.activeElement)) trigger?.focus();
      dismiss();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      cancelHoverClose();
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, []);

    const mediaNav = navItem(galleryEntry.label);
    return <header className="site-header" data-scrolled={scrolled || undefined} data-drawer={drawer || undefined} ref={root}>
    {search ? <Suspense fallback={<div className="site-search" role="search"><div className="search-field nav-glass" aria-busy="true" /></div>}><SiteSearch close={close} /></Suspense> : <>
      <div className="desktop-header">
        <div className="header-brand">
          <BrandLink />
          {helpLabel}
        </div>
        <nav aria-label="Основная навигация" className="desktop-nav header-pill" onPointerEnter={cancelHoverClose} onPointerLeave={leaveNav}>
          <Link className="nav-link" aria-current={gallery ? 'page' : undefined} to="/media"
            onPointerEnter={event => { mediaNav.onPointerEnter(event); prefetchRoute('/media'); }}
            onFocus={event => { mediaNav.onFocus(event); prefetchRoute('/media'); }}
            onBlur={mediaNav.onBlur}>
            {highlight(galleryEntry.label)}<span className="nav-label"><span>{galleryEntry.label}</span></span>
          </Link>
          {groups.map((entry, index) => {
            const popoverId = `${popoverBaseId}-${index}`;
            const open = menu?.label === entry.label;
            return <div className="nav-group" key={entry.label} onBlur={event => {
              if (!open || event.currentTarget.contains(event.relatedTarget)) return;
              if (menu.source === 'press' || !event.currentTarget.matches(':hover')) setMenu(null);
            }}>
              <button type="button" className="nav-link"
                data-current={activeGroup === entry ? '' : undefined}
                aria-expanded={open} aria-controls={popoverId} {...navItem(entry.label, true)} onClick={event => {
                  if (open && event.detail > 0 && hovered === entry.label) return;
                  setMenu(open ? null : { label: entry.label, source: 'press' });
                }}>
                {highlight(entry.label)}<span className="nav-label"><span>{entry.label}</span></span>
              </button>
              <AnimatePresence>
                {open && <div className="nav-popover-wrap">
                  <motion.div id={popoverId} className="nav-popover surface-panel" {...popoverMotion(reduced, -6)}>
                    {entry.entries.map(link => <Destination key={link.href} entry={link} className="nav-option" onClick={dismiss}>
                      <HugeiconsIcon icon={link.icon} size={20} aria-hidden="true" /><span>{link.label}<small>{link.description}</small></span>
                    </Destination>)}
                  </motion.div>
                </div>}
              </AnimatePresence>
            </div>;
          })}
        </nav>
        <div className="right-nav">
          <div className="header-actions header-pill">
            {[adminEntry, ...utilityEntries].map(link => <Destination key={link.href} entry={link} className="icon-button">
              <UtilityIcon entry={link} active={link.internal === true && (pathname === link.href || pathname.startsWith(link.href + '/'))} /><span className="sr-only">{link.label}</span><span aria-hidden="true" className="icon-tip">{link.label}</span>
            </Destination>)}
            <motion.button type="button" className="icon-button utility-find" aria-label="Поиск" onPointerEnter={prefetchSearch} onFocus={prefetchSearch} onClick={e=>find(e.currentTarget)} {...tapMotion(reduced)}>
              <HugeiconsIcon icon={Search01Icon} size={17} aria-hidden="true" />
              <span aria-hidden="true" className="icon-tip">Поиск</span>
            </motion.button>
          </div>
          <Destination entry={accountDestination} className="account-link">
            <AccountAvatar url={session?.authenticated ? session.user.avatarUrl : null} />
            <span className="sr-only">{accountDestination.label}</span>
            <span aria-hidden="true" className="icon-tip">{accountDestination.label}</span>
          </Destination>
        </div>
      </div>
      <motion.button type="button" className="mobile-menu header-pill" aria-label={drawer ? 'Закрыть меню' : 'Открыть меню'} aria-expanded={drawer} aria-controls={drawerId} onClick={()=>setDrawer(!drawer)} {...tapMotion(reduced)}>
        <HugeiconsIcon icon={drawer ? Cancel01Icon : Menu01Icon} size={20} aria-hidden="true" />
      </motion.button>
      {onHelpPage && (
        <div className="header-brand mobile-help-brand">
          <BrandLink />
          {helpLabel}
        </div>
      )}
      <AnimatePresence>
        {drawer && <motion.nav id={drawerId} className="mobile-drawer surface-panel" aria-label="Все разделы"
          {...popoverMotion(reduced, -8)}>
          <div className="mobile-drawer-top">
            <BrandLink onClick={dismiss} />
            <Destination entry={accountDestination} className="mobile-account" onClick={dismiss}>
              <AccountAvatar url={session?.authenticated ? session.user.avatarUrl : null} lowPriority />
              <span className="sr-only">{accountDestination.label}</span>
            </Destination>
          </div>
          <Destination entry={galleryEntry} onClick={dismiss}>Галерея</Destination>
          {groups.map(entry => <section key={entry.label}><h2>{entry.label}</h2>{entry.entries.map(link => <Destination key={link.href} entry={link} onClick={dismiss}>{link.label}</Destination>)}</section>)}
          <section><h2>Справка</h2>{[...utilityEntries, adminEntry].map(link => <Destination key={link.href} entry={link} onClick={dismiss}>{link.label}</Destination>)}</section>
        </motion.nav>}
      </AnimatePresence>
      <nav className="mobile-bar" aria-label="Быстрая навигация"><div className="mobile-tabs nav-glass">
        <Link to="/" aria-label="Главная" aria-current={pathname === '/' ? 'page' : undefined}><HugeiconsIcon icon={Home01Icon} size={20} aria-hidden="true" /></Link>
        <Link to="/media" aria-label="Галерея" aria-current={gallery ? 'page' : undefined} onPointerEnter={() => prefetchRoute('/media')} onFocus={() => prefetchRoute('/media')}><HugeiconsIcon icon={Image02Icon} size={20} aria-hidden="true" /></Link>
        <Link to="/characters" aria-label="Персонажи" aria-current={pathname.startsWith('/characters') ? 'page' : undefined} onPointerEnter={() => prefetchRoute('/characters')} onFocus={() => prefetchRoute('/characters')}><HugeiconsIcon icon={UserCircleIcon} size={20} aria-hidden="true" /></Link>
        <Link to="/calendar" aria-label="Календарь" aria-current={calendar ? 'page' : undefined} onPointerEnter={() => prefetchRoute('/calendar')} onFocus={() => prefetchRoute('/calendar')}><HugeiconsIcon icon={Calendar03Icon} size={20} aria-hidden="true" /></Link>
      </div><button type="button" aria-label="Поиск" className="mobile-find nav-glass" onPointerEnter={prefetchSearch} onFocus={prefetchSearch} onClick={e=>find(e.currentTarget)}><HugeiconsIcon icon={Search01Icon} size={20} aria-hidden="true" /></button></nav>
    </>}
  </header>;
}
