import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BirthdayCakeIcon,
  Calendar03Icon,
  Cancel01Icon,
  FilterIcon,
  FilterResetIcon,
  GameController01Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { repository } from '../data/repository';
import type { CalendarEvent, CalendarKind, PlayerSummary } from '../data/types';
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
  listCalendarGroups,
  periodBounds,
  shiftPeriod,
  type CalendarPeriod,
  todayISO,
  type CalendarLane,
  type CalendarSpan,
} from './calendarLayout';
import './calendar.css';

const gameAvatars: Record<string, string> = {
  'Genshin Impact': '/assets/games/genshin.webp',
  'Honkai: Star Rail': '/assets/games/hsr.webp',
  'Wuthering Waves': '/assets/games/wuwa.webp',
};

type FilterView = 'root' | 'game' | 'type';

const monthNames = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const weekdays = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

export function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const reduced = useReducedMotion();
  const [events, setEvents] = useState<CalendarEvent[]>();
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [failed, setFailed] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState(() => todayISO().slice(0, 7));
  const [menuView, setMenuView] = useState<FilterView>('root');
  const scroller = useRef<HTMLDivElement | null>(null);
  const dock = useRef<HTMLDivElement | null>(null);
  const filterButton = useRef<HTMLButtonElement | null>(null);
  const backButton = useRef<HTMLButtonElement | null>(null);
  const drag = useRef<{ pointerId: number; x: number; left: number; moved: boolean } | null>(null);
  const [frame, setFrame] = useState<{ start: string; end: string } | null>(null);
  const [detail, setDetail] = useState<{ id: string; top?: number; bottom?: number; left: number } | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);
  const detailSource = useRef<HTMLButtonElement | null>(null);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 960px)').matches);
  useEffect(() => { const media = window.matchMedia('(max-width: 960px)'); const update = () => setMobile(media.matches); media.addEventListener('change', update); return () => media.removeEventListener('change', update); }, []);
  const menuId = useId();
  const today = todayISO();

  const dateParam = params.get('date') ?? '';
  const anchor = isISODate(dateParam) ? dateParam : today;
  const games = useMemo(() => events ? collectCalendarGames(events) : [], [events]);
  const selectedGames = params.getAll('game').filter((value, index, all) => games.includes(value) && all.indexOf(value) === index);
  const selectedTypes = params.getAll('type').filter((value, index, all): value is CalendarKind => calendarKinds.includes(value as CalendarKind) && all.indexOf(value) === index);
  const explicitView = params.get('view');
  const view = explicitView === 'list' || explicitView === 'timeline' ? explicitView : mobile ? 'list' : 'timeline';
  const periodParam = params.get('period');
  const period: CalendarPeriod = periodParam === 'day' || periodParam === 'month' ? periodParam : 'week';
  const range = periodBounds(anchor, period);
  const bounds = useMemo(() => events ? calendarBounds(events, anchor, selectedGames, selectedTypes) : null, [events, anchor, params, games]);
  const layout = useMemo(() => events && bounds ? layoutCalendar(events, { ...bounds, game: selectedGames, type: selectedTypes }) : null, [events, bounds, params, games]);
  const groups = events ? listCalendarGroups(events, range.start, range.end, selectedGames, selectedTypes) : null;
  const unfiltered = events ? listCalendarGroups(events, range.start, range.end) : null;
  const hasItems = (group: typeof groups) => !!group && !!(group.ongoing.length + group.upcoming.length + group.birthdays.length);
  const birthdayDays = useMemo(() => {
    const birthdays = layout?.lanes.find(lane => lane.id === 'birthdays');
    return new Set(birthdays?.spans.map(span => span.startIndex));
  }, [layout]);
  const away = frame !== null && (today < frame.start || today > frame.end);

  useEffect(() => { document.title = 'Календарь — Paimon'; }, []);
  useEffect(() => {
    let active = true;
    repository.listCalendarEvents().then(
      value => { if (active) setEvents(value); },
      () => { if (active) setFailed(true); },
    );
    repository.listPlayers().then(value => { if (active) setPlayers(value); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node || !bounds) return;
    placeDate(node, anchor);
    rememberFrame(node, setFrame);
  }, [anchor, bounds, view]);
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
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [pickerOpen]);
  useEffect(() => {
    if (!detail || !events) return;
    const current = events.find(event => event.id === detail.id);
    if (!current || !calendarEventMatches(current, selectedGames, selectedTypes)) setDetail(null);
  }, [detail, events, params, games]);
  useEffect(() => {
    if (!detail) return;
    detailRef.current?.querySelector<HTMLButtonElement>('.calendar-popover-close')?.focus();
    const close = (event: PointerEvent) => {
      const target = event.target as Node;
      if (detailRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('.calendar-bar, .calendar-list-row')) return;
      setDetail(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setDetail(null);
      detailSource.current?.focus();
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [detail]);

  function write(key: string, value: string) {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: true });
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
      next.delete('game');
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

  function openDetail(event: CalendarEvent, source: HTMLButtonElement) {
    detailSource.current = source;
    const rect = source.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 24);
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - width - 12);
    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < 220 && rect.top > spaceBelow) setDetail({ id: event.id, bottom: window.innerHeight - rect.top + 8, left });
    else setDetail({ id: event.id, top: rect.bottom + 8, left });
    setFiltersOpen(false);
  }

  function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const node = scroller.current;
    if (!state || event.pointerId !== state.pointerId) return;
    drag.current = null;
    node?.classList.remove('is-dragging');
    if (!state.moved) return;
    const blockClick = (click: MouseEvent) => {
      click.preventDefault();
      click.stopPropagation();
      window.removeEventListener('click', blockClick, true);
    };
    window.addEventListener('click', blockClick, true);
  }

  return (
    <main id="main" className="calendar-page">
      <h1 className="sr-only">Календарь</h1>
      {failed ? <p className="calendar-message" role="alert">Не удалось загрузить календарь.</p> : null}
      {!failed && !layout ? <p className="calendar-message">Загрузка…</p> : null}

      {view === 'list' && groups ? (
        <section className="calendar-list" aria-label="Список событий">
          <div className="calendar-list-controls">
            <div className="calendar-period" aria-label="Период">
              {(['day', 'week', 'month'] as const).map(value => <button key={value} type="button" aria-pressed={period === value} onClick={() => write('period', value)}>{value === 'day' ? 'День' : value === 'week' ? 'Неделя' : 'Месяц'}</button>)}
            </div>
            <div className="calendar-list-navigation">
              <button type="button" aria-label="Предыдущий период" onClick={() => move(shiftPeriod(anchor, period, -1))}><HugeiconsIcon icon={ArrowLeft01Icon} size={18} /></button>
              <span>{formatCalendarRange(range.start, range.end)}</span>
              <button type="button" aria-label="Следующий период" onClick={() => move(shiftPeriod(anchor, period, 1))}><HugeiconsIcon icon={ArrowRight01Icon} size={18} /></button>
              <button type="button" onClick={() => move(today)}>Сегодня</button>
            </div>
          </div>
          {([['Сейчас идут', groups.ongoing], ['Начинаются', groups.upcoming], ['Дни рождения', groups.birthdays]] as const).map(([label, items]) => items.length ? (
            <section className="calendar-list-group" key={label}><h2>{label}</h2>
              {items.map(event => <button type="button" className="calendar-list-row" data-kind={event.kind} key={event.id} aria-expanded={detail?.id === event.id} onClick={e => openDetail(event, e.currentTarget)}>
                {event.image ? <img className="calendar-list-image" src={event.image} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true; }} /> : null}
                <span className="calendar-list-copy"><strong>{event.title}</strong><span>{[event.game, calendarKindLabel[event.kind]].filter(Boolean).join(' · ')}</span></span>
                <span className="calendar-list-date">{listDateLabel(event, label === 'Сейчас идут', today, range.start)}</span>
              </button>)}
            </section>
          ) : null)}
          {!hasItems(groups) ? <div className="calendar-empty"><p>{hasItems(unfiltered) ? 'По выбранным фильтрам событий нет.' : 'В этом периоде событий нет.'}</p>{hasItems(unfiltered) ? <button type="button" onClick={resetFilters}>Сбросить фильтры</button> : <button type="button" onClick={() => move(shiftPeriod(anchor, period, 1))}>Следующий период</button>}</div> : null}
        </section>
      ) : null}
      {layout && view === 'timeline' ? (
        <div
          className="calendar-scroll"
          ref={scroller}
          tabIndex={0}
          aria-label="Лента календаря"
          onScroll={event => {
            rememberFrame(event.currentTarget, setFrame);
            setDetail(current => current ? null : current);
          }}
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
            {layout.dates.map((date, index) => date === today ? <div key="today-mark" className="calendar-mark is-today" style={markStyle(index)} /> : null)}
            {layout.dates.map((date, index) => {
              const label = calendarColumnLabel(date);
              const hasBirthday = birthdayDays.has(index);
              return (
                <div
                  key={date}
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
          {filtersOpen ? (
            <motion.div
              id={menuId}
              key={menuView}
              className="calendar-menu surface-panel"
              role="dialog"
              aria-label="Фильтры календаря"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: 6 }}
              transition={reduced ? { duration: 0 } : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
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
                  {selectedGames.length || selectedTypes.length ? (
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
        <motion.div layout className="calendar-pill island">
          <AnimatePresence initial={false}>
            {view === 'timeline' && away ? (
              <motion.button
                key="return"
                type="button"
                className="calendar-return"
                layout
                initial={reduced ? false : { opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={reduced ? undefined : { opacity: 0, width: 0 }}
                transition={reduced ? { duration: 0 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                aria-label="Вернуться к сегодняшнему дню"
                onClick={() => move(today)}
              >
                <span>Сегодня</span>
              </motion.button>
            ) : null}
          </AnimatePresence>
          <div className="calendar-view-switch" aria-label="Вид календаря">
            <button type="button" aria-pressed={view === 'list'} onClick={() => write('view', 'list')}>Список</button>
            <button type="button" aria-pressed={view === 'timeline'} onClick={() => write('view', 'timeline')}>Шкала</button>
          </div>
          <button
            type="button"
            className={'calendar-jump' + (pickerOpen ? ' is-open' : '')}
            aria-expanded={pickerOpen}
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
          {pickerOpen && bounds ? (
            <DatePicker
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
          <button
            type="button"
            ref={filterButton}
            className={'calendar-filter' + (selectedGames.length || selectedTypes.length ? ' has-filter' : '') + (filtersOpen ? ' is-open' : '')}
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
        </motion.div>
      </div>

      {detail && events ? <EventPopover event={events.find(item => item.id === detail.id) ?? null} style={detail} panelRef={detailRef} onClose={() => { setDetail(null); detailSource.current?.focus(); }} /> : null}
    </main>
  );
}

function DatePicker({ month, anchor, today, start, end, onMonth, onPick }: {
  month: string;
  anchor: string;
  today: string;
  start: string;
  end: string;
  onMonth: (month: string) => void;
  onPick: (date: string) => void;
}) {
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
    <div className="calendar-picker surface-panel" role="dialog" aria-label="Выбор даты">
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
    </div>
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

function GameMark({ name }: { name: string }) {
  const src = gameAvatars[name];
  if (name === 'Zenless Zone Zero') return <span className="calendar-menu-avatar calendar-zzz-mark" aria-hidden="true">ZZZ</span>;
  if (!src) return <HugeiconsIcon icon={GameController01Icon} size={15} className="calendar-menu-icon" aria-hidden="true" />;
  return <span className="calendar-menu-avatar" aria-hidden="true"><img src={src} alt="" /></span>;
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
  return (
    <button
      type="button"
      className="calendar-bar"
      style={{ gridColumn: `${span.startIndex + 1} / ${span.endIndex + 2}` }}
      data-kind={event.kind}
      aria-label={[event.title, calendarKindLabel[event.kind], event.game, formatCalendarRange(event.start, event.end)].filter(Boolean).join(', ')}
      aria-expanded={opened}
      onClick={source => onOpen(event, source.currentTarget)}
    >
      {person ? <PersonFace name={event.title} src={avatar} /> : null}
      <span className="calendar-bar-copy">
        <span className="calendar-bar-title">{event.title}</span>
        {!person && span.startIndex < span.endIndex ? (
          <span className="calendar-cycle">{calendarKindLabel[event.kind]}{event.cycle ? ' · Цикл' : ''}</span>
        ) : null}
      </span>
    </button>
  );
}

function EventPopover({ event, style, panelRef, onClose }: {
  event: CalendarEvent | null;
  style: { top?: number; bottom?: number; left: number };
  panelRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  if (!event) return null;
  const birthday = birthdayHref(event);
  return (
    <article
      ref={panelRef}
      className="calendar-popover surface-panel"
      style={{ top: style.top, bottom: style.bottom, left: style.left }}
      role="dialog"
      aria-labelledby="calendar-popover-title"
    >
      <div className="calendar-popover-head">
        <span className="calendar-swatch" data-kind={event.kind} />
        <span>{calendarKindLabel[event.kind]}</span>
        {event.cycle ? <span className="calendar-cycle">Цикл</span> : null}
        <button type="button" className="calendar-popover-close" aria-label="Закрыть" onClick={onClose}>
          <HugeiconsIcon icon={Cancel01Icon} size={16} aria-hidden="true" />
        </button>
      </div>
      {event.image ? <img className="calendar-popover-image" src={event.image} alt="" onError={e => { e.currentTarget.hidden = true; }} /> : null}
      <h2 id="calendar-popover-title">{event.title}</h2>
      <p className="calendar-popover-meta">{[event.game, formatCalendarRange(event.start, event.end)].filter(Boolean).join(' · ')}</p>
      {event.description ? <p>{event.description}</p> : null}
      {birthday?.internal ? <Link to={birthday.href}>Профиль игрока</Link> : null}
      {birthday && !birthday.internal ? <a href={birthday.href}>На действующем сайте</a> : null}
    </article>
  );
}

function PersonFace({ name, src }: { name: string; src?: string }) {
  return (
    <span className="calendar-avatar" aria-hidden="true">
      {src ? <img src={src} alt="" /> : <span>{name.slice(0, 1)}</span>}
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
  if (event.href) return { href: event.href, internal: false };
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

function readFrame(node: HTMLElement): { start: string; end: string } | null {
  const columns = [...node.querySelectorAll<HTMLElement>('.calendar-date')];
  if (columns.length === 0) return null;
  const view = node.getBoundingClientRect();
  const shown = columns.filter(column => {
    const rect = column.getBoundingClientRect();
    return rect.right > view.left + 1 && rect.left < view.right - 1;
  });
  const start = shown[0]?.dataset.date;
  const end = shown.at(-1)?.dataset.date;
  return start && end ? { start, end } : null;
}

function rememberFrame(node: HTMLElement, update: (value: { start: string; end: string } | ((current: { start: string; end: string } | null) => { start: string; end: string } | null)) => void) {
  const next = readFrame(node);
  if (!next) return;
  update(current => current?.start === next.start && current.end === next.end ? current : next);
}

function markStyle(index: number): CSSProperties {
  return {
    left: `calc(${index} * 100% / var(--days))`,
    width: 'calc(100% / var(--days))',
  };
}

function listDateLabel(event: CalendarEvent, ongoing: boolean, today: string, periodStart: string): string {
  const date = ongoing ? event.end : event.start;
  const prefix = ongoing ? 'До ' : event.kind.includes('birthday') ? '' : 'С ';
  let relative = '';
  if (periodStart === today) {
    if (date === today) relative = ongoing ? ' · заканчивается сегодня' : ' · сегодня';
    else if (date === addDays(today, 1)) relative = ongoing ? ' · заканчивается завтра' : ' · завтра';
  }
  return prefix + formatCalendarDate(date) + relative;
}
