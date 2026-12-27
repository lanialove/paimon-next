import { PageState } from '../components/PageState';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BirthdayCakeIcon,
  Calendar03Icon,
  FilterIcon,
  FilterResetIcon,
  GameController01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import { calendarStartGame, liveCalendarGames } from '../data/liveCalendar';
import type { CalendarEvent, CalendarKind, PlayerSummary } from '../data/types';
import { scheduleCalendarRefresh } from './calendarRefresh';
import { PublicAvatar } from '../components/PublicAvatar';
import { isExternalHref, safeExternalHref, safeMatchMedia } from '../utils/safe';
import { CalendarEventDialog } from './CalendarDetailDialog';
import { GameMark } from './CalendarGameMark';
import { CalendarConstellation } from './CalendarConstellation';
import { CalendarGamePicker } from './CalendarGamePicker';
import { CalendarListSections, CalendarVersionTile } from './CalendarList';
import { Skeleton } from '../components/Skeleton';
import {
  CONTROL_SPRING,
  NAV_SPRING,
  SITE_DURATION,
  SITE_EASE,
  emptyStateReveal,
  filterGridReveal,
  popoverMotion,
} from '../components/siteMotion';
import { activeBannerVersion, calendarBannerTitle, calendarListSections, readCalendarViewCookie, writeCalendarViewCookie } from './calendarListLayout';
import {
  addDays,
  calendarBounds,
  calendarColumnLabel,
  calendarEventMatches,
  calendarKindLabel,
  calendarKinds,
  collectCalendarGames,
  formatCalendarDate,
  formatCalendarRange,
  isISODate,
  layoutCalendar,
  todayISO,
  type CalendarLane,
  type CalendarSpan,
} from './calendarLayout';
import './calendar.css';

type FilterView = 'root' | 'game' | 'type';

const monthNames = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const weekdays = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

