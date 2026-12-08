import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { Popover } from '@base-ui/react/popover';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { ArrowDown01Icon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import './catalog-picker.css';

export type CatalogPickerOption = {
  value: string;
  label: string;
  leading?: ReactNode;
};

export function CatalogPicker({
  label,
  value,
  options,
  icon,
  searchable = false,
  searchPlaceholder = 'Поиск',
  emptyText = 'Ничего не найдено',
  disabled = false,
  sort = false,
  onChange,
}: {
  label: string;
  value: string;
  options: CatalogPickerOption[];
  icon: IconSvgElement;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  sort?: boolean;
  onChange: (value: string) => void;
}) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const term = deferredQuery.trim().toLocaleLowerCase('ru');
  const selection = value ? options.find(option => option.value === value)?.label ?? value : '';
  const visibleOptions = useMemo(
    () => (term ? options.filter(option => option.label.toLocaleLowerCase('ru').includes(term)) : options),
    [options, term],
  );

  return (
    <Popover.Root onOpenChange={open => { if (open) setQuery(''); }}>
      <Popover.Trigger
        className="catalog-picker"
        data-active={(!sort && Boolean(value)) || undefined}
        disabled={disabled}
        aria-label={selection ? `${label}: ${selection}` : label}
      >
        <HugeiconsIcon icon={icon} size={17} aria-hidden="true" />
        <span>{selection || label}</span>
        <HugeiconsIcon icon={ArrowDown01Icon} size={15} className="catalog-picker-chevron" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="catalog-picker-position" sideOffset={8} align={sort ? 'end' : 'start'} collisionPadding={16}>
          <Popover.Popup className="catalog-picker-popup">
            <Popover.Title className="catalog-picker-heading">{label}</Popover.Title>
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
              {visibleOptions.map(option => (
                <Popover.Close
                  key={option.value}
                  className="catalog-picker-option"
                  aria-pressed={option.value === value}
                  onClick={() => onChange(option.value)}
                >
                  {option.leading}
                  <span>{option.label}</span>
                  {option.value === value && <HugeiconsIcon icon={Tick02Icon} size={17} aria-hidden="true" />}
                </Popover.Close>
              ))}
              {!visibleOptions.length && <p className="catalog-picker-empty">{emptyText}</p>}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
