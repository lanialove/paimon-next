import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDownNarrowWideIcon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUpNarrowWideIcon,
  Calendar03Icon,
  Cancel01Icon,
  FilterIcon,
  FilterResetIcon,
  GameController01Icon,
  HashtagIcon,
  Image02Icon,
  Layers01Icon,
  LinkSquare02Icon,
  Search01Icon,
  Tick02Icon,
  UserStar01Icon,
  Video01Icon,
} from '@hugeicons/core-free-icons';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { SITE_DURATION, SITE_EASE } from '../components/siteMotion';
import {
  getAvailableCharacters,
  getEffectiveGames,
  getGameChoices,
  getLockedCharacterGames,
  type GalleryTaxonomy,
} from '../data/galleryCatalog';
import type { CatalogCharacter, MediaKind } from '../data/types';
import { addDays, formatCalendarDate, isISODate, todayISO } from './calendarLayout';

export type GalleryFilterSubmenu = 'root' | 'game' | 'character' | 'tag' | 'type' | 'date';
export type GalleryOpenPopover = 'sort' | 'date' | 'filter' | null;

const MONTH_NAMES = [
  'январь', 'февраль', 'март', 'апрель', 'май', 'июнь',
  'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь',
];
const SHORT_MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WEEKDAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

const GAME_ICONS: Record<string, string> = {
  genshin: '/assets/games/genshin.webp',
  hsr: '/assets/games/hsr.webp',
  zzz: '/assets/games/zzz.webp',
  wuthering_waves: '/assets/games/wuwa.webp',
};

const MEDIA_KINDS: Array<{ value: MediaKind; label: string; icon: typeof Image02Icon }> = [
  { value: 'photo', label: 'Фото', icon: Image02Icon },
  { value: 'video', label: 'Видео', icon: Video01Icon },
  { value: 'link', label: 'Ссылки', icon: LinkSquare02Icon },
];

export function formatGalleryDateChip(from: string, to: string): string {
  const validFrom = isISODate(from) ? from : '';
  const validTo = isISODate(to) ? to : '';
  if (!validFrom && !validTo) return 'Дата';
  if (validFrom && validTo) {
    if (validFrom === validTo) return shortDateLabel(validFrom);
    const [fy, fm, fd] = validFrom.split('-').map(Number);
    const [ty, tm, td] = validTo.split('-').map(Number);
    if (fy === ty && fm === tm) {
      return `${fd}–${td} ${SHORT_MONTHS[tm - 1]}`;
    }
    return `${shortDateLabel(validFrom)} – ${shortDateLabel(validTo)}`;
  }
  if (validFrom) return `с ${shortDateLabel(validFrom)}`;
  return `по ${shortDateLabel(validTo)}`;
}

export function formatGalleryDateSummary(from: string, to: string): string {
  const validFrom = isISODate(from) ? from : '';
  const validTo = isISODate(to) ? to : '';
  if (!validFrom && !validTo) return 'За всё время';
  if (validFrom && validTo) {
    if (validFrom === validTo) return formatCalendarDate(validFrom, true);
    return `${formatCalendarDate(validFrom)} — ${formatCalendarDate(validTo, true)}`;
  }
  if (validFrom) return `С ${formatCalendarDate(validFrom, true)}`;
  return `По ${formatCalendarDate(validTo, true)}`;
}

