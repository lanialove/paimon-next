import { PageState } from '../components/PageState';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Cancel01Icon, Copy01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { botCommandCategories, commandAnchor } from '../data/botCommands';
import avatar from '../assets/paimon-avatar.webp';
import { repository } from '../data/repository';
import type { BotCommand } from '../data/types';
import { ModalDialog } from '../components/ModalDialog';
import { Skeleton } from '../components/Skeleton';
import { StatusPill, type StatusPillNotice } from '../components/StatusPill';
import {
  CARD_VIEWPORT,
  CONTROL_SPRING,
  SITE_EASE,
  clearButtonMotion,
  emptyStateReveal,
  filterGridReveal,
  listRowReveal,
  pageHeroReveal,
  sectionReveal,
  tapMotion,
  toolbarReveal,
  useHoverNudge,
} from '../components/siteMotion';
import { visibleCommands, type CommandFilter } from './commandsCatalog';
import './commands.css';

function CommandGuide({ command, notice, manual, onCopy, onClose }: {
  command: BotCommand;
  notice: StatusPillNotice | null;
  manual: string | null;
  onCopy: (text: string, command: BotCommand) => void;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const manualField = useRef<HTMLInputElement>(null);
  const { value, reply, hint } = command.example;
  const exampleText = value ? `${command.name} ${value}` : command.name;

  useEffect(() => {
    if (!manual) return;
    manualField.current?.focus();
    manualField.current?.select();
  }, [manual]);

  return <ModalDialog
    size="wide"
    labelledBy="command-guide-title"
    descriptionId={hint ? 'command-guide-description' : undefined}
    className="command-guide-panel"
    above={<p className="command-guide-pill"><code>
      {command.name}{command.arguments && <> <span>{command.arguments}</span></>}
    </code></p>}
    overlay={<StatusPill notice={notice} placement="modal" />}
    onClose={onClose}
  >
    <section className="command-chat" aria-label="Пример переписки">
      <div className="command-chat-thread">
        <motion.div
          className="command-chat-sent"
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { type: 'tween', duration: 0.52, delay: 0.24, ease: SITE_EASE }}
        >
          <div className="command-chat-sent-line">
            <div className="command-chat-sent-content">
              <span className="command-chat-speaker">Вы</span>
              <code>{command.name}{value && <> <mark>{value}</mark></>}</code>
            </div>
            <img src="/assets/command-user-avatar.jpg" width="48" height="48" alt="" />
          </div>
        </motion.div>
        <motion.div
          className="command-chat-reply"
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { type: 'tween', duration: 0.52, delay: 0.72, ease: SITE_EASE }}
        >
          <img src={avatar} width="48" height="48" alt="" />
          <div>
            <span className="command-chat-speaker">Паймон</span>
            <p>{reply}</p>
          </div>
        </motion.div>
      </div>
    </section>
    <h2 id="command-guide-title" className="command-guide-title">{command.title}</h2>
    {hint && <p id="command-guide-description" className="command-guide-hint">{hint}</p>}
    <div className="command-guide-actions">
      <motion.button type="button" className="button button-light command-guide-copy" data-motion-control="" {...tapMotion(reduced)} onClick={() => onCopy(exampleText, command)}>
        <HugeiconsIcon icon={Copy01Icon} size={18} />
        {value ? 'Скопировать пример' : 'Скопировать команду'}
      </motion.button>
      {value && <motion.button type="button" className="button command-guide-copy-secondary" data-motion-control="" {...tapMotion(reduced)} onClick={() => onCopy(command.name, command)}>
        Только команду
      </motion.button>}
    </div>
    {manual && <label className="command-guide-manual">
      <span>Скопируйте вручную</span>
      <input ref={manualField} readOnly value={manual} onFocus={event => event.currentTarget.select()} />
    </label>}
  </ModalDialog>;
}

