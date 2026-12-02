import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { useSearchParams } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft01Icon,
  ArrowUp01Icon,
  Calendar03Icon,
  Cancel01Icon,
  FocusPointIcon,
  InformationCircleIcon,
  Layers01Icon,
  MinusSignIcon,
  PlusSignIcon,
  Search01Icon,
  ShuffleIcon,
  SparklesIcon,
  Target02Icon,
  Tick02Icon,
} from '@hugeicons/core-free-icons';
import { Skeleton } from '../components/Skeleton';
import { InsightGraph, type InsightGraphHandle } from './InsightGraph';
import { loadInsights } from './loadInsights';
import {
  buildClusterSummary,
  clusterColorIndex,
  computeInsightsHighlights,
  formatAuthorCount,
  formatConnectionCount,
  formatCount,
  formatMessages,
  formatSharePercent,
  formatWordCount,
} from './insightsAnalytics';
import { repository } from '../data/repository';
import type { InsightNode, InsightsResponse } from '../data/types';
import './insights.css';

type PopoverKind = 'search' | 'period' | 'clusters' | 'info' | null;

export function defaultInsightWord(nodes: InsightNode[]) {
  const ordered = [...nodes].sort((a, b) => b.count - a.count);
  return ordered.find(node => node.word.toLocaleLowerCase('ru') === 'геншин')
    ?? ordered.find(node => node.related.length > 0) ?? ordered[0];
}

export function insightNeighbours(node: InsightNode, nodes: InsightNode[]) {
  const words = new Set(nodes.map(item => item.word));
  return [...node.related].filter(item => words.has(item.word)).sort((a, b) => b.score - a.score).slice(0, 6);
}

function periodTitle(period: string) {
  return period === 'all' ? 'За всё время' : period;
}

function periodCompact(period: string) {
  return period === 'all' ? 'Всё время' : period;
}