function shortDateLabel(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${SHORT_MONTHS[m - 1]}`;
}

function GameBadgeAvatar({ code, size = 28 }: { code: string; size?: number }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = GAME_ICONS[code];
  if (!src || failedSrc === src) {
    return (
      <span className="gallery-avatar gallery-avatar--icon" style={{ width: size, height: size }} aria-hidden="true">
        <HugeiconsIcon icon={GameController01Icon} size={Math.round(size * 0.58)} />
      </span>
    );
  }
  return (
    <span className="gallery-avatar" style={{ width: size, height: size }} aria-hidden="true">
      <SmoothImage
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        skeletonShape="circle"
        skeletonSurface="subtle"
        onError={() => setFailedSrc(src)}
      />
    </span>
  );
}

function CharacterAvatar({ character, size = 38 }: { character: CatalogCharacter; size?: number }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = character.image;
  const initial = Array.from(character.name.trim())[0]?.toLocaleUpperCase('ru') ?? '?';
  if (!src || failedSrc === src) {
    return (
      <span className="gallery-avatar gallery-avatar--fallback" style={{ width: size, height: size }} aria-hidden="true">
        <span>{initial}</span>
      </span>
    );
  }
  return (
    <span className="gallery-avatar" style={{ width: size, height: size }} aria-hidden="true">
      <SmoothImage
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        skeletonShape="circle"
        skeletonSurface="subtle"
        onError={() => setFailedSrc(src)}
      />
    </span>
  );
}

export interface GalleryToolbarProps {
  taxonomy: GalleryTaxonomy | null;
  sort: 'newest' | 'oldest';
  selectedKinds: MediaKind[];
  selectedGames: string[];
  selectedCharacters: string[];
  selectedTags: string[];
  from: string;
  to: string;
  openPopover: GalleryOpenPopover;
  onOpenPopoverChange: (next: GalleryOpenPopover) => void;
  onSortChange: (sort: 'newest' | 'oldest') => void;
  onToggleKind: (kind: MediaKind) => void;
  onClearKinds: () => void;
  onToggleGame: (code: string) => void;
  onClearGames: () => void;
  onToggleCharacter: (id: string) => void;
  onClearCharacters: () => void;
  onToggleTag: (tag: string) => void;
  onClearTags: () => void;
  onDateRangeChange: (from: string, to: string) => void;
  onResetAll: () => void;
}

export function GalleryToolbar({
  taxonomy,
  sort,
  selectedKinds,
  selectedGames,
  selectedCharacters,
  selectedTags,
  from,
  to,
  openPopover,
  onOpenPopoverChange,
  onSortChange,
  onToggleKind,
  onClearKinds,
  onToggleGame,
  onClearGames,
  onToggleCharacter,
  onClearCharacters,
  onToggleTag,
  onClearTags,
  onDateRangeChange,
  onResetAll,
}: GalleryToolbarProps) {
  const reduced = useReducedMotion();
  const [menuView, setMenuView] = useState<GalleryFilterSubmenu>('root');
  const [charQuery, setCharQuery] = useState('');
  const [tagQuery, setTagQuery] = useState('');
  const today = useMemo(() => todayISO(), []);
  const [pickerMonth, setPickerMonth] = useState(() => (isISODate(to) ? to : isISODate(from) ? from : today).slice(0, 7));

  const dockRef = useRef<HTMLDivElement>(null);
  const sortBtnRef = useRef<HTMLButtonElement>(null);
  const dateBtnRef = useRef<HTMLButtonElement>(null);
  const filterBtnRef = useRef<HTMLButtonElement>(null);
  const backBtnRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const sortPopoverId = useId();
  const datePopoverId = useId();
  const filterPopoverId = useId();
  const searchInputId = useId();

  const hasDate = Boolean(from || to);
  const activeCategoryCount =
    (selectedGames.length || selectedCharacters.length ? 1 : 0) +
    (selectedCharacters.length ? 1 : 0) -
    (selectedGames.length === 0 && selectedCharacters.length > 0 ? 1 : 0) +
    (selectedTags.length ? 1 : 0) +
    (selectedKinds.length ? 1 : 0) +
    (hasDate ? 1 : 0);

  const filterBadgeCount =
    selectedGames.length +
    selectedCharacters.length +
    selectedTags.length +
    selectedKinds.length +
    (hasDate ? 1 : 0);

  const hasAnyFilter = filterBadgeCount > 0;

  useEffect(() => {
    if (!openPopover) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!dockRef.current?.contains(event.target as Node)) {
        onOpenPopoverChange(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      if (openPopover === 'filter' && menuView !== 'root') {
        setMenuView('root');
        setCharQuery('');
        setTagQuery('');
        return;
      }
      const previous = openPopover;
      onOpenPopoverChange(null);
      if (previous === 'sort') sortBtnRef.current?.focus();
      else if (previous === 'date') dateBtnRef.current?.focus();
      else if (previous === 'filter') filterBtnRef.current?.focus();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openPopover, menuView, onOpenPopoverChange]);

  useEffect(() => {
    if (openPopover !== 'filter') return;
    if (menuView === 'character' || menuView === 'tag') {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    } else if (menuView !== 'root') {
      requestAnimationFrame(() => backBtnRef.current?.focus());
    }
  }, [openPopover, menuView]);

  const effectiveGames = useMemo(
    () => (taxonomy ? getEffectiveGames(selectedGames, selectedCharacters, taxonomy) : selectedGames),
    [taxonomy, selectedGames, selectedCharacters],
  );

  const lockedGames = useMemo(
    () => (taxonomy ? getLockedCharacterGames(selectedCharacters, taxonomy) : []),
    [taxonomy, selectedCharacters],
  );

  const gameChoices = useMemo(
    () => (taxonomy ? getGameChoices(taxonomy, selectedGames, selectedCharacters) : []),
    [taxonomy, selectedGames, selectedCharacters],
  );

  const availableCharacters = useMemo(
    () => (taxonomy ? getAvailableCharacters(taxonomy, selectedGames) : []),
    [taxonomy, selectedGames],
  );

  const filteredCharacters = useMemo(() => {
    const term = charQuery.trim().toLocaleLowerCase('ru');
    const list = !term
      ? availableCharacters
      : availableCharacters.filter(character => {
          const gameName = taxonomy?.gameByCode.get(character.game)?.name ?? '';
          return (
            character.name.toLocaleLowerCase('ru').includes(term) ||
            gameName.toLocaleLowerCase('ru').includes(term)
          );
        });
    const selectedSet = new Set(selectedCharacters);
    return [...list].sort((a, b) => {
      const aSelected = Number(selectedSet.has(a.id));
      const bSelected = Number(selectedSet.has(b.id));
      if (aSelected !== bSelected) return bSelected - aSelected;
      return 0;
    });
  }, [availableCharacters, charQuery, selectedCharacters, taxonomy]);

  const allSelectableTags = useMemo(() => {
    const base = taxonomy?.generalTags ?? [];
    const seen = new Set(base.map(tag => tag.toLocaleLowerCase('ru')));
    const extras = selectedTags.filter(tag => !seen.has(tag.toLocaleLowerCase('ru')));
    return [...extras, ...base];
  }, [taxonomy, selectedTags]);

  const filteredTags = useMemo(() => {
    const term = tagQuery.trim().replace(/^#/, '').toLocaleLowerCase('ru');
    const list = !term
      ? allSelectableTags
      : allSelectableTags.filter(tag => tag.toLocaleLowerCase('ru').includes(term));
    const selectedLower = new Set(selectedTags.map(t => t.toLocaleLowerCase('ru')));
    return [...list].sort((a, b) => {
      const aSel = Number(selectedLower.has(a.toLocaleLowerCase('ru')));
      const bSel = Number(selectedLower.has(b.toLocaleLowerCase('ru')));
      if (aSel !== bSel) return bSel - aSel;
      return 0;
    });
  }, [allSelectableTags, tagQuery, selectedTags]);

  const gameSummary = useMemo(() => {
    if (!effectiveGames.length) return 'Все игры';
    const names = effectiveGames.map(code => taxonomy?.gameByCode.get(code)?.name ?? code);
    if (names.length <= 2) return names.join(', ');
    return `${names[0]} +${names.length - 1}`;
  }, [effectiveGames, taxonomy]);

  const selectedCharacterObjects = useMemo(() => {
    if (!taxonomy) return [];
    return selectedCharacters
      .map(id => taxonomy.characterById.get(id))
      .filter((item): item is CatalogCharacter => Boolean(item));
  }, [selectedCharacters, taxonomy]);

  const characterSummary = useMemo(() => {
    if (!selectedCharacters.length) return 'Все персонажи';
    const names = selectedCharacters.map(id => taxonomy?.characterById.get(id)?.name ?? id);
    if (names.length <= 2) return names.join(', ');
    return `${names[0]}, ${names[1]} +${names.length - 2}`;
  }, [selectedCharacters, taxonomy]);

  const tagSummary = useMemo(() => {
    if (!selectedTags.length) return 'Все теги';
    const formatted = selectedTags.map(tag => '#' + tag);
    if (formatted.length <= 2) return formatted.join(', ');
    return `${formatted[0]}, ${formatted[1]} +${formatted.length - 2}`;
  }, [selectedTags]);

  const kindSummary = useMemo(() => {
    if (!selectedKinds.length) return 'Все материалы';
    return MEDIA_KINDS.filter(entry => selectedKinds.includes(entry.value))
      .map(entry => entry.label)
      .join(', ');
  }, [selectedKinds]);

  const dateSummary = useMemo(() => formatGalleryDateSummary(from, to), [from, to]);
  const dateChip = useMemo(() => formatGalleryDateChip(from, to), [from, to]);

  function togglePopover(target: Exclude<GalleryOpenPopover, null>) {
    if (openPopover === target) {
      onOpenPopoverChange(null);
      return;
    }
    if (target === 'filter') {
      setMenuView('root');
      setCharQuery('');
      setTagQuery('');
    }
    if (target === 'date') {
      setPickerMonth((isISODate(to) ? to : isISODate(from) ? from : today).slice(0, 7));
    }
    onOpenPopoverChange(target);
  }

  const transition = reduced ? { duration: 0 } : { duration: SITE_DURATION.popover, ease: SITE_EASE };

  return (
    <div ref={dockRef} className="gallery-tools">
      <AnimatePresence mode="wait">
        {openPopover === 'sort' && (
          <motion.div
            id={sortPopoverId}
            key="sort"
            className="gallery-popover gallery-popover--compact surface-panel"
            role="dialog"
            aria-label="Сортировка галереи"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: 6 }}
            transition={transition}
          >
            <div className="gallery-menu-list">
              <MenuChoice
                label="Сначала новые"
                selected={sort === 'newest'}
                onChoose={() => {
                  onSortChange('newest');
                  onOpenPopoverChange(null);
                }}
              >
                <HugeiconsIcon icon={ArrowDownNarrowWideIcon} size={18} className="gallery-menu-icon" aria-hidden="true" />
              </MenuChoice>
              <MenuChoice
                label="Сначала старые"
                selected={sort === 'oldest'}
                onChoose={() => {
                  onSortChange('oldest');
                  onOpenPopoverChange(null);
                }}
              >
                <HugeiconsIcon icon={ArrowUpNarrowWideIcon} size={18} className="gallery-menu-icon" aria-hidden="true" />
              </MenuChoice>
            </div>
          </motion.div>
        )}

        {openPopover === 'date' && (
          <motion.div
            id={datePopoverId}
            key="date"
            className="gallery-popover gallery-popover--date surface-panel"
            role="dialog"
            aria-label="Выбор даты публикации"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: 6 }}
            transition={transition}
          >
            <GalleryDateRangePicker
              month={pickerMonth}
              today={today}
              from={from}
              to={to}
              onMonthChange={setPickerMonth}
              onRangeChange={onDateRangeChange}
            />
          </motion.div>
        )}

        {openPopover === 'filter' && (
          <motion.div
            id={filterPopoverId}
            key={'filter-' + menuView}
            className="gallery-popover gallery-popover--filter surface-panel"
            role="dialog"
            aria-label="Фильтры галереи"
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: 6 }}
            transition={transition}
          >
            {menuView === 'root' && (
              <>
                <div className="gallery-menu-top">
                  <span className="gallery-menu-title">Фильтры</span>
                  {hasAnyFilter && (
                    <button type="button" className="gallery-menu-clear-link" onClick={onResetAll}>
                      <HugeiconsIcon icon={FilterResetIcon} size={15} aria-hidden="true" />
                      <span>Сбросить всё</span>
                    </button>
                  )}
                </div>

                {hasAnyFilter && (
                  <div className="gallery-active-chips" aria-label="Активные фильтры">
                    {selectedGames.map(code => {
                      const locked = lockedGames.includes(code);
                      const label = taxonomy?.gameByCode.get(code)?.name ?? code;
                      if (locked) return null;
                      return (
                        <button
                          key={'game:' + code}
                          type="button"
                          className="gallery-chip"
                          onClick={() => onToggleGame(code)}
                          aria-label={`Убрать фильтр игры ${label}`}
                        >
                          <GameBadgeAvatar code={code} size={18} />
                          <span>{label}</span>
                          <HugeiconsIcon icon={Cancel01Icon} size={13} aria-hidden="true" />
                        </button>
                      );
                    })}
                    {selectedCharacters.map(id => {
                      const char = taxonomy?.characterById.get(id);
                      const label = char?.name ?? id;
                      return (
                        <button
                          key={'char:' + id}
                          type="button"
                          className="gallery-chip"
                          onClick={() => onToggleCharacter(id)}
                          aria-label={`Убрать персонажа ${label}`}
                        >
                          {char ? <CharacterAvatar character={char} size={18} /> : null}
                          <span>{label}</span>
                          <HugeiconsIcon icon={Cancel01Icon} size={13} aria-hidden="true" />
                        </button>
                      );
                    })}
                    {selectedTags.map(tag => (
                      <button
                        key={'tag:' + tag}
                        type="button"
                        className="gallery-chip"
                        onClick={() => onToggleTag(tag)}
                        aria-label={`Убрать тег #${tag}`}
                      >
                        <span>#{tag}</span>
                        <HugeiconsIcon icon={Cancel01Icon} size={13} aria-hidden="true" />
                      </button>
                    ))}
                    {selectedKinds.map(kind => {
                      const entry = MEDIA_KINDS.find(item => item.value === kind);
                      const label = entry?.label ?? kind;
                      return (
                        <button
                          key={'kind:' + kind}
                          type="button"
                          className="gallery-chip"
                          onClick={() => onToggleKind(kind)}
                          aria-label={`Убрать тип ${label}`}
                        >
                          <span>{label}</span>
                          <HugeiconsIcon icon={Cancel01Icon} size={13} aria-hidden="true" />
                        </button>
                      );
                    })}
                    {hasDate && (
                      <button
                        type="button"
                        className="gallery-chip"
                        onClick={() => onDateRangeChange('', '')}
                        aria-label="Сбросить фильтр по дате"
                      >
                        <HugeiconsIcon icon={Calendar03Icon} size={14} aria-hidden="true" />
                        <span>{dateChip}</span>
                        <HugeiconsIcon icon={Cancel01Icon} size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}

                <div className="gallery-category-list">
                  <button type="button" className="gallery-category-row" onClick={() => setMenuView('game')}>
                    {effectiveGames.length === 1 ? (
                      <GameBadgeAvatar code={effectiveGames[0]} size={36} />
                    ) : (
                      <span className="gallery-category-lead" aria-hidden="true">
                        <HugeiconsIcon icon={GameController01Icon} size={20} />
                      </span>
                    )}
                    <span className="gallery-category-copy">
                      <span className="gallery-category-name">Игра</span>
                      <span className={'gallery-category-value' + (effectiveGames.length ? ' is-set' : '')}>
                        {gameSummary}
                      </span>
                    </span>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="gallery-menu-chevron" aria-hidden="true" />
                  </button>

                  <button type="button" className="gallery-category-row" onClick={() => setMenuView('character')}>
                    {selectedCharacterObjects.length > 0 ? (
                      <span className="gallery-avatar-stack" aria-hidden="true">
                        {selectedCharacterObjects.slice(0, 2).map(char => (
                          <CharacterAvatar key={char.id} character={char} size={32} />
                        ))}
                      </span>
                    ) : (
                      <span className="gallery-category-lead" aria-hidden="true">
                        <HugeiconsIcon icon={UserStar01Icon} size={20} />
                      </span>
                    )}
                    <span className="gallery-category-copy">
                      <span className="gallery-category-name">Персонаж</span>
                      <span className={'gallery-category-value' + (selectedCharacters.length ? ' is-set' : '')}>
                        {characterSummary}
                      </span>
                    </span>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="gallery-menu-chevron" aria-hidden="true" />
                  </button>

                  <button type="button" className="gallery-category-row" onClick={() => setMenuView('tag')}>
                    <span className="gallery-category-lead" aria-hidden="true">
                      <HugeiconsIcon icon={HashtagIcon} size={20} />
                    </span>
                    <span className="gallery-category-copy">
                      <span className="gallery-category-name">Тег</span>
                      <span className={'gallery-category-value' + (selectedTags.length ? ' is-set' : '')}>
                        {tagSummary}
                      </span>
                    </span>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="gallery-menu-chevron" aria-hidden="true" />
                  </button>

                  <button type="button" className="gallery-category-row" onClick={() => setMenuView('type')}>
                    <span className="gallery-category-lead" aria-hidden="true">
                      <HugeiconsIcon icon={Layers01Icon} size={20} />
                    </span>
                    <span className="gallery-category-copy">
                      <span className="gallery-category-name">Тип материала</span>
                      <span className={'gallery-category-value' + (selectedKinds.length ? ' is-set' : '')}>
                        {kindSummary}
                      </span>
                    </span>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="gallery-menu-chevron" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    className="gallery-category-row"
                    onClick={() => {
                      setPickerMonth((isISODate(to) ? to : isISODate(from) ? from : today).slice(0, 7));
                      setMenuView('date');
                    }}
                  >
                    <span className="gallery-category-lead" aria-hidden="true">
                      <HugeiconsIcon icon={Calendar03Icon} size={20} />
                    </span>
                    <span className="gallery-category-copy">
                      <span className="gallery-category-name">Дата публикации</span>
                      <span className={'gallery-category-value' + (hasDate ? ' is-set' : '')}>
                        {dateSummary}
                      </span>
                    </span>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={18} className="gallery-menu-chevron" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}

            {menuView === 'game' && (
              <>
                <SubmenuHeader
                  backRef={backBtnRef}
                  title="Игра"
                  onBack={() => setMenuView('root')}
                  onClear={selectedGames.length > 0 && lockedGames.length === 0 ? onClearGames : undefined}
                />

                {lockedGames.length > 0 && (
                  <div className="gallery-menu-notice">
                    <span>
                      {selectedGames.length === 0
                        ? 'Игры определены выбранными персонажами'
                        : 'Часть игр закреплена за выбранными персонажами'}
                    </span>
                    <button type="button" onClick={onClearCharacters}>
                      Сбросить персонажей
                    </button>
                  </div>
                )}

                {!taxonomy ? (
                  <SubmenuSkeleton rows={5} />
                ) : (
                  <div className="gallery-menu-list gallery-menu-scroll">
                    <MenuChoice
                      label="Все игры"
                      selected={effectiveGames.length === 0}
                      disabled={lockedGames.length > 0}
                      onChoose={onClearGames}
                    >
                      <span className="gallery-avatar gallery-avatar--icon" style={{ width: 32, height: 32 }} aria-hidden="true">
                        <HugeiconsIcon icon={GameController01Icon} size={18} />
                      </span>
                    </MenuChoice>
                    {gameChoices.map(choice => {
                      const lockedChars = choice.lockedByCharacters
                        ? selectedCharacterObjects
                            .filter(char => char.game === choice.code)
                            .map(char => char.name)
                        : [];
                      const subtitle = lockedChars.length > 0
                        ? `Персонаж: ${lockedChars.slice(0, 2).join(', ')}${lockedChars.length > 2 ? ` +${lockedChars.length - 2}` : ''}`
                        : undefined;
                      return (
                        <MenuChoice
                          key={choice.code}
                          label={choice.name}
                          subtitle={subtitle}
                          selected={choice.selected}
                          disabled={choice.disabled}
                          onChoose={() => onToggleGame(choice.code)}
                        >
                          <GameBadgeAvatar code={choice.code} size={32} />
                        </MenuChoice>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {menuView === 'character' && (
              <>
                <SubmenuHeader
                  backRef={backBtnRef}
                  title="Персонаж"
                  onBack={() => {
                    setMenuView('root');
                    setCharQuery('');
                  }}
                  onClear={selectedCharacters.length > 0 ? onClearCharacters : undefined}
                />

                <div className="gallery-submenu-search">
                  <HugeiconsIcon icon={Search01Icon} size={18} className="gallery-menu-icon" aria-hidden="true" />
                  <label htmlFor={searchInputId} className="sr-only">Найти персонажа</label>
                  <input
                    id={searchInputId}
                    ref={searchInputRef}
                    type="search"
                    placeholder="Найти персонажа…"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={charQuery}
                    onChange={event => setCharQuery(event.target.value)}
                  />
                  {charQuery && (
                    <button
                      type="button"
                      className="gallery-submenu-clear"
                      aria-label="Очистить поиск персонажа"
                      onClick={() => {
                        setCharQuery('');
                        searchInputRef.current?.focus();
                      }}
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <p className="gallery-menu-hint">
                  {selectedGames.length > 0
                    ? `Показаны герои из ${selectedGames.map(code => taxonomy?.gameByCode.get(code)?.name ?? code).join(', ')}. Можно выбрать несколько`
                    : 'Можно выбрать несколько героев — покажем работы с любым из них'}
                </p>

                {!taxonomy ? (
                  <SubmenuSkeleton rows={6} avatarSize={38} />
                ) : (
                  <div className="gallery-menu-list gallery-menu-scroll gallery-menu-scroll--tall">
                    {!charQuery.trim() && (
                      <MenuChoice
                        label="Все персонажи"
                        selected={selectedCharacters.length === 0}
                        onChoose={onClearCharacters}
                      >
                        <span className="gallery-avatar gallery-avatar--icon" style={{ width: 38, height: 38 }} aria-hidden="true">
                          <HugeiconsIcon icon={UserStar01Icon} size={19} />
                        </span>
                      </MenuChoice>
                    )}
                    {filteredCharacters.length > 0 ? (
                      filteredCharacters.map(character => {
                        const isSelected = selectedCharacters.includes(character.id);
                        const gameLabel = taxonomy.gameByCode.get(character.game)?.name ?? character.game;
                        return (
                          <MenuChoice
                            key={character.id}
                            label={character.name}
                            subtitle={selectedGames.length === 1 ? undefined : gameLabel}
                            selected={isSelected}
                            onChoose={() => onToggleCharacter(character.id)}
                          >
                            <CharacterAvatar character={character} size={38} />
                          </MenuChoice>
                        );
                      })
                    ) : (
                      <p className="gallery-menu-empty">Персонажи не найдены</p>
                    )}
                  </div>
                )}
              </>
            )}

            {menuView === 'tag' && (
              <>
                <SubmenuHeader
                  backRef={backBtnRef}
                  title="Тег"
                  onBack={() => {
                    setMenuView('root');
                    setTagQuery('');
                  }}
                  onClear={selectedTags.length > 0 ? onClearTags : undefined}
                />

                <div className="gallery-submenu-search">
                  <HugeiconsIcon icon={Search01Icon} size={18} className="gallery-menu-icon" aria-hidden="true" />
                  <label htmlFor={searchInputId} className="sr-only">Найти тег</label>
                  <input
                    id={searchInputId}
                    ref={searchInputRef}
                    type="search"
                    placeholder="Найти тег…"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={tagQuery}
                    onChange={event => setTagQuery(event.target.value)}
                  />
                  {tagQuery && (
                    <button
                      type="button"
                      className="gallery-submenu-clear"
                      aria-label="Очистить поиск тега"
                      onClick={() => {
                        setTagQuery('');
                        searchInputRef.current?.focus();
                      }}
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={16} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <p className="gallery-menu-hint">
                  Можно выбрать несколько тегов — покажем материалы с любым из них
                </p>

                {!taxonomy ? (
                  <SubmenuSkeleton rows={6} />
                ) : (
                  <div className="gallery-menu-list gallery-menu-scroll gallery-menu-scroll--tall">
                    {!tagQuery.trim() && (
                      <MenuChoice
                        label="Все теги"
                        selected={selectedTags.length === 0}
                        onChoose={onClearTags}
                      >
                        <span className="gallery-avatar gallery-avatar--icon" style={{ width: 32, height: 32 }} aria-hidden="true">
                          <HugeiconsIcon icon={HashtagIcon} size={17} />
                        </span>
                      </MenuChoice>
                    )}
                    {filteredTags.length > 0 ? (
                      filteredTags.map(tag => {
                        const active = selectedTags.some(
                          entry => entry.toLocaleLowerCase('ru') === tag.toLocaleLowerCase('ru'),
                        );
                        return (
                          <MenuChoice
                            key={tag}
                            label={'#' + tag}
                            selected={active}
                            onChoose={() => onToggleTag(tag)}
                          >
                            <span className="gallery-avatar gallery-avatar--icon" style={{ width: 32, height: 32 }} aria-hidden="true">
                              <HugeiconsIcon icon={HashtagIcon} size={16} />
                            </span>
                          </MenuChoice>
                        );
                      })
                    ) : (
                      <p className="gallery-menu-empty">Теги не найдены</p>
                    )}
                  </div>
                )}
              </>
            )}

            {menuView === 'type' && (
              <>
                <SubmenuHeader
                  backRef={backBtnRef}
                  title="Тип материала"
                  onBack={() => setMenuView('root')}
                  onClear={selectedKinds.length > 0 ? onClearKinds : undefined}
                />
                <div className="gallery-menu-list">
                  <MenuChoice
                    label="Все материалы"
                    selected={selectedKinds.length === 0}
                    onChoose={onClearKinds}
                  >
                    <span className="gallery-avatar gallery-avatar--icon" style={{ width: 32, height: 32 }} aria-hidden="true">
                      <HugeiconsIcon icon={Layers01Icon} size={17} />
                    </span>
                  </MenuChoice>
                  {MEDIA_KINDS.map(kind => (
                    <MenuChoice
                      key={kind.value}
                      label={kind.label}
                      selected={selectedKinds.includes(kind.value)}
                      onChoose={() => onToggleKind(kind.value)}
                    >
                      <span className="gallery-avatar gallery-avatar--icon" style={{ width: 32, height: 32 }} aria-hidden="true">
                        <HugeiconsIcon icon={kind.icon} size={17} />
                      </span>
                    </MenuChoice>
                  ))}
                </div>
              </>
            )}

            {menuView === 'date' && (
              <>
                <SubmenuHeader
                  backRef={backBtnRef}
                  title="Дата публикации"
                  onBack={() => setMenuView('root')}
                  onClear={hasDate ? () => onDateRangeChange('', '') : undefined}
                />
                <GalleryDateRangePicker
                  month={pickerMonth}
                  today={today}
                  from={from}
                  to={to}
                  onMonthChange={setPickerMonth}
                  onRangeChange={onDateRangeChange}
                />
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="gallery-pill island">
        <button
          ref={sortBtnRef}
          type="button"
          className={'gallery-dock-btn gallery-dock-sort' + (openPopover === 'sort' ? ' is-open' : '')}
          aria-label={`Сортировка: ${sort === 'oldest' ? 'сначала старые' : 'сначала новые'}`}
          aria-expanded={openPopover === 'sort'}
          aria-controls={sortPopoverId}
          onClick={() => togglePopover('sort')}
        >
          <HugeiconsIcon
            icon={sort === 'oldest' ? ArrowUpNarrowWideIcon : ArrowDownNarrowWideIcon}
            size={19}
            aria-hidden="true"
          />
          <span className="gallery-dock-label">{sort === 'oldest' ? 'Старые' : 'Новые'}</span>
        </button>

        <button
          ref={dateBtnRef}
          type="button"
          className={
            'gallery-dock-btn gallery-dock-date' +
            (hasDate ? ' is-active' : '') +
            (openPopover === 'date' ? ' is-open' : '')
          }
          aria-label={`Дата публикации: ${dateSummary}`}
          aria-expanded={openPopover === 'date'}
          aria-controls={datePopoverId}
          onClick={() => togglePopover('date')}
        >
          <HugeiconsIcon icon={Calendar03Icon} size={18} aria-hidden="true" />
          <span>{dateChip}</span>
        </button>

        <button
          ref={filterBtnRef}
          type="button"
          className={
            'gallery-dock-btn gallery-dock-filter' +
            (hasAnyFilter ? ' has-filter' : '') +
            (openPopover === 'filter' ? ' is-open' : '')
          }
          aria-label={hasAnyFilter ? `Фильтры, выбрано: ${filterBadgeCount}` : 'Фильтры'}
          aria-expanded={openPopover === 'filter'}
          aria-controls={filterPopoverId}
          onClick={() => togglePopover('filter')}
        >
          <HugeiconsIcon icon={FilterIcon} size={19} aria-hidden="true" />
          <span className="gallery-dock-label">Фильтры</span>
          {activeCategoryCount > 0 && (
            <span className="gallery-filter-count" aria-hidden="true">{filterBadgeCount}</span>
          )}
        </button>
      </div>
    </div>
  );
}

function SubmenuHeader({
  backRef,
  title,
  onBack,
  onClear,
}: {
  backRef: React.RefObject<HTMLButtonElement | null>;
  title: string;
  onBack: () => void;
  onClear?: () => void;
}) {
  return (
    <div className="gallery-submenu-header">
      <button ref={backRef} type="button" className="gallery-menu-back" onClick={onBack}>
        <HugeiconsIcon icon={ArrowLeft01Icon} size={18} className="gallery-menu-icon" aria-hidden="true" />
        <span>{title}</span>
      </button>
      {onClear && (
        <button type="button" className="gallery-menu-clear-link" onClick={onClear}>
          Сбросить
        </button>
      )}
    </div>
  );
}

function MenuChoice({
  label,
  subtitle,
  selected,
  disabled = false,
  onChoose,
  children,
}: {
  label: string;
  subtitle?: string;
  selected: boolean;
  disabled?: boolean;
  onChoose: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      className={'gallery-choice-row' + (selected ? ' is-selected' : '')}
      onClick={onChoose}
    >
      {children}
      <span className="gallery-choice-copy">
        <span className="gallery-choice-label">{label}</span>
        {subtitle && <span className="gallery-choice-subtitle">{subtitle}</span>}
      </span>
      {selected && <HugeiconsIcon icon={Tick02Icon} size={18} className="gallery-menu-tick" aria-hidden="true" />}
    </button>
  );
}

function SubmenuSkeleton({ rows, avatarSize = 32 }: { rows: number; avatarSize?: number }) {
  return (
    <div className="gallery-menu-list" aria-busy="true" aria-label="Загружаем список фильтров">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="gallery-choice-skeleton" aria-hidden="true">
          <Skeleton width={avatarSize} height={avatarSize} shape="circle" surface="subtle" />
          <div className="gallery-choice-skeleton-lines">
            <Skeleton width={index % 2 === 0 ? '62%' : '46%'} height="1rem" surface="subtle" />
            {avatarSize >= 36 && <Skeleton width="36%" height="0.75rem" surface="subtle" />}
          </div>
        </div>
      ))}
    </div>
  );
}

export function GalleryDateRangePicker({
  month,
  today,
  from,
  to,
  onMonthChange,
  onRangeChange,
}: {
  month: string;
  today: string;
  from: string;
  to: string;
  onMonthChange: (month: string) => void;
  onRangeChange: (from: string, to: string) => void;
}) {
  const validFrom = isISODate(from) ? from : '';
  const validTo = isISODate(to) ? to : '';
  const [editingBound, setEditingBound] = useState<'auto' | 'from' | 'to'>('auto');

  const [year, monthIndex] = month.split('-').map(Number);
  const first = `${month}-01`;
  const lead = (new Date(Date.UTC(year, monthIndex - 1, 1)).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, index) => addDays(first, index - lead));
  while (cells.length > 28 && cells.slice(-7).every(date => !date.startsWith(month))) {
    cells.splice(-7, 7);
  }

  const previous = addDays(first, -1).slice(0, 7);
  const next = addDays(first, 32).slice(0, 7);
  const canPrevious = previous >= '2020-01';
  const canNext = next <= today.slice(0, 7);

  function handleDayClick(date: string) {
    if (editingBound === 'from') {
      if (validTo && date > validTo) onRangeChange(date, date);
      else onRangeChange(date, validTo);
      setEditingBound('to');
      return;
    }
    if (editingBound === 'to') {
      if (validFrom && date < validFrom) onRangeChange(date, validFrom);
      else onRangeChange(validFrom, date);
      setEditingBound('auto');
      return;
    }
    if (!validFrom || (validFrom && validTo)) {
      onRangeChange(date, '');
    } else if (date < validFrom) {
      onRangeChange(date, validFrom);
    } else {
      onRangeChange(validFrom, date);
    }
  }

  function applyPreset(daysBack: number) {
    const start = daysBack === 0 ? today : addDays(today, -daysBack);
    onRangeChange(start, today);
    onMonthChange(today.slice(0, 7));
    setEditingBound('auto');
  }

  return (
    <div className="gallery-date-picker">
      <div className="gallery-date-bounds">
        <button
          type="button"
          className={'gallery-date-slot' + (editingBound === 'from' ? ' is-editing' : '') + (validFrom ? ' is-set' : '')}
          onClick={() => setEditingBound(editingBound === 'from' ? 'auto' : 'from')}
        >
          <span className="gallery-date-slot-caption">С даты</span>
          <span className="gallery-date-slot-value">{validFrom ? shortDateLabel(validFrom) : 'Любая'}</span>
        </button>
        <button
          type="button"
          className={'gallery-date-slot' + (editingBound === 'to' ? ' is-editing' : '') + (validTo ? ' is-set' : '')}
          onClick={() => setEditingBound(editingBound === 'to' ? 'auto' : 'to')}
        >
          <span className="gallery-date-slot-caption">По дату</span>
          <span className="gallery-date-slot-value">{validTo ? shortDateLabel(validTo) : 'Любая'}</span>
        </button>
      </div>

      <div className="gallery-date-presets">
        <button
          type="button"
          className={validFrom === today && validTo === today ? 'is-active' : ''}
          onClick={() => applyPreset(0)}
        >
          Сегодня
        </button>
        <button
          type="button"
          className={validFrom === addDays(today, -6) && validTo === today ? 'is-active' : ''}
          onClick={() => applyPreset(6)}
        >
          7 дней
        </button>
        <button
          type="button"
          className={validFrom === addDays(today, -29) && validTo === today ? 'is-active' : ''}
          onClick={() => applyPreset(29)}
        >
          30 дней
        </button>
        {(validFrom || validTo) && (
          <button
            type="button"
            className="gallery-date-reset"
            onClick={() => {
              onRangeChange('', '');
              setEditingBound('auto');
            }}
          >
            Сбросить
          </button>
        )}
      </div>

      <div className="gallery-picker-head">
        <button type="button" aria-label="Предыдущий месяц" disabled={!canPrevious} onClick={() => onMonthChange(previous)}>
          <HugeiconsIcon icon={ArrowLeft01Icon} size={17} aria-hidden="true" />
        </button>
        <p>{MONTH_NAMES[monthIndex - 1]} {year}</p>
        <button type="button" aria-label="Следующий месяц" disabled={!canNext} onClick={() => onMonthChange(next)}>
          <HugeiconsIcon icon={ArrowRight01Icon} size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="gallery-picker-week">
        {WEEKDAYS.map(day => <span key={day}>{day}</span>)}
      </div>

      <div className="gallery-picker-grid">
        {cells.map(date => {
          if (!date.startsWith(month)) return <span key={date} />;
          const future = date > today;
          const isEdge = date === validFrom || date === validTo;
          const inRange = Boolean(validFrom && validTo && date > validFrom && date < validTo);
          const cls = [
            isEdge ? 'is-selected' : '',
            inRange ? 'is-in-range' : '',
            date === today ? 'is-today' : '',
          ].filter(Boolean).join(' ');
          return (
            <button
              key={date}
              type="button"
              disabled={future}
              aria-label={formatCalendarDate(date, true)}
              aria-pressed={isEdge}
              className={cls}
              onClick={() => handleDayClick(date)}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
