import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  ArrowLeft01Icon, ArrowRight01Icon, FilterIcon, Flag01Icon, FlashIcon, GameController01Icon,
  Layers01Icon, Location01Icon, StarIcon, Tick02Icon, UserIcon,
} from '@hugeicons/core-free-icons';
import { CharacterElementIcon } from '../components/CharacterElementIcon';
import { SITE_EASE, tapMotion } from '../components/siteMotion';
import type { TierListEntry } from '../data/types';
import { GameMark } from './CalendarGameMark';
import { AVAILABILITY_LABELS, characterGameName } from './characterCatalog';
import { collectTierListAffiliations, collectTierListMetadata } from './tierlistCatalog';

type FilterOption = { id: string; name: string; icon?: ReactNode };
type FilterCategory = { key: string; title: string; all: string; icon: IconSvgElement; options: FilterOption[] };

function categoriesFor(entries: TierListEntry[], selectedGame: string): FilterCategory[] {
  const games = [...new Set(entries.flatMap(entry => entry.character ? [entry.character.game] : []))];
  const rarities = [...new Set(entries.flatMap(entry => entry.character?.rarity ?? []))].sort((left, right) => right - left);
  return [
    { key: 'game', title: 'Игра', all: 'Все игры', icon: GameController01Icon, options: games.map(id => {
      const name = characterGameName(id);
      return { id, name, icon: <GameMark name={name} /> };
    }) },
    { key: 'region', title: 'Регион', all: 'Все регионы', icon: Location01Icon, options: collectTierListMetadata(entries, 'region') },
    { key: 'element', title: 'Стихия', all: 'Все стихии', icon: FlashIcon, options: collectTierListMetadata(entries, 'element')
      .map(element => {
        const game = selectedGame || (games.length === 1 ? games[0] : '');
        return { ...element, icon: game && <CharacterElementIcon game={game} element={element} decorative /> };
      }) },
    { key: 'gender', title: 'Пол', all: 'Любой пол', icon: UserIcon, options: collectTierListMetadata(entries, 'gender') },
    { key: 'affiliation', title: 'Фракция', all: 'Все фракции', icon: Flag01Icon, options: collectTierListAffiliations(entries) },
    { key: 'type', title: 'Тип персонажа', all: 'Все типы', icon: Layers01Icon, options: Object.entries(AVAILABILITY_LABELS).map(([id, name]) => ({ id, name })) },
    { key: 'rarity', title: 'Редкость', all: 'Любая редкость', icon: StarIcon, options: rarities.map(value => ({ id: String(value), name: `${value}★` })) },
  ];
}

export function TierListFilterMenu({ entries, gameCount, params, onChange, onReset }: {
  entries: TierListEntry[];
  gameCount: number;
  params: URLSearchParams;
  onChange: (key: string, value: string) => void;
  onReset: () => void;
}) {
  const reduced = useReducedMotion();
  const [category, setCategory] = useState<FilterCategory>();
  const returnTo = useRef<string>(undefined);
  const game = params.get('game') ?? '';
  const availableCategories = useMemo(() => categoriesFor(entries, game), [entries, game]);
  const categories = availableCategories.filter(item => (item.key !== 'game' || gameCount > 1) && (item.options.length || params.get(item.key)));
  const active = availableCategories.some(item => params.get(item.key));
  const value = category ? params.get(category.key) ?? '' : '';

  return <Popover.Root onOpenChange={open => { if (open) setCategory(undefined); }}>
    <Popover.Trigger
      className="button tierlist-control tierlist-filter-trigger"
      data-active={active || undefined}
      data-motion-control=""
      aria-label={active ? 'Фильтры применены' : 'Фильтры'}
      title="Фильтры"
      render={<motion.button type="button" {...tapMotion(reduced)} />}
    >
      <HugeiconsIcon icon={FilterIcon} size={18} aria-hidden="true" />
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Positioner className="tierlist-popover-position" sideOffset={8} align="end" collisionPadding={12}>
        <Popover.Popup className="tierlist-popover tierlist-filter-menu surface-panel">
          <div className="tierlist-filter-heading">
            <Popover.Title>{category?.title ?? 'Фильтры'}</Popover.Title>
            {!category && active && <Popover.Close className="tierlist-filter-clear" onClick={onReset}>Сбросить</Popover.Close>}
          </div>
          {category && (
            <button className="tierlist-menu-back" type="button" ref={button => { button?.focus(); }} onClick={() => {
              returnTo.current = category.key;
              setCategory(undefined);
            }}>
              <HugeiconsIcon icon={ArrowLeft01Icon} size={18} aria-hidden="true" />
              Все фильтры
            </button>
          )}
          <motion.div
            className="tierlist-filter-options"
            key={category?.key ?? 'categories'}
            initial={reduced ? false : { opacity: 0, x: category ? 8 : -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={reduced ? { duration: 0 } : { duration: 0.24, ease: SITE_EASE }}
          >
            {category ? [{ id: '', name: category.all, icon: null }, ...category.options].map(option => (
              <Popover.Close className="tierlist-filter-option" key={option.id} aria-pressed={value === option.id}
                onClick={() => onChange(category.key, option.id)}>
                {option.icon}
                <span>{option.name}</span>
                {value === option.id && <HugeiconsIcon className="tierlist-menu-end" icon={Tick02Icon} size={18} aria-hidden="true" />}
              </Popover.Close>
            )) : categories.map(item => (
              <button className="tierlist-filter-category" type="button" key={item.key} onClick={() => setCategory(item)} ref={button => {
                if (button && returnTo.current === item.key) {
                  button.focus();
                  returnTo.current = undefined;
                }
              }}>
                <HugeiconsIcon icon={item.icon} size={18} aria-hidden="true" />
                <span>{item.title}<small>{item.options.find(option => option.id === params.get(item.key))?.name ?? item.all}</small></span>
                <HugeiconsIcon className="tierlist-menu-end" icon={ArrowRight01Icon} size={16} aria-hidden="true" />
              </button>
            ))}
          </motion.div>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>;
}