function CommandRowItem({
  command,
  anchor,
  isTarget,
  index,
  reduced,
  onOpen,
  onCopy,
}: {
  command: BotCommand;
  anchor: string;
  isTarget: boolean;
  index: number;
  reduced: boolean | null;
  onOpen: (command: BotCommand) => void;
  onCopy: (text: string, command: BotCommand) => void;
}) {
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced, 4);
  return (
    <motion.li
      className={isTarget ? 'command-item is-target' : 'command-item'}
      {...listRowReveal(reduced, index, 6, isTarget)}
    >
      <motion.button
        id={anchor}
        type="button"
        className="command-row"
        aria-label={`${command.title} — пример ${command.name}`}
        aria-haspopup="dialog"
        onClick={() => onOpen(command)}
        {...hoverProps}
        {...tapMotion(reduced)}
      >
        <span className="command-title">{command.title}</span>
        <code className="command-syntax">
          {command.name}{command.arguments && <> <span>{command.arguments}</span></>}
        </code>
        <motion.span className="command-open" animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
          <HugeiconsIcon icon={ArrowRight01Icon} size={20} aria-hidden="true" />
        </motion.span>
      </motion.button>
      <motion.button
        type="button"
        className="command-icon-button command-copy"
        aria-label={`Скопировать ${command.name}`}
        title={`Скопировать ${command.name}`}
        onClick={() => onCopy(command.name, command)}
        {...tapMotion(reduced)}
      >
        <HugeiconsIcon icon={Copy01Icon} size={19} />
      </motion.button>
    </motion.li>
  );
}

