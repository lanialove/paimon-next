import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
import {
  CARD_VIEWPORT,
  CONTROL_SPRING,
  clearButtonMotion,
  detailHeroReveal,
  emptyStateReveal,
  filterGridReveal,
  pageHeroReveal,
  sectionReveal,
  tapMotion,
  toolbarReveal,
  useHoverNudge,
} from '../components/siteMotion';
import { legacyHref } from '../app/navigation';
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

const MotionLink = motion.create(Link);

const shortcutIcons = {
  '#profile-changes': UserCircleIcon,
  '#share-work': Image02Icon,
  '#event-dates': Calendar03Icon,
  '#use-bot': ZshIcon,
};

function HelpShortcutLink({ shortcut, reduced }: { shortcut: (typeof helpShortcuts)[number]; reduced: boolean | null }) {
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced, 3);
  return (
    <MotionLink to={shortcut.to} className="help-shortcut" {...hoverProps} {...tapMotion(reduced)}>
      <HugeiconsIcon icon={shortcutIcons[shortcut.to]} size={21} aria-hidden="true" />
      <span>
        <strong>{shortcut.title}</strong>
        <small>{shortcut.description}</small>
      </span>
      <motion.span style={{ display: 'inline-flex' }} animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
        <HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden="true" />
      </motion.span>
    </MotionLink>
  );
}

function HelpContextLink({ link, reduced }: { link: { to: string; label: string }; reduced: boolean | null }) {
  const { hoverProps, nudgeAnimate } = useHoverNudge(reduced, 3);
  return (
    <MotionLink to={link.to} {...hoverProps}>
      <span>{link.label}</span>
      <motion.span style={{ display: 'inline-flex' }} animate={nudgeAnimate} transition={CONTROL_SPRING} aria-hidden="true">
        <HugeiconsIcon icon={ArrowRight01Icon} size={15} aria-hidden="true" />
      </motion.span>
    </MotionLink>
  );
}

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
  const reduced = useReducedMotion();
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
        <motion.aside className="help-sidebar" data-open={menuOpen || undefined} {...toolbarReveal(reduced, 0.04)}>
          <button
            type="button"
            className="help-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="help-topics"
            onClick={() => setMenuOpen(open => !open)}
          >
            <HugeiconsIcon icon={Menu01Icon} size={18} aria-hidden="true" />
            <span>Темы справки</span>
            <motion.span
              className="help-menu-chevron"
              animate={{ rotate: menuOpen ? 180 : 0 }}
              transition={reduced ? { duration: 0 } : CONTROL_SPRING}
              aria-hidden="true"
            >
              <HugeiconsIcon icon={ArrowDown01Icon} size={16} aria-hidden="true" />
            </motion.span>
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
        </motion.aside>

        <article className="help-article">
          <header className="help-intro">
            <motion.h1 id={page.id} tabIndex={-1} {...pageHeroReveal(reduced, 0)}>{heading}</motion.h1>
            {page.lead && <motion.p className="help-lead" {...pageHeroReveal(reduced, 0.06)}>{page.lead}</motion.p>}
            <motion.form
              className="help-search"
              role="search"
              aria-label="Поиск по справке"
              {...toolbarReveal(reduced, 0.08)}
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
                <AnimatePresence initial={false}>
                  {query && (
                    <motion.button type="button" className="help-clear" aria-label="Очистить запрос" onClick={clearSearch} {...clearButtonMotion(reduced)}>
                      <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </motion.form>
          </header>

          <p className="sr-only" role="status">
            {searching ? (results.length ? 'Найдено: ' + results.length : 'Ничего не нашлось') : ''}
          </p>
          <AnimatePresence initial={false}>
            {searching && (
              <motion.section
                className="help-results"
                id="help-search-results"
                aria-labelledby="help-results-heading"
                {...filterGridReveal(reduced)}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              >
                <h2 id="help-results-heading">{results.length ? 'Результаты поиска' : 'Ничего не нашлось'}</h2>
                {results.length ? (
                  <ul ref={resultsRef} className="help-results-list">
                    {results.map(result => {
                      const externalHref = result.external ? legacyHref(result.href) : undefined;
                      if (result.external && !externalHref) return null;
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
                            <a href={externalHref}>{content}</a>
                          ) : (
                            <Link to={result.href}>{content}</Link>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <motion.div className="help-empty" {...emptyStateReveal(reduced)}>
                    <p>Попробуйте поискать по одному слову, например «аватар» или «баннер».</p>
                    <Link className="help-action" to="#feedback">Как связаться с администратором</Link>
                  </motion.div>
                )}
              </motion.section>
            )}
          </AnimatePresence>

          {!isOverview && toc.length > 4 && (
            <details className="help-mobile-contents" key={page.id}>
              <summary>Вопросы в разделе</summary>
              <ul>
                {toc.map(item => <li key={item.id}><Link to={'#' + item.id}>{item.title}</Link></li>)}
              </ul>
            </details>
          )}

          <div className="help-sections" key={page.id}>
            {page.sections.map(section => (
              <motion.section
                key={section.id}
                className="help-section"
                aria-labelledby={section.id}
                {...sectionReveal(reduced, 0, { skip: Boolean(anchorId), viewport: CARD_VIEWPORT })}
              >
                <h2 id={section.id} tabIndex={-1}>{section.title}</h2>
                {section.id === 'purpose' && (
                  <ul className="help-shortcuts">
                    {helpShortcuts.map(shortcut => (
                      <li key={shortcut.to}>
                        <HelpShortcutLink shortcut={shortcut} reduced={reduced} />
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
              </motion.section>
            ))}
          </div>
        </article>

        <motion.aside className="help-context" aria-label="Дополнительная помощь" {...detailHeroReveal(reduced, 0.12)}>
          <div className="help-context-links">
            <h2>Может пригодиться</h2>
            <ul>
              {relatedHelpLinks[page.id].map(link => (
                <li key={link.to}>
                  <HelpContextLink link={link} reduced={reduced} />
                </li>
              ))}
            </ul>
          </div>
          {page.id !== 'feedback' && (
            <div className="help-contact">
              <h2>Остался вопрос?</h2>
              <Link to="#feedback" className="help-inline-link">Как связаться с администратором</Link>
            </div>
          )}
        </motion.aside>
      </div>
    </main>
  );
}
