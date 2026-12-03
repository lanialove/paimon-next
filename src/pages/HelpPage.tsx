import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  Cancel01Icon,
  CompassIcon,
  Link01Icon,
  Menu01Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons';
import { legacyHref } from '../app/navigation';
import {
  findHelpResults,
  getPageToc,
  helpPages,
  resolveHelpRoute,
  type HelpAction,
  type HelpSourceRef,
} from './helpContent';
import './help.css';

function SourcePills({ sources }: { sources?: HelpSourceRef[] }) {
  if (!sources?.length) return null;
  return (
    <div className="help-sources">
      <span className="help-sources-label">Разделы:</span>
      <div className="help-sources-list">
        {sources.map(source =>
          source.external ? (
            <a key={source.to + source.label} className="help-source-pill" href={legacyHref(source.to)}>
              <HugeiconsIcon icon={Link01Icon} size={13} aria-hidden="true" />
              <span>{source.label}</span>
            </a>
          ) : (
            <Link key={source.to + source.label} className="help-source-pill" to={source.to}>
              <HugeiconsIcon icon={Link01Icon} size={13} aria-hidden="true" />
              <span>{source.label}</span>
            </Link>
          ),
        )}
      </div>
    </div>
  );
}

function ActionLink({ action, openSiteSearch }: { action?: HelpAction; openSiteSearch: () => void }) {
  if (!action) return null;
  if ('to' in action) {
    return (
      <Link className="help-text-action" to={action.to}>
        {action.label}
        <HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden="true" />
      </Link>
    );
  }
  return (
    <button className="help-text-action" type="button" onClick={openSiteSearch}>
      {action.label}
      <HugeiconsIcon icon={Search01Icon} size={16} aria-hidden="true" />
    </button>
  );
}