export function CommandsPage() {
  const reduced = useReducedMotion();
  const { hash } = useLocation();
  const searchField = useRef<HTMLInputElement>(null);
  const copyRequest = useRef(0);
  const pendingAnchor = useRef<string | null>(null);
  const [commands, setCommands] = useState<BotCommand[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CommandFilter>('all');
  const [selected, setSelected] = useState<BotCommand | null>(null);
  const [notice, setNotice] = useState<StatusPillNotice | null>(null);
  const [manual, setManual] = useState<string | null>(null);
  const target = hash.slice(1);

  useEffect(() => { document.title = 'Команды Паймон — Paimon'; }, []);

  useEffect(() => {
    let active = true;
    setFailed(false);
    repository.listBotCommands().then(list => {
      if (active) setCommands(list);
    }, () => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const targetNode = event.target;
      if (targetNode instanceof HTMLElement && targetNode.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('[data-search-open], dialog[open]')) return;
      event.preventDefault();
      searchField.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    pendingAnchor.current = target || null;
    if (!target) return;
    setQuery('');
    setCategory('all');
  }, [target]);

  useEffect(() => {
    const anchor = pendingAnchor.current;
    if (!anchor || !commands || category !== 'all' || query !== '') return;
    const row = document.getElementById(anchor);
    pendingAnchor.current = null;
    if (!row) return;
    row.scrollIntoView({ block: 'center' });
    const frame = window.requestAnimationFrame(() => row.focus({ preventScroll: true }));
    return () => window.cancelAnimationFrame(frame);
  }, [commands, category, query, hash]);

  useEffect(() => () => {
    copyRequest.current += 1;
  }, []);

  function showGuide(command: BotCommand | null) {
    copyRequest.current += 1;
    setNotice(null);
    setManual(null);
    setSelected(command);
  }

  async function copyCommand(text: string, command: BotCommand) {
    const request = ++copyRequest.current;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      if (request !== copyRequest.current) return;
      setManual(null);
      setNotice({ id: request, message: 'Скопировано', tone: 'success' });
    } catch {
      if (request !== copyRequest.current) return;
      setNotice(null);
      setSelected(command);
      setManual(text);
    }
  }

  function resetFilters() {
    setQuery('');
    setCategory('all');
    searchField.current?.focus();
  }

  const deferredQuery = useDeferredValue(query);
  const visible = useMemo(
    () => visibleCommands(commands ?? [], deferredQuery, category),
    [commands, deferredQuery, category],
  );
  const filters: { id: CommandFilter; label: string }[] = [
    { id: 'all', label: 'Все' },
    ...botCommandCategories,
  ];

  return <main id="main" className="commands-page">
    <header className="commands-intro">
      <motion.h1 {...pageHeroReveal(reduced, 0)}>Команды <em>Паймон</em></motion.h1>
      <motion.p className="commands-lead" {...pageHeroReveal(reduced, 0.08)}>Команды для участников Telegram-чата. <span>По нажатию на действие открывается пример.</span></motion.p>
    </header>

    <motion.form className="commands-search" role="search" onSubmit={event => event.preventDefault()} {...toolbarReveal(reduced, 0.12)}>
      <HugeiconsIcon className="commands-search-icon" icon={Search01Icon} size={18} aria-hidden="true" />
      <input
        ref={searchField}
        type="search"
        value={query}
        onChange={event => setQuery(event.target.value)}
        aria-label="Поиск по командам"
        aria-keyshortcuts="/"
        placeholder="Команда или действие"
        enterKeyHint="search"
      />
      <AnimatePresence initial={false}>
        {query ? <motion.button type="button" className="commands-search-clear" aria-label="Очистить поиск" {...clearButtonMotion(reduced)} onClick={() => { setQuery(''); searchField.current?.focus(); }}>
          <HugeiconsIcon icon={Cancel01Icon} size={16} aria-hidden="true" />
        </motion.button> : <kbd aria-hidden="true">/</kbd>}
      </AnimatePresence>
    </motion.form>

    <motion.fieldset className="commands-filters" {...toolbarReveal(reduced, 0.16)}>
      <legend className="sr-only">Категории команд</legend>
      {filters.map(filter => <motion.label className="commands-filter" key={filter.id} {...tapMotion(reduced)}>
        <input
          type="radio"
          name="command-category"
          checked={category === filter.id}
          onChange={() => setCategory(filter.id)}
        />
        <span>{filter.label}</span>
      </motion.label>)}
    </motion.fieldset>

    {failed && <PageState kind="error" heading="h2" onRetry={() => setAttempt(value => value + 1)} />}
    {!failed && !commands && <CommandsLoadingSkeleton />}
    {commands && visible.length === 0 && <motion.div className="commands-empty" role="status" {...emptyStateReveal(reduced)}>
      <p>Ничего не нашлось</p>
      {(query || category !== 'all') && <motion.button type="button" className="button button-light" data-motion-control="" {...tapMotion(reduced)} onClick={resetFilters}>Сбросить фильтры</motion.button>}
    </motion.div>}

    {commands && visible.length > 0 && <motion.div key={category} {...filterGridReveal(reduced)}>
      {botCommandCategories.map(group => {
        const items = visible.filter(command => command.category === group.id);
        if (!items.length) return null;
        return <motion.section className="commands-group" key={group.id} aria-labelledby={`commands-${group.id}`}
          {...sectionReveal(reduced, 0, { skip: Boolean(target), viewport: CARD_VIEWPORT })}>
          <h2 id={`commands-${group.id}`}>{group.label}</h2>
          <p>{group.summary}</p>
          <ul className="command-list">
            {items.map((command, index) => {
              const anchor = commandAnchor(command);
              return (
                <CommandRowItem
                  key={command.name}
                  command={command}
                  anchor={anchor}
                  isTarget={target === anchor}
                  index={index}
                  reduced={reduced}
                  onOpen={showGuide}
                  onCopy={copyCommand}
                />
              );
            })}
          </ul>
        </motion.section>;
      })}
    </motion.div>}

    <p className="commands-back"><Link to="/help">Центр помощи</Link></p>
    {!selected && <StatusPill notice={notice} placement="commands" />}
    <AnimatePresence>
      {selected && <CommandGuide key={selected.name} command={selected} notice={notice} manual={manual}
        onCopy={copyCommand} onClose={() => showGuide(null)} />}
    </AnimatePresence>
  </main>;
}

function CommandsLoadingSkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">Загрузка команд</span>
      {[4, 3].map((rows, groupIndex) => (
        <section className="commands-group" key={groupIndex} aria-hidden="true">
          <Skeleton width="12rem" height="1.95rem" />
          <Skeleton width="min(26rem, 85%)" height="1.05rem" style={{ margin: '0.55rem 0 1.25rem' }} />
          <ul className="command-list">
            {Array.from({ length: rows }, (_, rowIndex) => (
              <li className="command-item command-item--skeleton" key={rowIndex}>
                <div className="command-row">
                  <Skeleton width={`${48 + ((rowIndex * 17 + groupIndex * 13) % 34)}%`} height="1.3rem" />
                  <Skeleton width="7.5rem" height="1rem" />
                </div>
                <Skeleton width="44px" height="44px" shape="circle" />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