export function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const reduced = useReducedMotion();
  const [events, setEvents] = useState<CalendarEvent[]>();
  const [pendingGames, setPendingGames] = useState<string[]>([]);
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState(() => todayISO().slice(0, 7));
  const [menuView, setMenuView] = useState<FilterView>('root');
  const scroller = useRef<HTMLDivElement | null>(null);
  const todayColumn = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement | null>(null);
  const filterButton = useRef<HTMLButtonElement | null>(null);
  const pickerButton = useRef<HTMLButtonElement | null>(null);
  const backButton = useRef<HTMLButtonElement | null>(null);
  const drag = useRef<{ pointerId: number; x: number; left: number; moved: boolean } | null>(null);
  const [away, setAway] = useState(false);
  const [detailSelection, setDetailSelection] = useState<{ id: string; itemId?: string }>();
  const detailId = detailSelection?.id;
  const [jumpToBanners, setJumpToBanners] = useState(false);
  const detail = events?.find(event => event.id === detailId);
  const [now, setNow] = useState(Date.now);
  const [mobile, setMobile] = useState(() => safeMatchMedia('(max-width: 960px)')?.matches ?? false);
  const [savedView, setSavedView] = useState<'list' | 'timeline' | null>(() => readCalendarViewCookie());
  useEffect(() => {
    const media = safeMatchMedia('(max-width: 960px)');
    if (!media) return;
    const update = () => setMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const menuId = useId();
  const pickerId = useId();
  const today = todayISO(new Date(now));

  const dateParam = params.get('date') ?? '';
  const anchor = isISODate(dateParam) ? dateParam : today;
  const partial = pendingGames.length > 0;
  const games = useMemo(() => events ? collectCalendarGames(events, partial ? liveCalendarGames : []) : [], [events, partial]);
  const selectedGames = params.getAll('game').filter((value, index, all) => games.includes(value) && all.indexOf(value) === index);
  const selectedListGame = games.includes(params.get('game') ?? '') ? params.get('game') ?? '' : games[0] ?? '';
  const listGames = selectedListGame ? [selectedListGame] : [];
  const listReady = !pendingGames.includes(selectedListGame);
  const selectedTypes = params.getAll('type').filter((value, index, all): value is CalendarKind => calendarKinds.includes(value as CalendarKind) && all.indexOf(value) === index);
  const explicitView = params.get('view');
  const view: 'list' | 'timeline' = explicitView === 'list' || explicitView === 'timeline' ? explicitView : mobile ? 'list' : (savedView ?? 'timeline');
  // The timeline lays out all games together, so it waits for every schedule.
  const bounds = useMemo(() => events && !partial && view === 'timeline' ? calendarBounds(events, anchor, selectedGames, selectedTypes) : null, [events, partial, view, anchor, params, games]);
  const layout = useMemo(() => events && bounds ? layoutCalendar(events, { ...bounds, game: selectedGames, type: selectedTypes }) : null, [events, bounds, params, games]);
  const sections = events && listReady && view === 'list' ? calendarListSections(events, listGames, [], now) : [];
  const matchingEvents = events?.some(event => calendarEventMatches(event, listGames, [])) ?? false;
  const bannerVersion = events && listReady && view === 'list' ? activeBannerVersion(events, selectedListGame, now) : undefined;
  const birthdayDays = useMemo(() => {
    const birthdays = layout?.lanes.find(lane => lane.id === 'birthdays');
    return new Set(birthdays?.spans.map(span => span.startIndex));
  }, [layout]);

  useEffect(() => { document.title = 'Календарь — Paimon'; }, []);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  useEffect(() => {
    let active = true;
    let loading = false;
    let complete = false;
    const firstGame = view === 'list' ? calendarStartGame(params.get('game')) : undefined;
    const refresh = async () => {
      if (loading) return;
      loading = true;
      try {
        // The first load shows each part as it arrives; later refreshes swap the whole list at once.
        const value = await repository.listCalendarEvents(complete ? undefined : {
          firstGame,
          onProgress: progress => {
            if (!active || complete) return;
            setEvents(progress.events);
            setPendingGames(progress.pendingGames);
          },
        });
        complete = true;
        if (active) {
          setEvents(value);
          setPendingGames([]);
          setFailed(false);
        }
      } catch {
        if (active) {
          setEvents(undefined);
          setPendingGames([]);
          setFailed(true);
        }
      } finally {
        loading = false;
      }
    };
    setFailed(false);
    const stop = scheduleCalendarRefresh(refresh);
    return () => { active = false; stop(); };
  }, [attempt]);

  const needsPortraits = events?.some(event => event.playerSlug && !event.avatar);
  useEffect(() => {
    if (!needsPortraits) return;
    let active = true;
    repository.listPlayers().then(value => { if (active) setPlayers(value); }).catch(() => undefined);
    return () => { active = false; };
  }, [needsPortraits, attempt]);
  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node || !bounds) return;
    placeDate(node, anchor);
    // Artwork arriving later must not move a timeline the visitor has already scrolled.
  }, [anchor, bounds?.start, view, params]);
  useEffect(() => {
    const root = scroller.current;
    const column = todayColumn.current;
    if (!root || !bounds) return;
    if (!column) {
      setAway(true);
      return;
    }
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting), {
      root, rootMargin: '0px -1px',
    });
    observer.observe(column);
    return () => observer.disconnect();
  }, [bounds, today]);
  useEffect(() => {
    if (!filtersOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!dock.current?.contains(event.target as Node)) setFiltersOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      if (menuView !== 'root') setMenuView('root');
      else {
        setFiltersOpen(false);
        filterButton.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [filtersOpen, menuView]);
  useEffect(() => {
    if (filtersOpen && menuView !== 'root') requestAnimationFrame(() => backButton.current?.focus());
  }, [filtersOpen, menuView]);
  useEffect(() => {
    if (!pickerOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (!dock.current?.contains(event.target as Node)) setPickerOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setPickerOpen(false);
      pickerButton.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [pickerOpen]);
  useEffect(() => { setDetailSelection(undefined); }, [view, params]);
  useEffect(() => {
    if (!jumpToBanners) return;
    const target = document.getElementById('calendar-banners');
    if (!target) return;
    requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
      target.focus({ preventScroll: true });
    });
    setJumpToBanners(false);
  }, [jumpToBanners, sections, reduced]);

  function write(key: string, value: string) {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });
  }

  function chooseListGame(game: string) {
    setParams(current => {
      const next = new URLSearchParams(current);
      next.delete('game');
      next.set('game', game);
      return next;
    }, { replace: true });
  }

  function chooseView(nextView: 'list' | 'timeline') {
    if (!mobile) {
      writeCalendarViewCookie(nextView);
      setSavedView(nextView);
    }
    if (nextView === 'list') {
      setFiltersOpen(false);
      setPickerOpen(false);
    }
    write('view', nextView);
  }

  function move(nextAnchor: string) {
    const clamped = nextAnchor;
    const node = scroller.current;
    if (node) placeDate(node, clamped);
    write('date', clamped === today ? '' : clamped);
  }

  function toggleFilter(key: 'game' | 'type', value: string) {
    setParams(current => {
      const next = new URLSearchParams(current);
      const values = next.getAll(key);
      next.delete(key);
      for (const item of values.includes(value) ? values.filter(item => item !== value) : [...values, value]) next.append(key, item);
      return next;
    }, { replace: true });
  }

  function resetFilters() {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (view !== 'list') next.delete('game');
      next.delete('type');
      return next;
    }, { replace: true });
    setMenuView('root');
  }

  function startDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag.current = { pointerId: event.pointerId, x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
  }

  function moveDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const node = scroller.current;
    if (!state || !node || event.pointerId !== state.pointerId) return;
    const distance = event.clientX - state.x;
    if (!state.moved && Math.abs(distance) < 8) return;
    if (!state.moved) {
      state.moved = true;
      node.classList.add('is-dragging');
      try { node.setPointerCapture(event.pointerId); } catch { /* capture is optional */ }
    }
    node.scrollLeft = state.left - distance;
  }

  function openDetail(event: CalendarEvent, source: HTMLButtonElement, itemId?: string) {
    if (event.kind === 'character_birthday') return;
    source.focus({ preventScroll: true });
    setDetailSelection({ id: event.id, itemId });
    setFiltersOpen(false);
    setPickerOpen(false);
  }

  function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const node = scroller.current;
    if (!state || event.pointerId !== state.pointerId) return;
    drag.current = null;
    node?.classList.remove('is-dragging');
    if (!state.moved) return;
    const cleanup = () => {
      window.removeEventListener('click', blockClick, true);
      window.clearTimeout(timer);
    };
    const blockClick = (click: MouseEvent) => {
      click.preventDefault();
      click.stopPropagation();
      cleanup();
    };
    const timer = window.setTimeout(cleanup, 0);
    window.addEventListener('click', blockClick, true);
  }

  return (
    <main id="main" className="calendar-page" data-view={view}>
      <h1 className="sr-only">Игровые события</h1>
      {view === 'list' ? <CalendarConstellation game={selectedListGame} /> : null}
      {failed ? <PageState kind="error" heading="h2" onRetry={() => setAttempt(value => value + 1)} /> : null}
      {!failed && (!events || (partial && view === 'timeline')) ? <CalendarLoadingSkeleton view={view} /> : null}

      {view === 'list' && events ? (
        <section className="calendar-list" aria-label="Список игровых событий">
          <div className="calendar-list-controls">
            <div className="calendar-list-heading">
              <CalendarGamePicker games={games} selectedGame={selectedListGame} onSelect={chooseListGame} />
            </div>
          </div>
          {!listReady ? <CalendarListSkeleton /> : <>
            {selectedListGame ? <CalendarVersionTile key={`version:${selectedListGame}`} game={selectedListGame}
              date={today} bannerVersion={bannerVersion} events={events} onShowBanners={() => {
                if (selectedTypes.length && !selectedTypes.includes('banner')) write('type', '');
                setJumpToBanners(true);
              }} /> : null}
            <motion.div key={`sections:${selectedListGame}`} {...filterGridReveal(reduced)}>
              <CalendarListSections
                sections={sections}
                openedId={detailId}
                openedItemId={detailSelection?.itemId}
                onOpen={openDetail}
                portrait={event => portraitOf(event, players)}
              />
            </motion.div>
            {!sections.length ? <motion.div className="calendar-empty" {...emptyStateReveal(reduced)}><p>{matchingEvents ? 'Сейчас нет активных или будущих событий.' : 'Для этой игры событий нет.'}</p></motion.div> : null}
          </>}
        </section>
      ) : null}
      {layout && view === 'timeline' ? (
        <div
          className="calendar-scroll"
          ref={scroller}
          tabIndex={0}
          aria-label="Лента календаря"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <div className="calendar-grid" style={{
            '--days': layout.dates.length,
            '--lane-rows': layout.lanes.map(lane => {
              const headingHeight = lane.id === 'birthdays'
                ? 'var(--calendar-birthday-heading-height)'
                : 'var(--calendar-game-heading-height)';
              return `${headingHeight} repeat(${lane.trackCount}, var(--calendar-track-height))`;
            }).join(' '),
          } as CSSProperties}>
            {layout.dates.map((date, index) => {
              const label = calendarColumnLabel(date);
              const hasBirthday = birthdayDays.has(index);
              return (
                <div
                  key={date}
                  ref={date === today ? todayColumn : undefined}
                  className={'calendar-date' + (date === today ? ' is-today' : '')}
                  style={{ gridColumn: index + 1, gridRow: 1 }}
                  data-date={date}
                  aria-current={date === today ? 'date' : undefined}
                >
                  <span className="calendar-date-number" aria-hidden="true">
                    <span className="calendar-date-day">{label.day}</span>
                    {hasBirthday ? (
                      <span className="calendar-date-birthday" title="День рождения">
                        <HugeiconsIcon icon={BirthdayCakeIcon} size={15} aria-hidden="true" />
                      </span>
                    ) : null}
                  </span>
                  <span className="calendar-date-month" aria-hidden="true">{label.month}</span>
                  <span className="sr-only">
                    {formatCalendarDate(date, true)}{date === today ? ', сегодня' : ''}{hasBirthday ? ', есть дни рождения' : ''}
                  </span>
                </div>
              );
            })}
            <TimelineRows lanes={layout.lanes} players={players} openedId={detail?.id ?? ''} onOpen={openDetail} />
          </div>
        </div>
      ) : null}

      {view === 'timeline' && layout && layout.lanes.length === 0 ? <div className="calendar-timeline-empty calendar-empty"><p>{selectedGames.length || selectedTypes.length ? 'По выбранным фильтрам событий нет.' : 'Событий нет.'}</p>{selectedGames.length || selectedTypes.length ? <button type="button" onClick={resetFilters}>Сбросить фильтры</button> : null}</div> : null}
      <div className="calendar-dock" ref={dock}>
        <AnimatePresence>
          {view === 'timeline' && filtersOpen ? (
            <motion.div
              id={menuId}
              key={menuView}
              className="calendar-menu surface-panel"
              role="dialog"
              aria-label="Фильтры календаря"
              {...popoverMotion(reduced, 8)}
            >
              {menuView === 'root' ? (
                <>
                  <div className="calendar-menu-list">
                    <button type="button" className="calendar-menu-row" onClick={() => setMenuView('game')}>
                      <GameMark name={selectedGames[0] ?? ''} />
                      <span className="calendar-menu-label">Игра</span>
                      <span className={'calendar-menu-value' + (selectedGames.length ? ' is-set' : '')}>{selectedGames.length ? selectedGames.join(', ') : 'Все'}</span>
                      <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="calendar-menu-chevron" aria-hidden="true" />
                    </button>
                    <button type="button" className="calendar-menu-row" onClick={() => setMenuView('type')}>
                      <HugeiconsIcon icon={Calendar03Icon} size={15} className="calendar-menu-icon" aria-hidden="true" />
                      <span className="calendar-menu-label">Тип</span>
                      <span className={'calendar-menu-value' + (selectedTypes.length ? ' is-set' : '')}>{selectedTypes.length ? selectedTypes.map(kind => calendarKindLabel[kind]).join(', ') : 'Все'}</span>
                      <HugeiconsIcon icon={ArrowRight01Icon} size={14} className="calendar-menu-chevron" aria-hidden="true" />
                    </button>
                  </div>
                  {(selectedGames.length || selectedTypes.length) ? (
                    <button type="button" className="calendar-menu-row calendar-menu-reset" onClick={resetFilters}>
                      <HugeiconsIcon icon={FilterResetIcon} size={15} className="calendar-menu-icon" aria-hidden="true" />
                      <span className="calendar-menu-label">Сбросить</span>
                    </button>
                  ) : null}
                </>
              ) : (
                <>
                  <button type="button" className="calendar-menu-back" ref={backButton} onClick={() => setMenuView('root')}>
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={15} className="calendar-menu-icon" aria-hidden="true" />
                    {menuView === 'game' ? 'Игра' : 'Тип'}
                  </button>
                  <div className="calendar-menu-list">
                    {menuView === 'game' ? (
                      <>
                        <FilterChoice label="Все игры" selected={!selectedGames.length} onChoose={() => write('game', '')}>
                          <HugeiconsIcon icon={GameController01Icon} size={15} className="calendar-menu-icon" aria-hidden="true" />
                        </FilterChoice>
                        {games.map(name => (
                          <FilterChoice key={name} label={name} selected={selectedGames.includes(name)} onChoose={() => toggleFilter('game', name)}>
                            <GameMark name={name} />
                          </FilterChoice>
                        ))}
                      </>
                    ) : (
                      <>
                        <FilterChoice label="Все события" selected={!selectedTypes.length} onChoose={() => write('type', '')}>
                          <HugeiconsIcon icon={Calendar03Icon} size={15} className="calendar-menu-icon" aria-hidden="true" />
                        </FilterChoice>
                        {calendarKinds.map(kind => (
                          <FilterChoice key={kind} label={calendarKindLabel[kind]} selected={selectedTypes.includes(kind)} onChoose={() => toggleFilter('type', kind)}>
                            <span className="calendar-swatch" data-kind={kind} aria-hidden="true" />
                          </FilterChoice>
                        ))}
                      </>
                    )}
                  </div>
                </>
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>
        <motion.div layout={!reduced} transition={reduced ? { duration: 0 } : CONTROL_SPRING} className="calendar-pill">
          <AnimatePresence initial={false}>
            {view === 'timeline' && away ? (
              <motion.button
                key="return"
                type="button"
                className="calendar-return island"
                layout
                initial={reduced ? false : { opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={reduced ? undefined : { opacity: 0, width: 0 }}
                transition={reduced ? { duration: 0 } : { duration: SITE_DURATION.popover, ease: SITE_EASE }}
                aria-label="Вернуться к сегодняшнему дню"
                onClick={() => move(today)}
              >
                <span>Сегодня</span>
              </motion.button>
            ) : null}
          </AnimatePresence>
          <motion.div layout={!reduced} className="calendar-view-switch island" role="group" aria-label="Вид календаря">
            {(['list', 'timeline'] as const).map(option => <button key={option} type="button" aria-pressed={view === option} onClick={() => chooseView(option)}>
              {view === option && <motion.span className="calendar-view-highlight" layoutId={reduced ? undefined : 'calendar-view-highlight'} transition={reduced ? { duration: 0 } : NAV_SPRING} aria-hidden="true" />}
              <span>{option === 'list' ? 'Список' : 'Шкала'}</span>
            </button>)}
          </motion.div>
          {view === 'timeline' ? (
            <>
              <button
                type="button"
                ref={pickerButton}
                className={'calendar-jump island' + (pickerOpen ? ' is-open' : '')}
                aria-expanded={pickerOpen}
                aria-controls={pickerId}
                aria-label={`Перейти к дате, сейчас ${formatCalendarDate(anchor, true)}`}
                onClick={() => {
                  setPickerOpen(open => !open);
                  setPickerMonth(anchor.slice(0, 7));
                  setFiltersOpen(false);
                }}
              >
                <HugeiconsIcon icon={Calendar03Icon} size={18} aria-hidden="true" />
                <span>{formatCalendarDate(anchor)}</span>
              </button>
              <AnimatePresence>
                {pickerOpen && bounds ? (
                  <DatePicker
                    id={pickerId}
                    month={pickerMonth}
                    anchor={anchor}
                    today={today}
                    start="1900-01-01"
                    end="2100-12-31"
                    onMonth={setPickerMonth}
                    onPick={value => {
                      move(value);
                      setPickerOpen(false);
                    }}
                  />
                ) : null}
              </AnimatePresence>
              <button
                type="button"
                ref={filterButton}
                className={'calendar-filter island' + ((selectedGames.length || selectedTypes.length) ? ' has-filter' : '') + (filtersOpen ? ' is-open' : '')}
                aria-label="Фильтры"
                aria-expanded={filtersOpen}
                aria-controls={menuId}
                onClick={() => {
                  setFiltersOpen(open => !open);
                  setMenuView('root');
                  setPickerOpen(false);
                }}
              >
                <HugeiconsIcon icon={FilterIcon} size={20} aria-hidden="true" />
              </button>
            </>
          ) : null}
        </motion.div>
      </div>

      <AnimatePresence>
        {detail && <CalendarEventDialog key={detail.id} event={detail} itemId={detailSelection?.itemId} profile={birthdayHref(detail)}
          avatar={portraitOf(detail, players)} onClose={() => setDetailSelection(undefined)} />}
      </AnimatePresence>
    </main>
  );
}

function CalendarLoadingSkeleton({ view }: { view: 'list' | 'timeline' }) {
  if (view === 'list') {
    return (
      <section className="calendar-list" aria-busy="true" aria-label="Список игровых событий">
        <span className="sr-only" role="status">Загрузка…</span>
        <div className="calendar-list-controls" aria-hidden="true">
          <div className="calendar-game-picker">
            <Skeleton width="9.5rem" height="3rem" shape="pill" />
            <Skeleton width="10.5rem" height="3rem" shape="pill" />
            <Skeleton width="10rem" height="3rem" shape="pill" />
          </div>
        </div>
        <CalendarListSkeleton />
      </section>
    );
  }

  return (
    <div className="calendar-timeline-skeleton" aria-busy="true">
      <span className="sr-only" role="status">Загрузка…</span>
      <div className="calendar-timeline-skeleton-head" aria-hidden="true">
        {Array.from({ length: 7 }, (_, index) => (
          <Skeleton key={index} height="2.4rem" />
        ))}
      </div>
      <div className="calendar-timeline-skeleton-lanes" aria-hidden="true">
        <Skeleton width="68%" height="2.5rem" shape="pill" />
        <Skeleton width="46%" height="2.5rem" shape="pill" style={{ marginLeft: '18%' }} />
        <Skeleton width="58%" height="2.5rem" shape="pill" style={{ marginLeft: '8%' }} />
        <Skeleton width="38%" height="2.5rem" shape="pill" style={{ marginLeft: '32%' }} />
      </div>
    </div>
  );
}

function CalendarListSkeleton() {
  return <>
    <div className="calendar-versions" aria-hidden="true">
      <div className="calendar-version card-surface" data-has-art="true">
        <Skeleton fill shape="inherit" />
      </div>
    </div>
    <div className="calendar-card-section" aria-hidden="true">
      <Skeleton width="9rem" height="1.5rem" style={{ marginBottom: '.85rem' }} />
      <div className="calendar-wish-heroes card-surface">
        <div className="calendar-wish-hero"><Skeleton fill shape="inherit" /></div>
        <div className="calendar-wish-hero"><Skeleton fill shape="inherit" /></div>
      </div>
    </div>
    <div className="calendar-card-section" aria-hidden="true">
      <Skeleton width="7rem" height="1.5rem" style={{ marginBottom: '.85rem' }} />
      <ul className="calendar-card-grid calendar-activity-grid">
        {Array.from({ length: 3 }, (_, index) => (
          <li key={index}>
            <div className="calendar-card card-surface" data-layout="showcase">
              <Skeleton fill shape="inherit" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  </>;
}

function DatePicker({ id, month, anchor, today, start, end, onMonth, onPick }: {
  id: string;
  month: string;
  anchor: string;
  today: string;
  start: string;
  end: string;
  onMonth: (month: string) => void;
  onPick: (date: string) => void;
}) {
  const reduced = useReducedMotion();
  const [year, monthIndex] = month.split('-').map(Number);
  const first = `${month}-01`;
  const lead = (new Date(Date.UTC(year, monthIndex - 1, 1)).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, index) => addDays(first, index - lead));
  while (cells.length > 28 && cells.slice(-7).every(date => !date.startsWith(month))) cells.splice(-7, 7);
  const previous = addDays(first, -1).slice(0, 7);
  const next = addDays(first, 32).slice(0, 7);
  const canPrevious = previous >= start.slice(0, 7);
  const canNext = next <= end.slice(0, 7);
  return (
    <motion.div id={id} className="calendar-picker surface-panel" role="dialog" aria-label="Выбор даты" {...popoverMotion(reduced, 8)}>
      <div className="calendar-picker-head">
        <button type="button" aria-label="Предыдущий месяц" disabled={!canPrevious} onClick={() => onMonth(previous)}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={16} aria-hidden="true" />
        </button>
        <p>{monthNames[monthIndex - 1]} {year}</p>
        <button type="button" aria-label="Следующий месяц" disabled={!canNext} onClick={() => onMonth(next)}>
          <HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="calendar-picker-week">
        {weekdays.map(day => <span key={day}>{day}</span>)}
      </div>
      <div className="calendar-picker-grid">
        {cells.map(date => {
          if (!date.startsWith(month)) return <span key={date} />;
          const outside = date < start || date > end;
          return (
            <button
              key={date}
              type="button"
              disabled={outside}
              className={(date === anchor ? 'is-selected' : '') + (date === today ? ' is-today' : '')}
              onClick={() => onPick(date)}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>
    </motion.div>
  );
}

function FilterChoice({ label, selected, onChoose, children }: {
  label: string;
  selected: boolean;
  onChoose: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" aria-pressed={selected} className={'calendar-menu-row' + (selected ? ' is-selected' : '')} onClick={onChoose}>
      {children}
      <span className="calendar-menu-label">{label}</span>
      {selected ? <HugeiconsIcon icon={Tick02Icon} size={15} className="calendar-menu-tick" aria-hidden="true" /> : null}
    </button>
  );
}

function TimelineRows({ lanes, players, openedId, onOpen }: {
  lanes: CalendarLane[];
  players: PlayerSummary[];
  openedId: string;
  onOpen: (event: CalendarEvent, source: HTMLButtonElement) => void;
}) {
  let row = 2;
  return lanes.map(lane => {
    const headingRow = row;
    row += 1;
    const tracks = Array.from({ length: lane.trackCount }, (_, track) => {
      const trackRow = row;
      row += 1;
      return (
        <div key={lane.id + track} className="calendar-track" style={{ gridRow: trackRow }}>
          {lane.spans.filter(span => span.track === track).map(span => (
            <TimelineBar key={span.event.id} span={span} avatar={portraitOf(span.event, players)} opened={openedId === span.event.id} onOpen={onOpen} />
          ))}
        </div>
      );
    });
    return (
      <div key={lane.id} className="calendar-lane">
        <div className="calendar-lane-heading" data-game={lane.id === 'birthdays' ? undefined : lane.id} style={{ gridRow: headingRow }}>
          <h2>
            {lane.id === 'birthdays' ? <HugeiconsIcon icon={BirthdayCakeIcon} size={15} aria-hidden="true" /> : <GameMark name={lane.label} />}
            {lane.label}
          </h2>
        </div>
        {tracks}
      </div>
    );
  });
}

function TimelineBar({ span, avatar, opened, onOpen }: {
  span: CalendarSpan;
  avatar?: string;
  opened: boolean;
  onOpen: (event: CalendarEvent, source: HTMLButtonElement) => void;
}) {
  const { event } = span;
  const person = event.kind === 'player_birthday' || event.kind === 'character_birthday';
  if (event.kind === 'character_birthday') {
    const href = birthdayHref(event);
    const content = <><PersonFace name={event.title} src={avatar} /><span className="calendar-bar-copy"><span className="calendar-bar-title">{event.title}</span></span></>;
    const style = { gridColumn: `${span.startIndex + 1} / ${span.endIndex + 2}` };
    if (href?.internal) return <Link to={href.href} className="calendar-bar calendar-bar--static" style={style} data-kind={event.kind} aria-label={`${event.title}, открыть страницу`}>{content}</Link>;
    if (href) return <a href={href.href} target={isExternalHref(href.href) ? '_blank' : undefined} rel={isExternalHref(href.href) ? 'noopener noreferrer' : undefined} className="calendar-bar calendar-bar--static" style={style} data-kind={event.kind}>{content}</a>;
    return <div className="calendar-bar calendar-bar--static" style={style} data-kind={event.kind}>{content}</div>;
  }
  return (
    <button
      type="button"
      className="calendar-bar"
      style={{ gridColumn: `${span.startIndex + 1} / ${span.endIndex + 2}` }}
      data-kind={event.kind}
      aria-label={[calendarBannerTitle(event), calendarKindLabel[event.kind], event.game, formatCalendarRange(event.start, event.end)].filter(Boolean).join(', ')}
      aria-haspopup="dialog"
      aria-expanded={opened}
      onClick={source => onOpen(event, source.currentTarget)}
    >
      {person ? <PersonFace name={event.title} src={avatar} /> : null}
      <span className="calendar-bar-copy">
        <span className="calendar-bar-title">{calendarBannerTitle(event)}</span>
        {!person && span.startIndex < span.endIndex ? (
          <span className="calendar-cycle">{calendarKindLabel[event.kind]}{event.cycle ? <span className="calendar-cycle-label">Цикл</span> : null}</span>
        ) : null}
      </span>
    </button>
  );
}

function PersonFace({ name, src }: { name: string; src?: string }) {
  return (
    <span className="calendar-avatar" aria-hidden="true">
      <PublicAvatar src={src} alt="" width={40} height={40} loading="lazy" fallback={<span>{name.slice(0, 1)}</span>} />
    </span>
  );
}

function portraitOf(event: CalendarEvent, players: PlayerSummary[]): string | undefined {
  if (event.avatar) return event.avatar;
  if (!event.playerSlug) return undefined;
  return players.find(player => player.slug === event.playerSlug)?.avatar;
}

function birthdayHref(event: CalendarEvent): { href: string; internal: boolean } | null {
  if (event.kind !== 'player_birthday' && event.kind !== 'character_birthday') return null;
  if (event.playerSlug) return { href: '/users/' + event.playerSlug, internal: true };
  const safe = safeExternalHref(event.href);
  if (safe) return { href: safe, internal: safe.startsWith('/') };
  return null;
}

function placeDate(node: HTMLElement, date: string) {
  const column = node.querySelector<HTMLElement>(`[data-date="${date}"]`);
  if (!column) return;
  const columnBox = column.getBoundingClientRect();
  const left = columnBox.left - node.getBoundingClientRect().left + node.scrollLeft;
  const centered = left - (node.clientWidth - columnBox.width) / 2;
  const max = Math.max(0, node.scrollWidth - node.clientWidth);
  node.scrollLeft = Math.min(Math.max(0, centered), max);
}