export function HelpPage({ openSiteSearch }: { openSiteSearch: () => void }) {
  const { hash, key } = useLocation();
  const navigate = useNavigate();
  const pageRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const resultsListRef = useRef<HTMLUListElement>(null);
  const reducedMotion = useReducedMotion();

  const { page: activePage, anchorId } = useMemo(() => resolveHelpRoute(hash), [hash]);
  const toc = useMemo(() => getPageToc(activePage), [activePage]);

  const [query, setQuery] = useState('');
  const [relatedOpen, setRelatedOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeHeadingId, setActiveHeadingId] = useState<string>(() => anchorId ?? toc[0]?.id ?? '');

  const searching = query.trim().length >= 2;
  const results = useMemo(() => findHelpResults(query), [query]);

  function clearSearch() {
    setQuery('');
    searchInputRef.current?.focus();
  }

  function handleResultSelect(href: string, external?: boolean) {
    setQuery('');
    setMobileNavOpen(false);
    if (external) {
      const target = legacyHref(href);
      if (target) window.location.assign(target);
      return;
    }
    navigate(href);
  }

  useEffect(() => {
    document.title = (activePage.id === 'overview' ? 'Центр помощи' : activePage.title) + ' — Paimon';
  }, [activePage]);

  useEffect(() => {
    setRelatedOpen(false);
    setMobileNavOpen(false);
  }, [activePage.id]);

  useEffect(() => {
    if (anchorId) {
      setActiveHeadingId(anchorId);
      const target = document.getElementById(anchorId);
      if (target && pageRef.current?.contains(target)) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ behavior: 'instant' });
        return;
      }
    }
    setActiveHeadingId(toc[0]?.id ?? '');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activePage.id, anchorId, key, toc]);

  useEffect(() => {
    if (!toc.length || typeof IntersectionObserver === 'undefined') return;
    const elements = toc
      .map(item => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveHeadingId(visible[0].target.id);
        }
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: [0, 1] },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [toc]);

  const sidebarTree = (
    <nav className="help-tree" aria-label="Разделы справки">
      {helpPages.map(pageItem => {
        const isCurrentPage = pageItem.id === activePage.id;
        return (
          <div key={pageItem.id} className="help-tree-group">
            <Link
              className="help-tree-parent"
              to={'#' + pageItem.id}
              aria-current={isCurrentPage && !anchorId ? 'page' : undefined}
              data-active={isCurrentPage || undefined}
              onClick={() => setMobileNavOpen(false)}
            >
              {pageItem.title}
            </Link>
            <ul className="help-tree-children">
              {pageItem.sections.map(section => {
                const isActiveSection = isCurrentPage && activeHeadingId === section.id;
                return (
                  <li key={section.id}>
                    <Link
                      className="help-tree-child"
                      to={'#' + section.id}
                      aria-current={isActiveSection ? 'location' : undefined}
                      onClick={() => setMobileNavOpen(false)}
                    >
                      {section.shortTitle ?? section.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const searchBlock = (
    <div className="help-search-dock">
      <p className="sr-only" role="status">
        {searching
          ? results.length
            ? 'Результатов в справке: ' + results.length
            : 'Совпадений в справке нет'
          : ''}
      </p>

      {searching && (
        <section
          id="help-search-results"
          className="help-results-popover"
          aria-labelledby="help-results-heading"
        >
          <div className="help-results-head">
            <h2 id="help-results-heading">Результаты в справке</h2>
            <span>{results.length}</span>
          </div>
          {results.length ? (
            <ul ref={resultsListRef} className="help-results-list">
              {results.map(result => (
                <li key={result.href + result.title}>
                  {result.external ? (
                    <a
                      href={legacyHref(result.href)}
                      onClick={event => {
                        event.preventDefault();
                        handleResultSelect(result.href, true);
                      }}
                    >
                      <span>
                        <strong>{result.title}</strong>
                        <small>{result.category}</small>
                      </span>
                      <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} aria-hidden="true" />
                    </a>
                  ) : (
                    <Link
                      to={result.href}
                      onClick={event => {
                        event.preventDefault();
                        handleResultSelect(result.href);
                      }}
                    >
                      <span>
                        <strong>{result.title}</strong>
                        <small>{result.category}</small>
                      </span>
                      <HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden="true" />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="help-empty">
              <p>Совпадений в справке нет. Попробуйте запрос покороче или откройте общий поиск по сайту.</p>
              <button className="help-text-action" type="button" onClick={openSiteSearch}>
                Открыть общий поиск
                <HugeiconsIcon icon={Search01Icon} size={15} aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      )}

      <div className="help-searchbox" role="search" aria-label="Поиск по справке">
        <HugeiconsIcon icon={Search01Icon} size={18} aria-hidden="true" />
        <input
          ref={searchInputRef}
          type="search"
          autoComplete="off"
          aria-label="Найти ответ в справке"
          aria-controls={searching ? 'help-search-results' : undefined}
          placeholder="Найти ответ в справке..."
          value={query}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Escape' && query) {
              event.preventDefault();
              event.stopPropagation();
              clearSearch();
              return;
            }
            if (event.key !== 'Enter' && event.key !== 'ArrowDown') return;
            const firstResult = resultsListRef.current?.querySelector('a');
            if (!firstResult) return;
            event.preventDefault();
            if (event.key === 'Enter') firstResult.click();
            else firstResult.focus();
          }}
        />
        {query ? (
          <button type="button" className="help-search-clear" aria-label="Очистить запрос" onClick={clearSearch}>
            <HugeiconsIcon icon={Cancel01Icon} size={16} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="help-search-global"
            aria-label="Открыть общий поиск по сайту"
            title="Общий поиск по сайту (Ctrl+K)"
            onClick={openSiteSearch}
          >
            <HugeiconsIcon icon={CompassIcon} size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <main id="main" className="help-page" ref={pageRef} tabIndex={-1}>
      <div className="help-mobile-bar">
        <button
          type="button"
          className="help-mobile-toggle"
          aria-expanded={mobileNavOpen}
          aria-controls="help-mobile-drawer"
          onClick={() => setMobileNavOpen(open => !open)}
        >
          <span className="help-mobile-toggle-label">
            <HugeiconsIcon icon={Menu01Icon} size={18} aria-hidden="true" />
            <span>Раздел: {activePage.title}</span>
          </span>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={18}
            className="help-mobile-chevron"
            data-open={mobileNavOpen || undefined}
            aria-hidden="true"
          />
        </button>

        {mobileNavOpen && (
          <div id="help-mobile-drawer" className="help-mobile-drawer">
            {sidebarTree}
          </div>
        )}
      </div>

      <div className="help-wiki">
        <aside className="help-sidebar" aria-label="Навигация по справке">
          <div className="help-sidebar-meta">
            <span className="help-sidebar-kicker">Центр помощи</span>
            <span className="help-sidebar-sub">Справка Paimon</span>
          </div>
          {sidebarTree}
        </aside>

        <div className="help-center">
          <motion.article
            key={activePage.id}
            className="help-article"
            initial={reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            <header className="help-article-header">
              <h1 id={activePage.id} tabIndex={-1}>
                {activePage.title}
              </h1>
              <p className="help-article-lead">{activePage.lead}</p>
            </header>

            {activePage.relatedSources && activePage.relatedSources.length > 0 && (
              <div className="help-related-box">
                <button
                  type="button"
                  className="help-related-toggle"
                  aria-expanded={relatedOpen}
                  onClick={() => setRelatedOpen(open => !open)}
                >
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={16}
                    className="help-related-chevron"
                    data-open={relatedOpen || undefined}
                    aria-hidden="true"
                  />
                  <span>{activePage.relatedLabel ?? 'Связанные разделы'}</span>
                </button>
                {relatedOpen && (
                  <div className="help-related-content">
                    {activePage.relatedSources.map(source =>
                      source.external ? (
                        <a key={source.to} className="help-source-pill" href={legacyHref(source.to)}>
                          <HugeiconsIcon icon={Link01Icon} size={13} aria-hidden="true" />
                          <span>{source.label}</span>
                        </a>
                      ) : (
                        <Link key={source.to} className="help-source-pill" to={source.to}>
                          <HugeiconsIcon icon={Link01Icon} size={13} aria-hidden="true" />
                          <span>{source.label}</span>
                        </Link>
                      ),
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="help-sections">
              {activePage.sections.map(section => (
                <section key={section.id} className="help-section" aria-labelledby={section.id}>
                  <h2 id={section.id} tabIndex={-1}>
                    {section.title}
                  </h2>
                  {section.paragraphs.map(paragraph => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="help-bullets">
                      {section.bullets.map(bullet => (
                        <li key={bullet.to + bullet.label}>
                          <Link className="help-bullet-link" to={bullet.to}>
                            {bullet.label}
                          </Link>
                          {bullet.description && (
                            <>
                              {': '}
                              <span className="help-bullet-desc">{bullet.description}</span>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  <SourcePills sources={section.sources} />
                  <ActionLink action={section.action} openSiteSearch={openSiteSearch} />

                  {section.subsections && section.subsections.length > 0 && (
                    <div className="help-subsections">
                      {section.subsections.map(sub => (
                        <div key={sub.id} className="help-subsection">
                          <h3 id={sub.id} tabIndex={-1}>
                            {sub.title}
                          </h3>
                          {sub.paragraphs.map(paragraph => (
                            <p key={paragraph}>{paragraph}</p>
                          ))}
                          <SourcePills sources={sub.sources} />
                          <ActionLink action={sub.action} openSiteSearch={openSiteSearch} />
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ))}
            </div>
          </motion.article>

          {searchBlock}
        </div>

        <aside className="help-toc" aria-label="На этой странице">
          <div className="help-aside-card">
            <p className="help-aside-title">Поиск по всему сайту</p>
            <p className="help-aside-desc">Игроки, работы, теги и команды Паймон</p>
            <button type="button" className="help-aside-btn" onClick={openSiteSearch}>
              <HugeiconsIcon icon={Search01Icon} size={15} aria-hidden="true" />
              <span>Открыть поиск</span>
            </button>
          </div>

          {toc.length > 0 && (
            <div className="help-toc-block">
              <p className="help-toc-heading">На этой странице</p>
              <nav className="help-toc-list" aria-label="Оглавление страницы">
                {toc.map(item => (
                  <Link
                    key={item.id}
                    to={'#' + item.id}
                    className="help-toc-link"
                    data-level={item.level}
                    aria-current={activeHeadingId === item.id ? 'location' : undefined}
                  >
                    {item.title}
                  </Link>
                ))}
              </nav>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
