import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  BookOpen01Icon,
  BubbleChatIcon,
  Calendar03Icon,
  Cancel01Icon,
  HelpCircleIcon,
  Image02Icon,
  Menu01Icon,
  Search01Icon,
  SparklesIcon,
  UserCircleIcon,
  ZshIcon,
} from '@hugeicons/core-free-icons';
import { legacyHref } from '../app/navigation';
import { measureCard } from '../components/measureCard';
import {
  findHelpResults,
  getPageToc,
  helpPages,
  helpShortcuts,
  relatedHelpLinks,
  resolveHelpRoute,
  type HelpAction,
  type HelpSourceRef,
} from './helpContent';
import './help.css';

const topicIcons = {
  overview: SparklesIcon,
  sections: BookOpen01Icon,
  questions: HelpCircleIcon,
  data: UserCircleIcon,
  feedback: BubbleChatIcon,
};

const shortcutIcons = {
  '#profile-changes': UserCircleIcon,
  '#share-work': Image02Icon,
  '#event-dates': Calendar03Icon,
  '#use-bot': ZshIcon,
};

function HelpLink({ link, className }: { link: HelpSourceRef; className?: string }) {
  if (link.external) {
    const url = legacyHref(link.to);
    return url ? <a href={url} className={className}>{link.label}</a> : null;
  }
  return <Link to={link.to} className={className}>{link.label}</Link>;
}

function ActionLink({ action, openSiteSearch }: { action?: HelpAction; openSiteSearch: () => void }) {
  if (!action) return null;
  if ('to' in action) {
    return <Link className="help-action" to={action.to}>{action.label}</Link>;
  }
  return <button type="button" className="help-action" onClick={openSiteSearch}>{action.label}</button>;
}

