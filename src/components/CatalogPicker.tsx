import { Fragment, useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { ArrowDown01Icon, Cancel01Icon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { CONTROL_SPRING, SITE_DURATION, SITE_EASE, tapMotion } from './siteMotion';
import './catalog-picker.css';

export type CatalogPickerOption = {
  value: string;
  label: string;
  leading?: ReactNode;
  dividerBefore?: boolean;
};

export function CatalogPicker({
  label,
  value,
  values,
  options,
  icon,
  searchable = false,
  searchPlaceholder = 'Поиск',
  emptyText = 'Ничего не найдено',
  disabled = false,
  sort = false,
  onChange,
  onToggle,
  onClear,
}: {
  label: string;
  value?: string;
  values?: string[];
  options: CatalogPickerOption[];
  icon: IconSvgElement;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  sort?: boolean;
  onChange: (value: string) => void;
  onToggle?: (value: string) => void;
  onClear?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const reduced = useReducedMotion();
  const deferredQuery = useDeferredValue(query);
  const term = deferredQuery.trim().toLocaleLowerCase('ru');
  const multiple = Array.isArray(values) && Boolean(onToggle);
  const activeCount = multiple ? values.length : value ? 1 : 0;
  const singleSelection = !multiple && value ? options.find(option => option.value === value)?.label ?? value : '';
  const multiSelection = multiple
    ? values.length === 1
      ? options.find(option => option.value === values[0])?.label ?? values[0]
      : values.length > 1
        ? `${label} (${values.length})`
        : ''
    : '';
  const selection = multiple ? multiSelection : singleSelection;
  const visibleOptions = useMemo(
    () => (term ? options.filter(option => option.label.toLocaleLowerCase('ru').includes(term)) : options),
    [options, term],
  );
  const showClear = !sort && activeCount > 0 && Boolean(onClear);

  function isSelected(optionValue: string) {
    if (multiple) return optionValue === '' ? values.length === 0 : values.includes(optionValue);
    return optionValue === (value ?? '');
  }

  const trigger = (
    <Popover.Trigger
      className="catalog-picker"
      data-active={(!sort && activeCount > 0) || undefined}
      data-sort={sort || undefined}
      disabled={disabled}
      aria-label={selection ? `${label}: ${selection}` : label}
      render={
        <motion.button
          type="button"
          {...tapMotion(reduced, disabled)}
        />
      }
    >
      <HugeiconsIcon icon={icon} size={17} aria-hidden="true" />
      <span>{selection || label}</span>
      <motion.span
        className="catalog-picker-chevron"
        animate={{ rotate: open ? 180 : 0 }}
        transition={reduced ? { duration: 0 } : CONTROL_SPRING}
        aria-hidden="true"
      >
        <HugeiconsIcon icon={ArrowDown01Icon} size={15} aria-hidden="true" />
      </motion.span>
    </Popover.Trigger>
  );

  return (
    <Popover.Root
      open={open}
      onOpenChange={nextOpen => {
        setOpen(nextOpen);
        if (nextOpen) setQuery('');
      }}
    >
      <span className="catalog-picker-group" data-clearable={showClear || undefined}>
        {trigger}
        <AnimatePresence initial={false}>
          {showClear && (
            <motion.button
              type="button"
              className="catalog-picker-clear"
              disabled={disabled}
              aria-label={`Сбросить фильтр «${label}»`}
              onClick={onClear}
              initial={reduced ? false : { opacity: 0, width: 0, scale: 0.72 }}
              animate={{ opacity: 1, width: 36, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0, width: 0, scale: 0.72 }}
              whileTap={reduced || disabled ? undefined : { scale: 0.9 }}
              transition={reduced ? { duration: 0 } : { type: 'tween', duration: SITE_DURATION.micro, ease: SITE_EASE }}
              style={{ overflow: 'hidden' }}
            >
              <HugeiconsIcon icon={Cancel01Icon} size={14} aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>
      </span>
      <Popover.Portal>
        <Popover.Positioner className="catalog-picker-position" sideOffset={8} align={sort ? 'end' : 'start'} collisionPadding={16}>
          <Popover.Popup className="catalog-picker-popup">
            <Popover.Title className="sr-only">{label}</Popover.Title>
            {searchable && (
              <div className="catalog-submenu-search">
                <HugeiconsIcon icon={Search01Icon} size={17} aria-hidden="true" />
                <input
                  type="search"
                  aria-label={searchPlaceholder}
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                />
              </div>
            )}
            <div className="catalog-picker-options">
              {visibleOptions.map(option => {
                const selected = isSelected(option.value);
                const divider = option.dividerBefore && !term
                  ? <hr className="catalog-picker-divider" aria-hidden="true" />
                  : null;
                if (multiple && option.value !== '') {
                  return (
                    <Fragment key={option.value}>
                      {divider}
                      <button
                        type="button"
                        className="catalog-picker-option"
                        aria-pressed={selected}
                        onClick={() => onToggle!(option.value)}
                      >
                        {option.leading}
                        <span>{option.label}</span>
                        {selected && (
                          <motion.span
                            className="catalog-picker-check"
                            initial={reduced ? false : { opacity: 0, scale: 0.6 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={CONTROL_SPRING}
                            aria-hidden="true"
                          >
                            <HugeiconsIcon icon={Tick02Icon} size={17} aria-hidden="true" />
                          </motion.span>
                        )}
                      </button>
                    </Fragment>
                  );
                }
                return (
                  <Fragment key={option.value}>
                    {divider}
                    <Popover.Close
                      className="catalog-picker-option"
                      aria-pressed={selected}
                      onClick={() => onChange(!multiple && !sort && option.value && option.value === value ? '' : option.value)}
                    >
                      {option.leading}
                      <span>{option.label}</span>
                      {selected && (
                        <motion.span
                          className="catalog-picker-check"
                          initial={reduced ? false : { opacity: 0, scale: 0.6 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={CONTROL_SPRING}
                          aria-hidden="true"
                        >
                          <HugeiconsIcon icon={Tick02Icon} size={17} aria-hidden="true" />
                        </motion.span>
                      )}
                    </Popover.Close>
                  </Fragment>
                );
              })}
              {!visibleOptions.length && <p className="catalog-picker-empty">{emptyText}</p>}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
