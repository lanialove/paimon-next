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
}) {
  const [query, setQuery] = useState('');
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

  function isSelected(optionValue: string) {
    if (multiple) return optionValue === '' ? values.length === 0 : values.includes(optionValue);
    return optionValue === (value ?? '');
  }

  return (
    <Popover.Root onOpenChange={open => { if (open) setQuery(''); }}>
      <Popover.Trigger
        className="catalog-picker"
        data-active={(!sort && activeCount > 0) || undefined}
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
                if (multiple && option.value !== '') {
                  return (
                    <button
                      key={option.value}
                      type="button"
                      className="catalog-picker-option"
                      aria-pressed={selected}
                      onClick={() => onToggle!(option.value)}
                    >
                      {option.leading}
                      <span>{option.label}</span>
                      {selected && <HugeiconsIcon icon={Tick02Icon} size={17} className="catalog-picker-check" aria-hidden="true" />}
                    </button>
                  );
                }
                return (
                  <Popover.Close
                    key={option.value}
                    className="catalog-picker-option"
                    aria-pressed={selected}
                    onClick={() => onChange(!multiple && !sort && option.value && option.value === value ? '' : option.value)}
                  >
                    {option.leading}
                    <span>{option.label}</span>
                    {selected && <HugeiconsIcon icon={Tick02Icon} size={17} className="catalog-picker-check" aria-hidden="true" />}
                  </Popover.Close>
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