export function HelpPage({ openSiteSearch }: { openSiteSearch: () => void }) {
  const { hash, key } = useLocation();
  const { page, anchorId } = useMemo(() => resolveHelpRoute(hash), [hash]);
  const toc = useMemo(() => getPageToc(page), [page]);
  const pageRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLUListElement>(null);
  const [search, setSearch] = useState({ key, query: '' });
  const [menuOpen, setMenuOpen] = useState(false);
  const query = search.key === key ? search.query : '';
  const isOverview = page.id === 'overview';
  const heading = isOverview ? 'Чем помочь?' : page.title;
  const searching = query.trim().length >= 2;
  const results = useMemo(() => findHelpResults(query), [query]);

  useEffect(() => {
    document.title = (isOverview ? 'Центр помощи' : page.title) + ' — Paimon';
  }, [isOverview, page.title]);

  useEffect(() => {
    setMenuOpen(false);
  }, [key]);

  useEffect(() => {
    if (hash === '#main') {
      pageRef.current?.focus();
      return;
    }
    const target = document.getElementById(anchorId ?? page.id);
    if (hash && target && pageRef.current?.contains(target)) {
      target.focus({ preventScroll: true });
    }
    if (anchorId && target) {
      target.scrollIntoView({ behavior: 'instant', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [anchorId, hash, key, page.id]);

  function clearSearch() {
    setSearch({ key, query: '' });
    searchRef.current?.focus();
  }

  return (
    <main id="main" className="help-page" ref={pageRef} tabIndex={-1}>
      <div className="help-layout">
        <aside className="help-sidebar" data-open={menuOpen || undefined}>
          <Link className="help-sidebar-home" to="/help">
            <HugeiconsIcon icon={BookOpen01Icon} size={20} aria-hidden="true" />
            Центр помощи
          </Link>
          <button
            type="button"
            className="help-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="help-topics"
            onClick={() => setMenuOpen(open => !open)}
          >
            <HugeiconsIcon icon={Menu01Icon} size={18} aria-hidden="true" />
            <span>Темы справки</span>
            <HugeiconsIcon icon={ArrowDown01Icon} size={16} className="help-menu-chevron" aria-hidden="true" />
          </button>
          <nav id="help-topics" aria-label="Темы справки" className="help-topics">
            {helpPages.map(topic => {
              const selected = topic.id === page.id;
              return (
                <div key={topic.id} className="help-topic">
                  <Link
                    className="help-topic-link"
                    aria-current={selected ? 'page' : undefined}
                    to={'#' + topic.id}
                    onClick={() => setMenuOpen(false)}
                  >
                    <HugeiconsIcon icon={topicIcons[topic.id]} size={18} aria-hidden="true" />
                    {topic.title}
                  </Link>
                  {selected && !isOverview && topic.sections.length > 1 && (
                    <ul className="help-topic-children">
                      {topic.sections.map(section => (
                        <li key={section.id}>
                          <Link to={'#' + section.id} aria-current={anchorId === section.id ? 'location' : undefined}>
                            {section.shortTitle ?? section.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        <article className="help-article">
          <header className="help-intro" data-overview={isOverview || undefined} ref={isOverview ? measureCard : undefined}>
            {isOverview && (
              <div className="help-emblem" aria-hidden="true">
                <img src="/assets/paimon-logo.svg" alt="" width="55" height="55" />
                <HugeiconsIcon icon={SparklesIcon} size={32} />
              </div>
            )}
            <h1 id={page.id} tabIndex={-1}>{heading}</h1>
            <p className="help-lead">{page.lead}</p>
            <form
              className="help-search"
              role="search"
              aria-label="Поиск по справке"
              onSubmit={event => {
                event.preventDefault();
                resultsRef.current?.querySelector('a')?.click();
              }}
            >
              <div className="help-search-field">
                <HugeiconsIcon icon={Search01Icon} size={20} aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="search"
                  autoComplete="off"
                  aria-label="Поиск по справке"
                  aria-controls={searching ? 'help-search-results' : undefined}
                  placeholder="Поиск по справке"
                  value={query}
                  onChange={event => setSearch({ key, query: event.target.value })}
                  onKeyDown={event => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === 'Escape' && query) {
                      event.preventDefault();
                      event.stopPropagation();
                      clearSearch();
                    }
                    if (event.key === 'ArrowDown') {
                      const first = resultsRef.current?.querySelector('a');
                      if (first) {
                        event.preventDefault();
                        first.focus();
                      }
                    }
                  }}
                />
                {query && (
                  <button type="button" className="help-clear" aria-label="Очистить запрос" onClick={clearSearch}>
                    <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
                  </button>
                )}
              </div>
            </form>
          </header>

          <p className="sr-only" role="status">
            {searching ? (results.length ? 'Найдено: ' + results.length : 'Совпадений в справке нет') : ''}
          </p>
          {searching && (
            <section className="help-results" id="help-search-results" aria-labelledby="help-results-heading">
              <h2 id="help-results-heading">Результаты поиска</h2>
              {results.length ? (
                <ul ref={resultsRef} className="help-results-list">
                  {results.map(result => {
                    const content = (
                      <span>
                        <small>{result.category}</small>
                        <strong>{result.title}</strong>
                        <span className="help-result-preview">{result.preview}</span>
                      </span>
                    );
                    return (
                      <li key={result.href}>
                        {result.external ? (
                          <a href={legacyHref(result.href)}>{content}</a>
                        ) : (
                          <Link to={result.href}>{content}</Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="help-empty">
                  <p>Попробуйте короче, например «аватар» или «баннер».</p>
                  <Link className="help-action" to="#feedback">Как обратиться за помощью</Link>
                </div>
              )}
            </section>
          )}

          {!isOverview && toc.length > 4 && (
            <details className="help-mobile-contents" key={page.id}>
              <summary>Вопросы в разделе</summary>
              <ul>
                {toc.map(item => <li key={item.id}><Link to={'#' + item.id}>{item.title}</Link></li>)}
              </ul>
            </details>
          )}

          <div className="help-sections">
            {page.sections.map(section => (
              <section key={section.id} className="help-section" aria-labelledby={section.id}>
                <h2 id={section.id} tabIndex={-1}>{section.title}</h2>
                {section.id === 'purpose' && (
                  <ul className="help-shortcuts">
                    {helpShortcuts.map(shortcut => (
                      <li key={shortcut.to}>
                        <Link to={shortcut.to} className="help-shortcut">
                          <span className="help-shortcut-icon">
                            <HugeiconsIcon icon={shortcutIcons[shortcut.to]} size={21} aria-hidden="true" />
                          </span>
                          <span>
                            <strong>{shortcut.title}</strong>
                            <small>{shortcut.description}</small>
                          </span>
                          <HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
                {!!section.bullets?.length && (
                  <ul className="help-section-links">
                    {section.bullets.map(bullet => (
                      <li key={bullet.to}>
                        <HelpLink className="help-inline-link" link={bullet} />
                        {bullet.description && <p>{bullet.description}</p>}
                      </li>
                    ))}
                  </ul>
                )}
                <ActionLink action={section.action} openSiteSearch={openSiteSearch} />
                {section.subsections?.map(sub => (
                  <div key={sub.id} className="help-subsection">
                    <h3 id={sub.id} tabIndex={-1}>{sub.title}</h3>
                    {sub.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
                    <ActionLink action={sub.action} openSiteSearch={openSiteSearch} />
                  </div>
                ))}
              </section>
            ))}
          </div>
        </article>

        <aside className="help-context" aria-label="Дополнительная помощь">
          <div className="help-context-card" ref={measureCard}>
            <h2>Может пригодиться</h2>
            <ul>
              {relatedHelpLinks[page.id].map(link => (
                <li key={link.to}>
                  <Link to={link.to}>
                    <span>{link.label}</span>
                    <HugeiconsIcon icon={ArrowRight01Icon} size={15} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {page.id !== 'feedback' && (
            <div className="help-contact">
              <HugeiconsIcon icon={BubbleChatIcon} size={22} aria-hidden="true" />
              <div>
                <h2>Остался вопрос?</h2>
                <Link to="#feedback" className="help-inline-link">Как обратиться за помощью</Link>
              </div>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
