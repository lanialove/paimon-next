import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Skeleton } from '../components/Skeleton';
import { InsightGraph } from './InsightGraph';
import { loadInsights } from './loadInsights';
import { repository } from '../data/repository';
import type { InsightNode, InsightsResponse } from '../data/types';
import './insights.css';

export function defaultInsightWord(nodes: InsightNode[]) {
  const ordered = [...nodes].sort((a, b) => b.count - a.count);
  return ordered.find(node => node.word.toLocaleLowerCase('ru') === 'геншин')
    ?? ordered.find(node => node.related.length > 0) ?? ordered[0];
}

export function insightNeighbours(node: InsightNode, nodes: InsightNode[]) {
  const words = new Set(nodes.map(item => item.word));
  return [...node.related].filter(item => words.has(item.word)).sort((a, b) => b.score - a.score).slice(0, 6);
}

const number = new Intl.NumberFormat('ru-RU');
const plurals = new Intl.PluralRules('ru');
function messages(count: number, shared = false) {
  const form = plurals.select(count);
  const noun = form === 'one' ? 'сообщение' : form === 'few' ? 'сообщения' : 'сообщений';
  const adjective = shared ? (form === 'one' ? ' общее' : ' общих') : '';
  return number.format(count) + adjective + ' ' + noun;
}

function InsightsSkeleton() {
  return <div className="insights-loading" aria-busy="true" aria-label="Загружается карта чата">
    <Skeleton className="insights-canvas-skeleton" shape="card" />
  </div>;
}

export function InsightsPage() {
  const [params, setParams] = useSearchParams();
  const period = params.get('period') || 'all';
  const word = params.get('word');
  const [data, setData] = useState<{ period: string; value: InsightsResponse } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRoot = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => { document.title = 'Карта чата — Paimon'; }, []);
  useEffect(() => {
    setFailed(false);
    return loadInsights(period, repository.getInsights, value => setData({ period, value }), () => setFailed(true));
  }, [period, attempt]);
  const current = data?.period === period ? data.value : null;
  const nodes = useMemo(() => current?.insights.map.nodes ?? [], [current]);
  const selected = word ? nodes.find(node => node.word.toLocaleLowerCase('ru') === word.toLocaleLowerCase('ru')) : undefined;
  const edges = current?.insights.map.edges ?? [];
  const popular = useMemo(() => [...nodes].sort((a, b) => b.count - a.count).slice(0, 6), [nodes]);
  const matches = useMemo(() => query.trim() ? nodes.filter(node => node.word.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'))).sort((a,b) => b.count - a.count) : popular, [nodes, popular, query]);
  const neighbours = selected ? edges.filter(edge => edge.source === selected.word || edge.target === selected.word).map(edge => ({ word: edge.source === selected.word ? edge.target : edge.source, count: edge.count, score: edge.score })).sort((a, b) => b.score - a.score) : [];
  function update(nextPeriod: string, nextWord: string | null, replace = false) {
    const next = new URLSearchParams();
    next.set('period', nextPeriod);
    if (nextWord) next.set('word', nextWord);
    setParams(next, { replace });
  }
  function choose(next: string) { if (searchRoot.current?.contains(document.activeElement)) searchInput.current?.focus(); setQuery(''); setSearchOpen(false); if (selected?.word !== next || !word) update(period, next); }
  useEffect(() => {
    if (current && word && !selected) update(period, null, true);
  // Invalid words are removed once the selected period has finished loading.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, word, selected, period]);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented && !searchOpen && word) update(period, null);
    }
    window.addEventListener('keydown', escape); return () => window.removeEventListener('keydown', escape);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchOpen, word, period]);

  return <main id="main" className="insights-page">
    <header className="insights-heading"><h1>Карта чата</h1>
    {data && <div className="insights-controls">
      <div className="insights-finder" ref={searchRoot} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setSearchOpen(false);
      }} onKeyDown={event => {
        if (event.key === 'Escape' && searchOpen) { event.preventDefault(); searchInput.current?.focus(); setSearchOpen(false); }
      }}>
        <label className="sr-only" htmlFor="insights-search">Найти слово</label>
        <input ref={searchInput} id="insights-search" type="search" value={query} disabled={!current}
          onFocus={() => setSearchOpen(true)} onChange={event => { setQuery(event.target.value); setSearchOpen(true); }}
          onKeyDown={event => {
            if (event.key === 'ArrowDown' && searchOpen && matches.length) { event.preventDefault(); searchRoot.current?.querySelector<HTMLButtonElement>('.insights-results button')?.focus(); }
            if (event.key === 'Enter' && searchOpen && matches.length) { event.preventDefault(); choose(matches[0].word); }
          }} placeholder="Найти слово" autoComplete="off" aria-controls="insights-results" />
        {searchOpen && current && <div id="insights-results" className="insights-results" role="region" aria-label="Слова на карте">
          {matches.length ? <ul>{matches.map(node => <li key={node.word}><button type="button" onClick={() => choose(node.word)}><strong>{node.word}</strong><span>{messages(node.count)}</span></button></li>)}</ul> : <p role="status">На карте этого периода ничего не найдено. Попробуйте другое слово.</p>}
        </div>}
      </div>
      <label className="insights-period"><span className="sr-only">Период</span><select value={period} onChange={event => { setQuery(''); setSearchOpen(false); update(event.target.value, selected?.word ?? word); }}><option value="all">За всё время</option>{!['all', ...data.value.years].includes(period) && <option value={period}>{period}</option>}{data.value.years.map(year => <option key={year} value={year}>{year}</option>)}</select></label>
    </div>}
    {!data && !failed && <div className="insights-controls insights-controls-skeleton" aria-hidden="true"><Skeleton height={44} shape="pill" /><Skeleton height={44} shape="pill" /></div>}</header>
    {!current && !failed ? <InsightsSkeleton /> : failed ? <div className="insights-state" role="alert"><h2>Не удалось загрузить карту</h2><p>Проверьте соединение и попробуйте ещё раз.</p><button className="button button-light" onClick={() => { setAttempt(value => value + 1); }}>Повторить</button></div> : current && <>
      {nodes.length === 0 ? <div className="insights-state"><h2>За этот период слов пока нет</h2><p>Выберите другой период.</p></div> : <InsightGraph nodes={nodes} edges={edges} selected={selected?.word ?? null} period={period} onChoose={choose}>
        {selected && <aside className="insights-details" aria-label={'Связи слова ' + selected.word}>
          <button type="button" className="insights-details-close" aria-label="Закрыть сведения" onClick={() => update(period, null)}>×</button>
          <h2>{selected.word}</h2><p>{messages(selected.count)} с этим словом</p>
          <h3>Встречалось вместе</h3>
          {neighbours.length ? <ul>{neighbours.map(item => <li key={item.word}><button type="button" onClick={() => choose(item.word)}><strong>{item.word}</strong><span>{messages(item.count, true)}</span></button></li>)}</ul> : <p>У этого слова пока нет связей.</p>}
        </aside>}
      </InsightGraph>}
      <details className="insights-method"><summary>О данных</summary><p>Даты выгрузки: {current.insights.date_range || 'нет данных'}.</p><p>Линия между словами означает, что они встретились вместе в одном сообщении. На карте показаны все связи из выгрузки. Поиск работает только по словам, попавшим на карту выбранного периода.</p></details>
    </>}
  </main>;
}