function InsightsSkeleton() {
  return (
    <div className="insights-loading" aria-busy="true" aria-label="Загружается карта чата">
      <div className="insights-skeleton-nodes" aria-hidden="true">
        <Skeleton width={22} height={22} shape="circle" surface="subtle" />
        <Skeleton width={16} height={16} shape="circle" surface="subtle" />
        <Skeleton width={28} height={28} shape="circle" surface="subtle" />
        <Skeleton width={18} height={18} shape="circle" surface="subtle" />
        <Skeleton width={24} height={24} shape="circle" surface="subtle" />
      </div>
      <div className="insights-dock-skeleton" aria-hidden="true">
        <Skeleton width={292} height={48} shape="pill" />
        <Skeleton width={132} height={48} shape="pill" />
      </div>
    </div>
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

export function InsightsPage() {
  const [params, setParams] = useSearchParams();
  const reduced = useReducedMotion();
  const period = params.get('period') || 'all';
  const word = params.get('word');

  const [data, setData] = useState<{ period: string; value: InsightsResponse } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [openPopover, setOpenPopover] = useState<PopoverKind>(null);
  const [hoveredWord, setHoveredWord] = useState<string | null>(null);
  const [activeCluster, setActiveCluster] = useState<number | null>(null);
  const [trail, setTrail] = useState<string[]>([]);
  const [overviewDismissed, setOverviewDismissed] = useState(false);

  const graphRef = useRef<InsightGraphHandle>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const periodTriggerRef = useRef<HTMLButtonElement>(null);
  const clustersTriggerRef = useRef<HTMLButtonElement>(null);
  const infoTriggerRef = useRef<HTMLButtonElement>(null);
  const focusPopoverOnOpenRef = useRef<'search' | 'period' | 'clusters' | null>(null);

  const searchPopoverId = useId();
  const periodPopoverId = useId();
  const clustersPopoverId = useId();
  const infoPopoverId = useId();

  useEffect(() => {
    document.title = 'Карта чата — Paimon';
  }, []);

  useEffect(() => {
    setFailed(false);
    return loadInsights(
      period,
      repository.getInsights,
      value => setData({ period, value }),
      () => setFailed(true),
    );
  }, [period, attempt]);

  const current = data?.period === period ? data.value : null;
  const nodes = useMemo(() => current?.insights.map.nodes ?? [], [current]);
  const edges = useMemo(() => current?.insights.map.edges ?? [], [current]);
  const nodeByWord = useMemo(() => new Map(nodes.map(node => [node.word, node])), [nodes]);

  const selected = useMemo(
    () => (word ? nodes.find(node => node.word.toLocaleLowerCase('ru') === word.toLocaleLowerCase('ru')) : undefined),
    [nodes, word],
  );

  const { orderMap, clusters } = useMemo(() => buildClusterSummary(nodes), [nodes]);
  const clusterById = useMemo(() => new Map(clusters.map(cluster => [cluster.id, cluster])), [clusters]);
  const highlights = useMemo(() => computeInsightsHighlights(nodes, edges), [nodes, edges]);

  const availablePeriods = useMemo(() => {
    const rawYears = current?.years ?? data?.value.years ?? [];
    const yearsDesc = [...rawYears].sort((a, b) => b.localeCompare(a));
    const list = ['all', ...yearsDesc];
    if (!list.includes(period)) list.push(period);
    return list;
  }, [current, data, period]);

  const popular = useMemo(
    () => [...nodes].sort((a, b) => b.count - a.count).slice(0, 8),
    [nodes],
  );

  const matches = useMemo(() => {
    const clean = query.trim().toLocaleLowerCase('ru');
    if (!clean) return popular;
    return nodes
      .filter(node => node.word.toLocaleLowerCase('ru').includes(clean))
      .sort((a, b) => b.count - a.count);
  }, [nodes, popular, query]);

  const neighbours = useMemo(() => {
    if (!selected) return [];
    return edges
      .filter(edge => edge.source === selected.word || edge.target === selected.word)
      .map(edge => {
        const targetWord = edge.source === selected.word ? edge.target : edge.source;
        const targetNode = nodeByWord.get(targetWord);
        return {
          word: targetWord,
          count: edge.count,
          score: edge.score,
          strength: edge.strength ?? edge.score,
          colorIndex: clusterColorIndex(targetNode?.community, orderMap),
        };
      })
      .sort((a, b) => b.strength - a.strength || b.count - a.count);
  }, [edges, nodeByWord, orderMap, selected]);

  const maxNeighbourStrength = useMemo(
    () => Math.max(...neighbours.map(item => item.strength), 0.001),
    [neighbours],
  );

  const update = useCallback((nextPeriod: string, nextWord: string | null, replace = false) => {
    const next = new URLSearchParams();
    next.set('period', nextPeriod);
    if (nextWord) next.set('word', nextWord);
    setParams(next, { replace });
  }, [setParams]);

  const closePopover = useCallback((restoreFocus = false) => {
    setOpenPopover(prev => {
      if (restoreFocus && prev) {
        const trigger = prev === 'search'
          ? searchTriggerRef.current
          : prev === 'period'
            ? periodTriggerRef.current
            : prev === 'clusters'
              ? clustersTriggerRef.current
              : infoTriggerRef.current;
        requestAnimationFrame(() => trigger?.focus());
      }
      return null;
    });
  }, []);

  const choose = useCallback((nextWord: string, options?: { pushTrail?: boolean }) => {
    const targetNode = nodeByWord.get(nextWord);
    if (options?.pushTrail && selected && selected.word !== nextWord) {
      setTrail(prev => (prev[prev.length - 1] === selected.word ? prev : [...prev, selected.word]));
    } else if (!options?.pushTrail) {
      setTrail([]);
    }
    if (activeCluster !== null && targetNode && (targetNode.community ?? 0) !== activeCluster) {
      setActiveCluster(null);
    }
    setQuery('');
    setHoveredWord(null);
    setOpenPopover(null);
    if (selected?.word !== nextWord || !word) {
      update(period, nextWord);
    }
  }, [activeCluster, nodeByWord, period, selected, update, word]);

  const clearSelection = useCallback(() => {
    setTrail([]);
    setHoveredWord(null);
    update(period, null);
  }, [period, update]);

  const goBackInTrail = useCallback(() => {
    if (!trail.length) return;
    const prevWord = trail[trail.length - 1];
    setTrail(currentTrail => currentTrail.slice(0, -1));
    setHoveredWord(null);
    update(period, prevWord);
  }, [period, trail, update]);

  const choosePeriod = useCallback((nextPeriod: string) => {
    setQuery('');
    setHoveredWord(null);
    setActiveCluster(null);
    setTrail([]);
    setOpenPopover(null);
    update(nextPeriod, selected?.word ?? word);
  }, [selected, update, word]);

  const toggleCluster = useCallback((clusterId: number | null) => {
    setHoveredWord(null);
    setOpenPopover(null);
    if (clusterId === null || activeCluster === clusterId) {
      setActiveCluster(null);
      if (!selected) graphRef.current?.resetView();
      return;
    }
    if (selected) {
      setTrail([]);
      update(period, null);
    }
    setActiveCluster(clusterId);
    requestAnimationFrame(() => graphRef.current?.focusCluster(clusterId));
  }, [activeCluster, period, selected, update]);

  const pickRandomWord = useCallback(() => {
    if (!nodes.length) return;
    const pool = selected && nodes.length > 1
      ? nodes.filter(node => node.word !== selected.word)
      : nodes;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (picked) choose(picked.word);
  }, [choose, nodes, selected]);

  useEffect(() => {
    if (current && word && !selected) {
      setTrail([]);
      update(period, null, true);
    }
  }, [current, period, selected, update, word]);

  useEffect(() => {
    setTrail(prev => prev.filter(item => nodeByWord.has(item)));
  }, [nodeByWord]);

  useEffect(() => {
    if (!openPopover) return;
    if (openPopover === 'search') {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    } else if (focusPopoverOnOpenRef.current === openPopover) {
      focusPopoverOnOpenRef.current = null;
      requestAnimationFrame(() => {
        const firstButton = popoverRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)');
        firstButton?.focus();
      });
    }
  }, [openPopover]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (openPopover && !dockRef.current?.contains(event.target as Node)) {
        setOpenPopover(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector('[data-search-open]')) return;
      if (event.key === 'Escape') {
        if (openPopover) {
          event.preventDefault();
          closePopover(true);
        } else if (word) {
          event.preventDefault();
          clearSelection();
        } else if (activeCluster !== null) {
          event.preventDefault();
          setActiveCluster(null);
        }
        return;
      }
      if (
        event.key === '/'
        && !event.ctrlKey
        && !event.metaKey
        && !event.altKey
        && current
        && nodes.length > 0
      ) {
        const target = event.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
          return;
        }
        event.preventDefault();
        setOpenPopover('search');
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeCluster, clearSelection, closePopover, current, nodes.length, openPopover, word]);

  const activeClusterObj = activeCluster !== null ? clusterById.get(activeCluster) : undefined;
  const selectedCluster = selected ? clusterById.get(selected.community ?? 0) : undefined;
  const selectedRank = selected ? highlights.rankMap.get(selected.word) : undefined;
  const totalMessages = current?.insights.messages;
  const totalAuthors = current?.insights.authors;
  const totalWords = current?.insights.words;
  const panelTransition = reduced ? { duration: 0 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <main id="main" className="insights-page">
      <h1 className="sr-only">Карта чата</h1>

      {!current && !failed ? (
        <InsightsSkeleton />
      ) : failed ? (
        <div className="insights-state surface-panel" role="alert">
          <h2>Не удалось загрузить карту</h2>
          <p>Проверьте соединение и попробуйте ещё раз.</p>
          <button type="button" className="button button-light" onClick={() => setAttempt(value => value + 1)}>
            Повторить
          </button>
        </div>
      ) : current && (
        <>
          {nodes.length === 0 ? (
            <div className="insights-state surface-panel">
              <h2>За этот период слов пока нет</h2>
              <p>Выберите другой период на нижней панели.</p>
            </div>
          ) : (
            <InsightGraph
              ref={graphRef}
              nodes={nodes}
              edges={edges}
              selected={selected?.word ?? null}
              hoveredWord={hoveredWord}
              onHoverWord={setHoveredWord}
              activeCluster={activeCluster}
              clusterOrder={orderMap}
              period={period}
              hasDetailsPanel={Boolean(selected)}
              overviewOpen={!selected && !overviewDismissed}
              onChoose={chosen => choose(chosen, { pushTrail: Boolean(selected) })}
              onBackgroundClick={() => setOpenPopover(null)}
            >
              <AnimatePresence>
                {!selected && !overviewDismissed && (
                  <motion.section
                    key="overview"
                    className="insights-overview surface-panel"
                    aria-label="Обзор карты чата"
                    initial={reduced ? false : { opacity: 0, y: -10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
                    transition={panelTransition}
                  >
                    <div className="insights-overview-head">
                      <div>
                        <h2>Карта чата</h2>
                        <span className="insights-period-chip">{periodTitle(period)}</span>
                      </div>
                      <button
                        type="button"
                        className="insights-icon-close"
                        aria-label="Скрыть обзор"
                        onClick={() => setOverviewDismissed(true)}
                      >
                        <HugeiconsIcon icon={Cancel01Icon} size={16} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="insights-overview-stats">
                      {typeof totalMessages === 'number' && (
                        <div className="insights-stat-box">
                          <strong>{formatCount(totalMessages)}</strong>
                          <span>сообщений</span>
                        </div>
                      )}
                      {typeof totalAuthors === 'number' && (
                        <div className="insights-stat-box">
                          <strong>{formatCount(totalAuthors)}</strong>
                          <span>{formatAuthorCount(totalAuthors).replace(/^\S+\s+/, '')}</span>
                        </div>
                      )}
                      <div className="insights-stat-box">
                        <strong>{formatCount(nodes.length)}</strong>
                        <span>{formatWordCount(nodes.length).replace(/^\S+\s+/, '')}</span>
                      </div>
                    </div>

                    {(highlights.strongestPair || highlights.mainHub) && (
                      <div className="insights-overview-section">
                        <h3>С чего начать</h3>
                        <div className="insights-hooks">
                          {highlights.strongestPair && (
                            <button
                              type="button"
                              className="insights-hook-btn"
                              onClick={() => choose(highlights.strongestPair!.source)}
                            >
                              <HugeiconsIcon icon={SparklesIcon} size={16} className="insights-hook-icon" aria-hidden="true" />
                              <span className="insights-hook-copy">
                                <strong>{highlights.strongestPair.source} ↔ {highlights.strongestPair.target}</strong>
                                <small>{formatMessages(highlights.strongestPair.count, true)}</small>
                              </span>
                            </button>
                          )}
                          {highlights.mainHub && (
                            <button
                              type="button"
                              className="insights-hook-btn"
                              onClick={() => choose(highlights.mainHub!.word)}
                            >
                              <HugeiconsIcon icon={Target02Icon} size={16} className="insights-hook-icon" aria-hidden="true" />
                              <span className="insights-hook-copy">
                                <strong>Центр «{highlights.mainHub.word}»</strong>
                                <small>{formatConnectionCount(highlights.mainHub.degree)}</small>
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {clusters.length > 0 && (
                      <div className="insights-overview-section">
                        <h3>Темы переписки</h3>
                        <div className="insights-cluster-chips">
                          {clusters.slice(0, 4).map(cluster => (
                            <button
                              key={cluster.id}
                              type="button"
                              className={'insights-cluster-chip' + (activeCluster === cluster.id ? ' is-active' : '')}
                              aria-pressed={activeCluster === cluster.id}
                              style={{ '--cluster-color': `var(--cluster-${cluster.colorIndex})` } as CSSProperties}
                              onClick={() => toggleCluster(cluster.id)}
                            >
                              <span className="insights-swatch" aria-hidden="true" />
                              <span>{cluster.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.section>
                )}
              </AnimatePresence>

              {!selected && (
                <div className="insights-top-strip">
                  {overviewDismissed && (
                    <button
                      type="button"
                      className="insights-restore-overview island"
                      onClick={() => setOverviewDismissed(false)}
                    >
                      <HugeiconsIcon icon={SparklesIcon} size={15} aria-hidden="true" />
                      <span>Обзор карты</span>
                    </button>
                  )}
                  <div className="insights-mobile-meta island" aria-label="Сводка периода">
                    {typeof totalMessages === 'number' ? (
                      <span className="insights-mobile-meta-count">{formatCount(totalMessages)} сообщ.</span>
                    ) : (
                      <span>{formatWordCount(nodes.length)}</span>
                    )}
                  </div>
                </div>
              )}

              <AnimatePresence>
                {selected && (
                  <motion.aside
                    key={selected.word}
                    className="insights-details surface-panel"
                    aria-label={'Связи слова ' + selected.word}
                    initial={reduced ? false : { opacity: 0, x: 14, scale: 0.98 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, x: 10, scale: 0.98 }}
                    transition={panelTransition}
                  >
                    {trail.length > 0 && (
                      <button type="button" className="insights-back-link" onClick={goBackInTrail}>
                        <HugeiconsIcon icon={ArrowLeft01Icon} size={15} aria-hidden="true" />
                        <span>Назад к «{trail[trail.length - 1]}»</span>
                      </button>
                    )}

                    <div className="insights-details-top">
                      {selectedCluster ? (
                        <button
                          type="button"
                          className="insights-cluster-pill"
                          style={{ '--cluster-color': `var(--cluster-${selectedCluster.colorIndex})` } as CSSProperties}
                          onClick={() => toggleCluster(selectedCluster.id)}
                        >
                          <span className="insights-swatch" aria-hidden="true" />
                          <span>{selectedCluster.label}</span>
                        </button>
                      ) : <span />}
                      <button
                        type="button"
                        className="insights-icon-close"
                        aria-label="Закрыть сведения"
                        onClick={clearSelection}
                      >
                        <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
                      </button>
                    </div>

                    <h2>{selected.word}</h2>

                    <div className="insights-metrics">
                      <div className="insights-metric">
                        <strong>{formatCount(selected.count)}</strong>
                        <span>{selectedRank ? `#${selectedRank} из ${nodes.length}` : 'упоминаний'}</span>
                      </div>
                      <div className="insights-metric">
                        <strong>{neighbours.length}</strong>
                        <span>{formatConnectionCount(neighbours.length).replace(/^\S+\s+/, '')}</span>
                      </div>
                      {typeof totalMessages === 'number' && totalMessages > 0 ? (
                        <div className="insights-metric">
                          <strong>{formatSharePercent(selected.count, totalMessages, true)}</strong>
                          <span>сообщений</span>
                        </div>
                      ) : selectedCluster ? (
                        <div className="insights-metric">
                          <strong>{selectedCluster.count}</strong>
                          <span>слов в теме</span>
                        </div>
                      ) : null}
                    </div>

                    <h3>Чаще всего рядом</h3>
                    {neighbours.length ? (
                      <ul className="insights-rel-list">
                        {neighbours.map(item => {
                          const share = formatSharePercent(item.count, selected.count);
                          const fillRatio = Math.max(0.08, item.strength / maxNeighbourStrength);
                          return (
                            <li key={item.word}>
                              <button
                                type="button"
                                className={hoveredWord === item.word ? 'is-highlighted' : undefined}
                                style={{ '--cluster-color': `var(--cluster-${item.colorIndex})` } as CSSProperties}
                                onPointerEnter={() => setHoveredWord(item.word)}
                                onPointerLeave={() => setHoveredWord(null)}
                                onFocus={() => setHoveredWord(item.word)}
                                onBlur={() => setHoveredWord(null)}
                                onClick={() => choose(item.word, { pushTrail: true })}
                              >
                                <span className="insights-rel-head">
                                  <span className="insights-rel-word">
                                    <span className="insights-swatch" aria-hidden="true" />
                                    <strong>{item.word}</strong>
                                  </span>
                                  <span className="insights-rel-counts">
                                    <span>{formatMessages(item.count, true)}</span>
                                    <span className="insights-rel-share">{share}</span>
                                  </span>
                                </span>
                                <span className="insights-rel-bar" aria-hidden="true">
                                  <span style={{ width: `${Math.round(fillRatio * 100)}%` }} />
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="insights-empty-rel">У этого слова в выбранном периоде нет прямых связей.</p>
                    )}
                  </motion.aside>
                )}
              </AnimatePresence>
            </InsightGraph>
          )}

          <div className="insights-dock" ref={dockRef}>
            <AnimatePresence mode="wait">
              {openPopover === 'search' && (
                <motion.div
                  key="popover-search"
                  ref={popoverRef}
                  id={searchPopoverId}
                  className="insights-popover insights-search-popover surface-panel"
                  role="region"
                  aria-label="Поиск слова на карте"
                  initial={reduced ? false : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                  transition={panelTransition}
                >
                  <div className="insights-search-box">
                    <HugeiconsIcon icon={Search01Icon} size={17} className="insights-search-icon" aria-hidden="true" />
                    <label className="sr-only" htmlFor="insights-search">Найти слово</label>
                    <input
                      ref={searchInputRef}
                      id="insights-search"
                      type="search"
                      value={query}
                      placeholder="Найти слово на карте…"
                      autoComplete="off"
                      onChange={event => setQuery(event.target.value)}
                      onKeyDown={event => {
                        if (event.key === 'ArrowDown' && matches.length) {
                          event.preventDefault();
                          popoverRef.current?.querySelector<HTMLButtonElement>('.insights-search-list button')?.focus();
                        } else if (event.key === 'Enter' && matches.length) {
                          event.preventDefault();
                          choose(matches[0].word);
                        }
                      }}
                    />
                    {query && (
                      <button
                        type="button"
                        className="insights-search-clear"
                        aria-label="Очистить поиск"
                        onClick={() => {
                          setQuery('');
                          searchInputRef.current?.focus();
                        }}
                      >
                        <HugeiconsIcon icon={Cancel01Icon} size={15} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <div className="insights-popover-caption">
                    {query.trim() ? `Совпадения (${matches.length})` : 'Частые слова периода'}
                  </div>
                  {matches.length ? (
                    <ul
                      className="insights-popover-list insights-search-list"
                      onKeyDown={event => handleMenuListKeyDown(event, () => setOpenPopover(null))}
                    >
                      {matches.map(node => {
                        const colorIdx = clusterColorIndex(node.community, orderMap);
                        const active = selected?.word === node.word;
                        return (
                          <li key={node.word}>
                            <button
                              type="button"
                              className={'insights-menu-row' + (active ? ' is-selected' : '')}
                              style={{ '--cluster-color': `var(--cluster-${colorIdx})` } as CSSProperties}
                              onClick={() => choose(node.word)}
                            >
                              <span className="insights-swatch" aria-hidden="true" />
                              <span className="insights-menu-label">{node.word}</span>
                              <span className="insights-menu-value">{formatMessages(node.count)}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="insights-popover-empty" role="status">
                      На карте этого периода ничего не найдено. Попробуйте другое слово.
                    </p>
                  )}
                </motion.div>
              )}

              {openPopover === 'period' && (
                <motion.div
                  key="popover-period"
                  ref={popoverRef}
                  id={periodPopoverId}
                  className="insights-popover insights-menu-popover surface-panel"
                  initial={reduced ? false : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                  transition={panelTransition}
                >
                  <div className="insights-popover-caption">Период статистики</div>
                  <div
                    role="menu"
                    aria-label="Выбор периода"
                    className="insights-popover-list"
                    onKeyDown={event => handleMenuListKeyDown(event, () => setOpenPopover(null))}
                  >
                    {availablePeriods.map(option => {
                      const active = option === period;
                      return (
                        <button
                          key={option}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          className={'insights-menu-row' + (active ? ' is-selected' : '')}
                          onClick={() => choosePeriod(option)}
                        >
                          <HugeiconsIcon icon={Calendar03Icon} size={16} className="insights-menu-icon" aria-hidden="true" />
                          <span className="insights-menu-label">{periodTitle(option)}</span>
                          {active && <HugeiconsIcon icon={Tick02Icon} size={16} className="insights-menu-tick" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {openPopover === 'clusters' && (
                <motion.div
                  key="popover-clusters"
                  ref={popoverRef}
                  id={clustersPopoverId}
                  className="insights-popover insights-menu-popover surface-panel"
                  initial={reduced ? false : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                  transition={panelTransition}
                >
                  <div className="insights-popover-caption">Темы переписки</div>
                  <div
                    role="menu"
                    aria-label="Темы переписки"
                    className="insights-popover-list"
                    onKeyDown={event => handleMenuListKeyDown(event, () => setOpenPopover(null))}
                  >
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={activeCluster === null}
                      className={'insights-menu-row' + (activeCluster === null ? ' is-selected' : '')}
                      onClick={() => toggleCluster(null)}
                    >
                      <HugeiconsIcon icon={Layers01Icon} size={16} className="insights-menu-icon" aria-hidden="true" />
                      <span className="insights-menu-label">Все темы</span>
                      <span className="insights-menu-value">{formatWordCount(nodes.length)}</span>
                      {activeCluster === null && <HugeiconsIcon icon={Tick02Icon} size={16} className="insights-menu-tick" aria-hidden="true" />}
                    </button>
                    {clusters.map(cluster => {
                      const active = activeCluster === cluster.id;
                      return (
                        <button
                          key={cluster.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          className={'insights-menu-row' + (active ? ' is-selected' : '')}
                          style={{ '--cluster-color': `var(--cluster-${cluster.colorIndex})` } as CSSProperties}
                          onClick={() => toggleCluster(cluster.id)}
                        >
                          <span className="insights-swatch" aria-hidden="true" />
                          <span className="insights-menu-label">{cluster.label}</span>
                          <span className="insights-menu-value">{formatWordCount(cluster.count)}</span>
                          {active && <HugeiconsIcon icon={Tick02Icon} size={16} className="insights-menu-tick" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {openPopover === 'info' && (
                <motion.div
                  key="popover-info"
                  ref={popoverRef}
                  id={infoPopoverId}
                  className="insights-popover insights-info-popover surface-panel"
                  role="region"
                  aria-label="О данных карты"
                  initial={reduced ? false : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
                  transition={panelTransition}
                >
                  <div className="insights-info-head">
                    <h3>О данных карты</h3>
                    <button
                      type="button"
                      className="insights-icon-close"
                      aria-label="Закрыть справку"
                      onClick={() => closePopover(true)}
                    >
                      <HugeiconsIcon icon={Cancel01Icon} size={16} aria-hidden="true" />
                    </button>
                  </div>
                  <dl className="insights-info-dl">
                    <div>
                      <dt>Выгрузка</dt>
                      <dd>{current.insights.date_range || 'нет данных'}</dd>
                    </div>
                    {typeof totalMessages === 'number' && (
                      <div>
                        <dt>Сообщений</dt>
                        <dd>{formatCount(totalMessages)}</dd>
                      </div>
                    )}
                    {typeof totalWords === 'number' && (
                      <div>
                        <dt>Всего слов</dt>
                        <dd>{formatCount(totalWords)}</dd>
                      </div>
                    )}
                    {typeof totalAuthors === 'number' && (
                      <div>
                        <dt>Авторов</dt>
                        <dd>{formatCount(totalAuthors)}</dd>
                      </div>
                    )}
                    <div>
                      <dt>На карте</dt>
                      <dd>{formatWordCount(nodes.length)}, {formatConnectionCount(edges.length)}</dd>
                    </div>
                  </dl>
                  <ul className="insights-info-legend">
                    <li>Размер точки показывает, как часто слово встречается в чате.</li>
                    <li>Толщина линии показывает силу связи: как часто слова оказывались в одном сообщении.</li>
                    <li>Цвет объединяет слова из одной темы переписки; сейчас показаны топ-слова выгрузки.</li>
                  </ul>
                </motion.div>
              )}

              {!openPopover && !selected && activeClusterObj && (
                <motion.div
                  key="active-cluster-chip"
                  className="insights-active-cluster island"
                  style={{ '--cluster-color': `var(--cluster-${activeClusterObj.colorIndex})` } as CSSProperties}
                  initial={reduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  transition={panelTransition}
                >
                  <span className="insights-swatch" aria-hidden="true" />
                  <span>Тема: {activeClusterObj.label}</span>
                  <button
                    type="button"
                    aria-label="Сбросить фильтр темы"
                    onClick={() => toggleCluster(null)}
                  >
                    <HugeiconsIcon icon={Cancel01Icon} size={14} aria-hidden="true" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="insights-dock-row">
              <div className="insights-pill island">
                <button
                  ref={searchTriggerRef}
                  type="button"
                  className={'insights-dock-btn' + (openPopover === 'search' ? ' is-open' : '')}
                  aria-label="Найти слово"
                  aria-expanded={openPopover === 'search'}
                  aria-controls={searchPopoverId}
                  onClick={() => setOpenPopover(prev => (prev === 'search' ? null : 'search'))}
                >
                  <HugeiconsIcon icon={Search01Icon} size={18} aria-hidden="true" />
                  <span className="insights-btn-text">Поиск</span>
                </button>

                <button
                  ref={periodTriggerRef}
                  type="button"
                  className={'insights-dock-btn insights-dock-period' + (openPopover === 'period' ? ' is-open' : '')}
                  aria-label={`Период: ${periodTitle(period)}`}
                  aria-haspopup="menu"
                  aria-expanded={openPopover === 'period'}
                  aria-controls={periodPopoverId}
                  onClick={() => setOpenPopover(prev => (prev === 'period' ? null : 'period'))}
                  onKeyDown={event => {
                    if (event.key === 'ArrowDown' && openPopover !== 'period') {
                      event.preventDefault();
                      focusPopoverOnOpenRef.current = 'period';
                      setOpenPopover('period');
                    }
                  }}
                >
                  <HugeiconsIcon icon={Calendar03Icon} size={18} aria-hidden="true" />
                  <span>{periodCompact(period)}</span>
                  <HugeiconsIcon icon={ArrowUp01Icon} size={14} className="insights-chevron" aria-hidden="true" />
                </button>

                <button
                  ref={clustersTriggerRef}
                  type="button"
                  className={
                    'insights-dock-btn'
                    + (openPopover === 'clusters' ? ' is-open' : '')
                    + (activeCluster !== null ? ' has-filter' : '')
                  }
                  aria-label="Темы переписки"
                  aria-haspopup="menu"
                  aria-expanded={openPopover === 'clusters'}
                  aria-controls={clustersPopoverId}
                  onClick={() => setOpenPopover(prev => (prev === 'clusters' ? null : 'clusters'))}
                  onKeyDown={event => {
                    if (event.key === 'ArrowDown' && openPopover !== 'clusters') {
                      event.preventDefault();
                      focusPopoverOnOpenRef.current = 'clusters';
                      setOpenPopover('clusters');
                    }
                  }}
                >
                  <HugeiconsIcon icon={Layers01Icon} size={18} aria-hidden="true" />
                  <span className="insights-btn-text">Темы</span>
                </button>

                <button
                  type="button"
                  className="insights-dock-icon"
                  aria-label="Случайное слово"
                  title="Случайное слово"
                  disabled={!nodes.length}
                  onClick={pickRandomWord}
                >
                  <HugeiconsIcon icon={ShuffleIcon} size={18} aria-hidden="true" />
                </button>

                <button
                  ref={infoTriggerRef}
                  type="button"
                  className={'insights-dock-icon' + (openPopover === 'info' ? ' is-open' : '')}
                  aria-label="О данных"
                  title="О данных"
                  aria-expanded={openPopover === 'info'}
                  aria-controls={infoPopoverId}
                  onClick={() => setOpenPopover(prev => (prev === 'info' ? null : 'info'))}
                >
                  <HugeiconsIcon icon={InformationCircleIcon} size={18} aria-hidden="true" />
                </button>
              </div>

              {nodes.length > 0 && (
                <div className="insights-zoom island" role="group" aria-label="Масштаб карты">
                  <button type="button" aria-label="Увеличить" title="Увеличить" onClick={() => graphRef.current?.zoomIn()}>
                    <HugeiconsIcon icon={PlusSignIcon} size={18} aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Уменьшить" title="Уменьшить" onClick={() => graphRef.current?.zoomOut()}>
                    <HugeiconsIcon icon={MinusSignIcon} size={18} aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Показать всю карту" title="Показать всю карту" onClick={() => graphRef.current?.resetView()}>
                    <HugeiconsIcon icon={FocusPointIcon} size={18} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </main>
  );
}
