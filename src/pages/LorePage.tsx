import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { useLocation, useNavigate } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  ArrowUpDownIcon,
  ArrowUpRight01Icon,
  BookOpen01Icon,
  Calendar03Icon,
  GameController01Icon,
  Link01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import { safeExternalHref } from '../utils/safe';
import type { LoreGame, LorePage as LorePageData } from '../data/types';
import { measureCard } from '../components/measureCard';
import { Skeleton } from '../components/Skeleton';
import { StatusPill, type StatusPillNotice } from '../components/StatusPill';
import {
  CARD_VIEWPORT,
  CONTROL_SPRING,
  SITE_EASE,
  emptyStateReveal,
  popoverMotion,
  tapMotion,
} from '../components/siteMotion';
import {
  filterLore,
  formatLoreDay,
  groupLore,
  loreYears,
  parseLoreParams,
  type LoreOrder,
} from './loreTimeline';
import './lore.css';

type PopoverKind = 'chapter' | 'year' | null;

const ALL_TITLE = 'Лор сообщества';
const ALL_DESCRIPTION = 'Шуточная история игр глазами чата.';

const gameIcons: Record<string, string> = {
  genshin: '/assets/games/genshin.webp',
  hsr: '/assets/games/hsr.webp',
  zzz: '/assets/games/zzz.webp',
  community: '/assets/paimon-logo.svg',
};

function LoreGameMark({ gameKey, size = 18 }: { gameKey: string | null; size?: number }) {
  if (!gameKey) {
    return <HugeiconsIcon icon={BookOpen01Icon} size={size} className="lore-mark-icon" aria-hidden="true" />;
  }
  const src = gameIcons[gameKey];
  if (!src) {
    return <HugeiconsIcon icon={GameController01Icon} size={size} className="lore-mark-icon" aria-hidden="true" />;
  }
  const isCommunity = gameKey === 'community';
  return (
    <span
      className={'lore-mark-frame' + (isCommunity ? ' is-community' : '')}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img src={src} width={size} height={size} alt="" />
    </span>
  );
}

