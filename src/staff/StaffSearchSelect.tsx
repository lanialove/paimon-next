import { useEffect, useMemo, useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, Search01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { SmoothImage } from '../components/SmoothImage';
import { Skeleton } from '../components/Skeleton';

export type StaffSearchSelectOption = {
  value: string;
  label: string;
  description?: string;
  image?: string | null;
};

export function StaffSearchSelect({
  label,
  value,
  options,
  selectedOption,
  onChange,
  loadOptions,
  placeholder = 'Выберите значение',
  searchPlaceholder = 'Поиск',
  emptyText = 'Ничего не найдено',
  disabled = false,
}: {
  label: string;
  value: string;
  options: StaffSearchSelectOption[];
  selectedOption?: StaffSearchSelectOption;
  onChange: (option: StaffSearchSelectOption) => void;
  loadOptions?: (query: string, signal: AbortSignal) => Promise<StaffSearchSelectOption[]>;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [remoteOptions, setRemoteOptions] = useState<StaffSearchSelectOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const selected = selectedOption?.value === value
    ? selectedOption
    : options.find(option => option.value === value) ?? remoteOptions.find(option => option.value === value);

  useEffect(() => {
    if (!open || !loadOptions) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const timer = window.setTimeout(async () => {
      try {
        setRemoteOptions(await loadOptions(query, controller.signal));
      } catch (reason) {
        if (controller.signal.aborted) return;
        setRemoteOptions([]);
        setError(reason instanceof Error ? reason.message : 'Не удалось выполнить поиск');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, query ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadOptions, open, query]);

  const visibleOptions = useMemo(() => {
    if (loadOptions) return remoteOptions;
    const term = query.trim().toLocaleLowerCase('ru');
    if (!term) return options;
    return options.filter(option => `${option.label} ${option.description ?? ''}`.toLocaleLowerCase('ru').includes(term));
  }, [loadOptions, options, query, remoteOptions]);

  return <div className="staff-search-select-field">
    <span className="staff-search-select-label">{label}</span>
    <Popover.Root open={open} onOpenChange={nextOpen => {
      setOpen(nextOpen);
      if (nextOpen) setQuery('');
    }}>
      <Popover.Trigger
        type="button"
        className="staff-search-select-trigger"
        disabled={disabled}
        aria-label={`${label}: ${selected?.label ?? placeholder}`}
      >
        <span>{selected?.label ?? placeholder}</span>
        <HugeiconsIcon icon={ArrowDown01Icon} size={16} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="staff-search-select-position" sideOffset={8} collisionPadding={16}>
          <Popover.Popup className="staff-search-select-popup">
            <Popover.Title className="sr-only">{label}</Popover.Title>
            <div className="staff-search-select-search">
              <HugeiconsIcon icon={Search01Icon} size={17} aria-hidden="true" />
              <input
                type="search"
                value={query}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                onChange={event => setQuery(event.target.value)}
              />
            </div>
            <div className="staff-search-select-options" aria-busy={loading}>
              {visibleOptions.map(option => <Popover.Close
                type="button"
                className="staff-search-select-option"
                key={option.value}
                aria-pressed={option.value === value}
                onClick={() => onChange(option)}
              >
                {option.image && <SmoothImage src={option.image} alt="" width={40} height={40} />}
                <span><strong>{option.label}</strong>{option.description && <small>{option.description}</small>}</span>
                {option.value === value && <HugeiconsIcon icon={Tick02Icon} size={17} aria-hidden="true" />}
              </Popover.Close>)}
              {loading && <div className="staff-search-select-state" aria-busy="true">
                <span className="sr-only" role="status">Ищем…</span>
                <Skeleton height="2.4rem" />
                <Skeleton height="2.4rem" />
                <Skeleton height="2.4rem" />
              </div>}
              {!loading && error && <p className="staff-search-select-state" role="alert">{error}</p>}
              {!loading && !error && !visibleOptions.length && <p className="staff-search-select-state">{emptyText}</p>}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}
