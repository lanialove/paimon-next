import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { motion, useReducedMotion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowDown01Icon, ArrowRight01Icon, ArrowUp01Icon, ArrowUpRight01Icon, BookOpenTextIcon,
  Cancel01Icon, CompassIcon, HelpCircleIcon, Message01Icon, Search01Icon, ShieldKeyIcon, SparklesIcon,
} from '@hugeicons/core-free-icons';
import { Destination } from '../app/Header';
import { legacyHref } from '../app/navigation';
import { measureCard } from '../components/measureCard';
import { findHelpResults, helpData, helpDestinations, helpQuestions } from './helpContent';
import './help.css';

const sections = [
  { id: 'sections', label: 'Разделы сайта', icon: CompassIcon },
  { id: 'questions', label: 'Частые вопросы', icon: HelpCircleIcon },
  { id: 'data', label: 'Данные на сайте', icon: ShieldKeyIcon },
  { id: 'feedback', label: 'Обратная связь', icon: Message01Icon },
];

type HelpArticle = (typeof helpQuestions)[number];

function ArticleBody({ article, openSiteSearch }: { article: HelpArticle; openSiteSearch: () => void }) {
  const { action } = article;
  return (
    <div className="help-article-body">
      {article.text.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
      {action && ('to' in action
        ? <Link className="help-text-action" to={action.to}>{action.label}<HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden="true" /></Link>
        : <button className="help-text-action" type="button" onClick={openSiteSearch}>{action.label}<HugeiconsIcon icon={Search01Icon} size={16} aria-hidden="true" /></button>
      )}
    </div>
  );
}

export function HelpPage({ openSiteSearch }: { openSiteSearch: () => void }) {
  const { hash, key } = useLocation();
  const page = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const resultsList = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const reducedMotion = useReducedMotion();
  const searching = query.trim().length >= 2;
  const results = findHelpResults(query);
  const inData = hash === '#data' || helpData.some(article => hash === '#' + article.id);
  const activeSection = inData ? '#data' : helpQuestions.some(article => hash === '#' + article.id) ? '#questions' : hash;

  function clearSearch() {
    setQuery('');
    searchInput.current?.focus();
  }

  useEffect(() => {
    document.title = (inData ? 'Данные на сайте' : 'Центр помощи') + ' — Paimon';
  }, [inData]);

  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (!target || !page.current?.contains(target)) return;
    const question = target.closest('details');
    if (question) question.open = true;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: 'instant' });
  }, [hash, key]);

  return (
    <main id="main" className="help-page" ref={page} tabIndex={-1}>
      <div className="help-hero card-surface" ref={measureCard}>
        <div className="help-hero-backdrop" aria-hidden="true">
          <motion.div
            className="help-hero-art"
            initial={reducedMotion ? false : { opacity: .75, scale: .96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: .65, ease: 'easeOut' }}
          >
            <div className="help-orbit help-orbit-outer" />
            <div className="help-orbit help-orbit-middle" />
            <div className="help-orbit help-orbit-inner" />
            <HugeiconsIcon className="help-orbit-stars" icon={SparklesIcon} size={30} />
            <img src="/assets/paimon-logo.svg" alt="" width={112} height={112} />
          </motion.div>
        </div>
        <div className="help-hero-copy">
          <h1 id="help-top" tabIndex={-1}>Центр помощи</h1>
          <p>Как пользоваться сайтом, где вводить команды Паймон и какие данные видны другим.</p>
          <div className="help-searchbox" role="search" aria-label="Поиск по справке">
            <HugeiconsIcon icon={Search01Icon} size={22} aria-hidden="true" />
            <input
              aria-label="Найти ответ в справке"
              aria-controls={searching ? 'help-search-results' : undefined}
              autoComplete="off"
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
                const firstResult = resultsList.current?.querySelector('a');
                if (!firstResult) return;
                event.preventDefault();
                if (event.key === 'Enter') firstResult.click();
                else firstResult.focus();
              }}
              placeholder="Найти ответ в справке"
              ref={searchInput}
              type="search"
              value={query}
            />
            {query && (
              <button type="button" aria-label="Очистить запрос" onClick={clearSearch}>
                <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="sr-only" role="status">
        {searching ? (results.length ? 'Результатов в справке: ' + results.length : 'Совпадений в справке нет') : ''}
      </p>
      {searching && (
        <section id="help-search-results" className="help-results card-surface" aria-labelledby="help-results" ref={measureCard}>
          <h2 id="help-results">Результаты поиска</h2>
          {results.length ? (
            <ul ref={resultsList}>{results.map(result => {
              const content = <>
                <span><strong>{result.title}</strong><small>{result.category}</small></span>
                <HugeiconsIcon icon={result.external ? ArrowUpRight01Icon : ArrowRight01Icon} size={18} aria-hidden="true" />
              </>;
              return <li key={result.href}>{result.external
                ? <a href={legacyHref(result.href)}>{content}</a>
                : <Link to={result.href}>{content}</Link>}
              </li>;
            })}</ul>
          ) : (
            <div className="help-empty">
              <p>Совпадений в справке нет. Попробуйте запрос покороче, например «баннер» или «профиль».</p>
              <Link className="help-text-action" to="#questions">Посмотреть частые вопросы<HugeiconsIcon icon={ArrowDown01Icon} size={16} aria-hidden="true" /></Link>
            </div>
          )}
        </section>
      )}

      <nav className="help-nav" aria-label="В центре помощи">
        {sections.map(({ id, label, icon }) => (
          <Link key={id} to={'#' + id} aria-current={activeSection === '#' + id ? 'location' : undefined}>
            <HugeiconsIcon icon={icon} size={20} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
      </nav>

      <section className="help-split" aria-labelledby="sections">
        <div className="help-section-intro">
          <h2 id="sections" tabIndex={-1}>Разделы сайта</h2>
          <p>Где смотреть работы, следить за игровыми событиями и читать о жизни чата.</p>
        </div>
        <ul className="help-destinations">
          {helpDestinations.map(entry => (
            <li key={entry.href}>
              <Destination entry={entry}>
                <HugeiconsIcon className="help-destination-icon" icon={entry.icon} size={21} aria-hidden="true" />
                <span><strong>{entry.label}</strong><small>{entry.description}</small></span>
                <HugeiconsIcon className="help-destination-arrow" icon={entry.internal ? ArrowRight01Icon : ArrowUpRight01Icon} size={17} aria-hidden="true" />
              </Destination>
            </li>
          ))}
        </ul>
      </section>

      <section className="help-split" aria-labelledby="questions">
        <div className="help-section-intro">
          <h2 id="questions" tabIndex={-1}>Частые вопросы</h2>
        </div>
        <div className="help-questions">
          {helpQuestions.map(article => (
            <details key={article.id}>
              <summary id={article.id}>
                <span>{article.title}</span>
                <HugeiconsIcon icon={ArrowDown01Icon} size={20} aria-hidden="true" />
              </summary>
              <ArticleBody article={article} openSiteSearch={openSiteSearch} />
            </details>
          ))}
        </div>
      </section>

      <section className="help-data card-surface" aria-labelledby="data" ref={measureCard}>
        <header className="help-data-header">
          <div>
            <h2 id="data" tabIndex={-1}>Данные на сайте</h2>
            <p>Что видно другим посетителям, откуда берутся сведения и что запоминает ваш браузер.</p>
          </div>
          <HugeiconsIcon className="help-data-mark" icon={ShieldKeyIcon} size={62} strokeWidth={1.1} aria-hidden="true" />
        </header>
        <div className="help-data-layout">
          <nav className="help-data-nav" aria-label="Темы о данных">
            {helpData.map(({ id, title }) => (
              <Link key={id} to={'#' + id} aria-current={hash === '#' + id ? 'location' : undefined}>
                {title}<HugeiconsIcon icon={ArrowRight01Icon} size={16} aria-hidden="true" />
              </Link>
            ))}
          </nav>
          <div className="help-data-articles">
            {helpData.map(article => (
              <section key={article.id} aria-labelledby={article.id}>
                <h3 id={article.id} tabIndex={-1}>{article.title}</h3>
                <ArticleBody article={article} openSiteSearch={openSiteSearch} />
              </section>
            ))}
          </div>
        </div>
      </section>

      <section className="help-split help-feedback" aria-labelledby="feedback">
        <div className="help-section-intro">
          <h2 id="feedback" tabIndex={-1}>Обратная связь</h2>
          <p>Напишите администратору сообщества в личные сообщения в Telegram. Выберите администратора из списка участников чата.</p>
        </div>
        <div className="help-feedback-topics">
          <div>
            <HugeiconsIcon icon={Message01Icon} size={23} aria-hidden="true" />
            <div><h3>Сообщить об ошибке</h3><p>Пришлите ссылку, название браузера и шаги, после которых возникла ошибка. Если можно, приложите скриншот.</p></div>
          </div>
          <div>
            <HugeiconsIcon icon={BookOpenTextIcon} size={23} aria-hidden="true" />
            <div><h3>Исправить данные или убрать материал</h3><p>Пришлите ссылку на профиль, событие или публикацию и укажите, что нужно изменить или убрать.</p></div>
          </div>
        </div>
      </section>
      <Link className="help-text-action help-back" to="#help-top">К началу справки<HugeiconsIcon icon={ArrowUp01Icon} size={16} aria-hidden="true" /></Link>
    </main>
  );
}