function handleMenuListKeyDown(event: ReactKeyboardEvent<HTMLElement>, onClose: () => void) {
  if (event.key === 'Tab') {
    onClose();
    return;
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
  if (!items.length) return;
  event.preventDefault();
  const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
  let nextIndex = 0;
  if (event.key === 'Home') nextIndex = 0;
  else if (event.key === 'End') nextIndex = items.length - 1;
  else if (event.key === 'ArrowDown') nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
  else nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
  items[nextIndex]?.focus();
}

function LoreSkeleton() {
  return (
    <div className="lore-loading" aria-busy="true" aria-label="Загружается летопись">
      <div className="lore-skeleton-intro" aria-hidden="true">
        <Skeleton width="min(26rem, 78%)" height="clamp(2.5rem, 6vw, 4.4rem)" />
        <Skeleton width="min(36rem, 92%)" height="1.1rem" />
        <Skeleton className="lore-lead-detail" width="min(26rem, 70%)" height="1.1rem" />
      </div>
      <div className="lore-dock-skeleton" aria-hidden="true">
        <Skeleton width="min(21rem, 100%)" height={48} shape="pill" />
      </div>
      <div className="lore-timeline lore-skeleton-timeline" aria-hidden="true">
        <div className="lore-month-group">
          <div className="lore-skeleton-label">
            <Skeleton width="45%" height="0.9rem" />
            <Skeleton width="80%" height="1.5rem" />
            <Skeleton className="lore-skeleton-month" width="8rem" height="1rem" />
          </div>
          <div className="lore-skeleton-cards">
            <Skeleton width="100%" height="11rem" shape="card" />
            <Skeleton width="100%" height="10.25rem" shape="card" />
            <Skeleton width="100%" height="11.5rem" shape="card" />
            <Skeleton width="100%" height="10.5rem" shape="card" />
          </div>
          <div className="lore-skeleton-rows">
            {[0, 1, 2, 3].map(row => (
              <div key={row} className="lore-skeleton-row">
                <Skeleton width="9rem" height="0.85rem" />
                <Skeleton width="min(15rem, 80%)" height="1.2rem" />
                <Skeleton width="100%" height="0.9rem" />
                <Skeleton width="72%" height="0.9rem" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LorePage() {
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  const [data, setData] = useState<LorePageData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [openPopover, setOpenPopover] = useState<PopoverKind>(null);
  const [highlightedSource, setHighlightedSource] = useState<number | null>(null);
  const [notice, setNotice] = useState<StatusPillNotice | null>(null);

  const dockRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const chapterTriggerRef = useRef<HTMLButtonElement>(null);
  const yearTriggerRef = useRef<HTMLButtonElement>(null);
  const lastPopoverRef = useRef<PopoverKind>(null);
  const copyRequest = useRef(0);
  const handledHashRef = useRef<string | null>(null);

  const chapterPopoverId = useId();
  const yearPopoverId = useId();

  const searchParams = useMemo(() => new URLSearchParams(search), [search]);
  const { game, order } = useMemo(
    () => parseLoreParams(searchParams, data?.games ?? []),
    [searchParams, data],
  );

  const gamesByKey = useMemo(() => {
    const map = new Map<string, LoreGame>();
    for (const item of data?.games ?? []) map.set(item.key, item);
    return map;
  }, [data]);

  const activeGame = game ? gamesByKey.get(game) ?? null : null;

  useEffect(() => {
    document.title = activeGame ? `${activeGame.title} — Paimon` : `${ALL_TITLE} — Paimon`;
  }, [activeGame]);

  useEffect(() => {
    let active = true;
    setFailed(false);
    repository.getLore().then(
      value => {
        if (active) setData(value);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => () => {
    copyRequest.current += 1;
  }, []);

  const updateParams = useCallback(
    (nextGame: string | null, nextOrder: LoreOrder, nextHash = hash) => {
      const next = new URLSearchParams();
      if (nextGame) next.set('game', nextGame);
      if (nextOrder === 'old') next.set('order', 'old');
      const query = next.toString();
      navigate({ search: query ? `?${query}` : '', hash: nextHash }, { replace: true });
    },
    [hash, navigate],
  );

  const visibleEntries = useMemo(
    () => filterLore(data?.entries ?? [], game),
    [data, game],
  );

  const yearGroups = useMemo(
    () => groupLore(visibleEntries, order),
    [visibleEntries, order],
  );

  const years = useMemo(
    () => loreYears(visibleEntries, order),
    [visibleEntries, order],
  );

  const hashSource = hash.startsWith('#') ? hash.slice(1) : '';
  const hashEntry = useMemo(() => {
    if (!data || !hashSource) return undefined;
    return data.entries.find(item => String(item.source) === hashSource);
  }, [data, hashSource]);

  useEffect(() => {
    handledHashRef.current = null;
  }, [hashSource]);

  useEffect(() => {
    if (!data || !hashSource || !hashEntry) return;
    if (game !== null && hashEntry.game !== game) {
      updateParams(null, order, hash);
      return;
    }
    if (handledHashRef.current === hashSource) return;

    const element = document.getElementById(hashSource);
    if (!element) return;
    handledHashRef.current = hashSource;
    element.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'center' });
    const frame = window.requestAnimationFrame(() => {
      element.focus({ preventScroll: true });
    });
    setHighlightedSource(hashEntry.source);
    const timer = window.setTimeout(() => {
      setHighlightedSource(current => (current === hashEntry.source ? null : current));
    }, 2200);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [data, game, hash, hashEntry, hashSource, order, reduced, updateParams]);

  const closePopover = useCallback((restoreFocus = false) => {
    const closing = lastPopoverRef.current;
    setOpenPopover(current => (current ? null : current));
    if (!restoreFocus) return;
    requestAnimationFrame(() => {
      if (closing === 'chapter') chapterTriggerRef.current?.focus({ preventScroll: true });
      else if (closing === 'year') yearTriggerRef.current?.focus({ preventScroll: true });
    });
  }, []);

  useEffect(() => {
    if (!openPopover) return;
    lastPopoverRef.current = openPopover;
    const frame = requestAnimationFrame(() => {
      const target = popoverRef.current?.querySelector<HTMLButtonElement>('button[aria-checked="true"]')
        ?? popoverRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)');
      target?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [openPopover]);

  useEffect(() => {
    if (!openPopover) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!dockRef.current?.contains(event.target as Node)) {
        closePopover(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector('[data-search-open]')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closePopover(true);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPopover, closePopover]);

  function chooseGame(nextGame: string | null) {
    closePopover(true);
    if (nextGame === game) return;
    updateParams(nextGame, order, '');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function toggleOrder() {
    closePopover(false);
    updateParams(game, order === 'new' ? 'old' : 'new', '');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function jumpToYear(year: string) {
    closePopover(false);
    const section = document.getElementById(`lore-year-${year}`);
    if (!section) return;
    section.focus({ preventScroll: true });
    section.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
  }

  async function copyEntryLink(source: number) {
    const request = ++copyRequest.current;
    const url = new URL(`/lore#${source}`, window.location.origin).href;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      if (request !== copyRequest.current) return;
      setNotice({ id: request, message: 'Ссылка скопирована', tone: 'success' });
    } catch {
      if (request !== copyRequest.current) return;
      setNotice({ id: request, message: 'Не удалось скопировать ссылку', tone: 'error' });
    }
  }

  const introTitle = activeGame ? activeGame.title : ALL_TITLE;

  return (
    <main id="main" className="lore-page">
      {!data && !failed && <LoreSkeleton />}

      {failed && !data && (
        <motion.div className="lore-state surface-panel" role="alert" {...emptyStateReveal(reduced)}>
          <h1>Не удалось загрузить летопись</h1>
          <p>Проверьте соединение и попробуйте загрузить записи ещё раз.</p>
          <motion.button
            type="button"
            className="button button-light"
            data-motion-control=""
            {...tapMotion(reduced)}
            onClick={() => setAttempt(count => count + 1)}
          >
            Повторить
          </motion.button>
        </motion.div>
      )}

      {data && (
        <>
          <header className="lore-intro">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeGame?.key ?? 'all'}
                initial={reduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: reduced ? 0 : 0.36, ease: SITE_EASE }}
              >
                <h1>{introTitle}</h1>
                <p className="lore-lead">
                  {activeGame?.description ?? ALL_DESCRIPTION}
                  {!activeGame && (
                    <span className="lore-lead-detail">
                      {' Сюжеты собраны из переписки, а команды, реклама, флуд и личные темы остались за страницами.'}
                    </span>
                  )}
                </p>
              </motion.div>
            </AnimatePresence>
          </header>

          <div className="lore-dock" ref={dockRef}>
            <AnimatePresence mode="wait">
              {openPopover === 'chapter' && (
                <motion.div
                  key="popover-chapter"
                  ref={popoverRef}
                  id={chapterPopoverId}
                  className="lore-popover lore-popover--chapter surface-panel"
                  {...popoverMotion(reduced, 8)}
                >
                  <div className="lore-popover-caption">Глава</div>
                  <div
                    role="menu"
                    aria-label="Выбор главы"
                    className="lore-popover-list"
                    onKeyDown={event => handleMenuListKeyDown(event, () => closePopover(true))}
                  >
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={game === null}
                      className={'lore-menu-row lore-chapter-row' + (game === null ? ' is-selected' : '')}
                      onClick={() => chooseGame(null)}
                    >
                      <LoreGameMark gameKey={null} size={22} />
                      <span className="lore-chapter-copy">
                        <span className="lore-chapter-title">Все игры</span>
                        <span className="lore-chapter-desc">Вся хронология</span>
                      </span>
                      <span className="lore-menu-value">{data.entries.length}</span>
                      {game === null && <HugeiconsIcon icon={Tick02Icon} size={16} className="lore-menu-tick" aria-hidden="true" />}
                    </button>
                    {data.games.map(item => {
                      const selected = game === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          role="menuitemradio"
                          aria-checked={selected}
                          className={'lore-menu-row lore-chapter-row' + (selected ? ' is-selected' : '')}
                          onClick={() => chooseGame(item.key)}
                        >
                          <LoreGameMark gameKey={item.key} size={22} />
                          <span className="lore-chapter-copy">
                            <span className="lore-chapter-title">{item.title}</span>
                            <span className="lore-chapter-desc">{item.description}</span>
                          </span>
                          <span className="lore-menu-value">{item.entryCount}</span>
                          {selected && <HugeiconsIcon icon={Tick02Icon} size={16} className="lore-menu-tick" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {openPopover === 'year' && (
                <motion.div
                  key="popover-year"
                  ref={popoverRef}
                  id={yearPopoverId}
                  className="lore-popover lore-popover--year surface-panel"
                  {...popoverMotion(reduced, 8)}
                >
                  <div className="lore-popover-caption">Перейти к году</div>
                  <div
                    role="menu"
                    aria-label="Перейти к году"
                    className="lore-popover-list"
                    onKeyDown={event => handleMenuListKeyDown(event, () => closePopover(true))}
                  >
                    {years.map(item => (
                      <button
                        key={item.year}
                        type="button"
                        role="menuitem"
                        className="lore-menu-row"
                        onClick={() => jumpToYear(item.year)}
                      >
                        <HugeiconsIcon icon={Calendar03Icon} size={16} className="lore-menu-icon" aria-hidden="true" />
                        <span className="lore-menu-label">{item.year}</span>
                        <span className="lore-menu-value">{item.count}</span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="lore-pill island" role="toolbar" aria-label="Управление хронологией">
              <motion.button
                ref={chapterTriggerRef}
                type="button"
                className={
                  'lore-dock-btn'
                  + (openPopover === 'chapter' ? ' is-open' : '')
                  + (game !== null ? ' has-filter' : '')
                }
                aria-expanded={openPopover === 'chapter'}
                aria-controls={chapterPopoverId}
                aria-haspopup="menu"
                onClick={() => setOpenPopover(current => (current === 'chapter' ? null : 'chapter'))}
                {...tapMotion(reduced)}
              >
                <LoreGameMark gameKey={activeGame?.key ?? null} size={18} />
                <span className="lore-dock-label">{activeGame ? activeGame.name : 'Все игры'}</span>
                <motion.span
                  className="lore-chevron"
                  animate={{ rotate: openPopover === 'chapter' ? 180 : 0 }}
                  transition={reduced ? { duration: 0 } : CONTROL_SPRING}
                  aria-hidden="true"
                >
                  <HugeiconsIcon icon={ArrowDown01Icon} size={15} aria-hidden="true" />
                </motion.span>
              </motion.button>

              <motion.button
                type="button"
                className="lore-dock-btn lore-dock-order"
                aria-pressed={order === 'old'}
                aria-label={order === 'new' ? 'Сначала новые' : 'С начала'}
                onClick={toggleOrder}
                {...tapMotion(reduced)}
              >
                <motion.span
                  className="lore-order-icon"
                  aria-hidden="true"
                  initial={false}
                  animate={{ rotate: !reduced && order === 'old' ? 180 : 0 }}
                  transition={reduced ? { duration: 0 } : CONTROL_SPRING}
                >
                  <HugeiconsIcon icon={ArrowUpDownIcon} size={16} />
                </motion.span>
                <span className="lore-dock-label lore-order-label">
                  {order === 'new' ? 'Сначала новые' : 'С начала'}
                </span>
              </motion.button>

              <motion.button
                ref={yearTriggerRef}
                type="button"
                className={'lore-dock-btn' + (openPopover === 'year' ? ' is-open' : '')}
                aria-expanded={openPopover === 'year'}
                aria-controls={yearPopoverId}
                aria-haspopup="menu"
                disabled={years.length === 0}
                onClick={() => setOpenPopover(current => (current === 'year' ? null : 'year'))}
                {...tapMotion(reduced, years.length === 0)}
              >
                <HugeiconsIcon icon={Calendar03Icon} size={16} aria-hidden="true" />
                <span className="lore-dock-label">Год</span>
                <motion.span
                  className="lore-chevron"
                  animate={{ rotate: openPopover === 'year' ? 180 : 0 }}
                  transition={reduced ? { duration: 0 } : CONTROL_SPRING}
                  aria-hidden="true"
                >
                  <HugeiconsIcon icon={ArrowDown01Icon} size={15} aria-hidden="true" />
                </motion.span>
              </motion.button>
            </div>
          </div>

          {yearGroups.length > 0 ? (
            <div className="lore-timeline">
              {yearGroups.map(yearGroup => (
                <section
                  key={yearGroup.year}
                  id={`lore-year-${yearGroup.year}`}
                  className="lore-year-section"
                  aria-labelledby={`lore-year-heading-${yearGroup.year}`}
                  tabIndex={-1}
                >
                  <h2 id={`lore-year-heading-${yearGroup.year}`} className="lore-year-heading">
                    {yearGroup.year}
                  </h2>
                  <div className="lore-year-track">
                    {yearGroup.months.map(monthGroup => (
                      <div key={monthGroup.key} className="lore-month-group">
                        <div className="lore-month-label">
                          <motion.div
                            className="lore-month-label-content"
                            initial={reduced || hashSource ? false : { opacity: 0.15, x: -20 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            viewport={{ once: true, amount: 0.06 }}
                            transition={{ duration: reduced ? 0 : 0.65, ease: SITE_EASE }}
                          >
                            <span className="lore-month-year" aria-hidden="true">{yearGroup.year}</span>
                            <span className="lore-month-name">{monthGroup.label}</span>
                          </motion.div>
                        </div>
                        <ol className="lore-entries">
                          {monthGroup.entries.map(entry => {
                            const gameInfo = gamesByKey.get(entry.game);
                            const gameName = gameInfo?.name ?? entry.game;
                            const isTarget = hashSource === String(entry.source);
                            const isHighlighted = highlightedSource === entry.source;
                            return (
                              <motion.li
                                key={entry.source}
                                className="lore-entry-item"
                                initial={reduced || isTarget ? false : { opacity: 0.08, y: 28 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={CARD_VIEWPORT}
                                transition={{ duration: reduced ? 0 : 0.64, ease: SITE_EASE }}
                              >
                                <article
                                  id={String(entry.source)}
                                  tabIndex={-1}
                                  ref={measureCard}
                                  className={'lore-card card-surface' + (isHighlighted ? ' is-highlighted' : '')}
                                >
                                  <div className="lore-card-head">
                                    <div className="lore-card-meta">
                                      <time dateTime={entry.date} className="lore-card-date">
                                        {formatLoreDay(entry.date)}
                                      </time>
                                      <span className="lore-card-game">
                                        <LoreGameMark gameKey={entry.game} size={20} />
                                        <span>{gameName}</span>
                                      </span>
                                    </div>
                                    <div className="lore-card-actions">
                                      {safeExternalHref(entry.sourceUrl) && (
                                        <motion.a
                                          className="lore-action"
                                          href={safeExternalHref(entry.sourceUrl)}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          aria-label={`Открыть исходное сообщение «${entry.title}»`}
                                          title="Исходное сообщение"
                                          {...tapMotion(reduced)}
                                        >
                                          <HugeiconsIcon icon={ArrowUpRight01Icon} size={18} aria-hidden="true" />
                                        </motion.a>
                                      )}
                                      <motion.button
                                        type="button"
                                        className="lore-action"
                                        aria-label={`Скопировать ссылку на запись «${entry.title}»`}
                                        title="Скопировать ссылку"
                                        onClick={() => copyEntryLink(entry.source)}
                                        {...tapMotion(reduced)}
                                      >
                                        <HugeiconsIcon icon={Link01Icon} size={18} aria-hidden="true" />
                                      </motion.button>
                                    </div>
                                  </div>
                                  <h3 className="lore-card-title">{entry.title}</h3>
                                  <p className="lore-card-text">{entry.text}</p>
                                </article>
                              </motion.li>
                            );
                          })}
                        </ol>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <motion.div className="lore-state surface-panel" {...emptyStateReveal(reduced)}>
              <p>В этой главе пока нет записей.</p>
              {game !== null && (
                <motion.button
                  type="button"
                  className="button button-light"
                  data-motion-control=""
                  {...tapMotion(reduced)}
                  onClick={() => chooseGame(null)}
                >
                  Все игры
                </motion.button>
              )}
            </motion.div>
          )}

        </>
      )}

      <StatusPill notice={notice} placement="lore" />
    </main>
  );
}
