import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { useInView } from 'motion/react';
import { InlineState } from '../components/InlineState';
import { repository } from '../data/repository';
import { dailyAlbum, dailyPairs, dayNumber, homeDay } from './homeDaily';
import { sortLore } from './loreTimeline';
import { HomeAlbum, AlbumSkeleton } from './HomeAlbum';
import { HomeQuiz, QuizSkeleton } from './HomeQuiz';
import { HomeStories, StoriesSkeleton } from './HomeStories';
import './home-sections.css';

async function loadAlbum(day: string, signal: AbortSignal) {
  const query = { kind: 'photo', sort: 'newest' } as const;
  const recent = await repository.listMediaPage(query, 1, signal);
  const page = recent.pages > 1 ? 2 + dayNumber(day) % (recent.pages - 1) : 1;
  const archive = page > 1 ? await repository.listMediaPage(query, page, signal).catch(() => null) : null;
  return dailyAlbum([...recent.items, ...(archive?.items ?? [])], day);
}

async function loadQuiz(day: string) {
  const { insights } = await repository.getInsights('all');
  return { pairs: dailyPairs(insights.map.nodes, day), period: insights.date_range };
}

async function loadStories() {
  return sortLore((await repository.getLore()).entries, 'old');
}

// Only keep the last local link, so Back returns to the chosen photo or story.
let lastVisit: { key: string; section: string; href: string; item?: string } | undefined;

function HomeSection<T>({ id, day, title, load, error, skeleton, children }: {
  id: string;
  day: string;
  title: string;
  load: (day: string, signal: AbortSignal) => Promise<T>;
  error: string;
  skeleton: ReactNode;
  children: (value: T, previous?: string) => ReactNode;
}) {
  const { key, hash } = useLocation();
  const root = useRef<HTMLElement>(null);
  const [back] = useState(() => lastVisit?.key === key ? lastVisit : null);
  const returning = back?.section === id;
  const near = useInView(root, { once: true, margin: '420px' });
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ value: T } | 'loading' | 'error'>('loading');

  useEffect(() => {
    if (!near) return;
    const controller = new AbortController();
    const { signal } = controller;
    setState('loading');
    load(day, signal).then(value => {
      if (!signal.aborted) setState({ value });
    }, () => {
      if (!signal.aborted) setState('error');
    });
    return () => controller.abort();
  }, [near, load, day, attempt]);

  useEffect(() => {
    if (back ? !returning : hash !== '#' + id) return;
    const frame = requestAnimationFrame(() => {
      if (back) lastVisit = undefined;
      root.current?.scrollIntoView({ behavior: 'instant', block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [back, returning, hash, id]);

  useEffect(() => {
    if (!returning || typeof state === 'string') return;
    const links = root.current?.querySelectorAll('a');
    Array.from(links ?? []).find(link => link.href === back.href)?.focus({ preventScroll: true });
  }, [back, returning, state]);

  return <section id={id} ref={root} className={'home-section home-' + id}
    aria-labelledby={id + '-title'} aria-busy={state === 'loading'}
    onClickCapture={event => {
      const link = (event.target as Element).closest('a');
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      lastVisit = { key, section: id, href: link.href, item: link.closest<HTMLElement>('[data-item]')?.dataset.item };
    }}>
    <h2 id={id + '-title'}>{title}</h2>
    {state === 'loading' ? <><span className="sr-only">Загрузка раздела «{title}»</span>{skeleton}</>
      : state === 'error' ? <InlineState kind="error" title={error} onRetry={() => setAttempt(n => n + 1)} />
      : children(state.value, returning ? back.item : undefined)}
  </section>;
}

export function HomeSections() {
  const [day, setDay] = useState(homeDay);
  useEffect(() => {
    const update = () => { if (!document.hidden) setDay(homeDay()); };
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return <div key={day} className="home-sections">
    <HomeSection day={day} id="album" title="Альбом дня" load={loadAlbum}
      error="Не удалось открыть альбом" skeleton={<AlbumSkeleton />}>
      {(items, previous) => <HomeAlbum items={items} previous={previous} />}
    </HomeSection>
    <HomeSection day={day} id="quiz" title="Что чаще писали в чате?" load={loadQuiz}
      error="Не удалось загрузить слова из чата" skeleton={<QuizSkeleton />}>
      {data => <HomeQuiz {...data} day={day} />}
    </HomeSection>
    <HomeSection day={day} id="stories" title="А помните?" load={loadStories}
      error="Не удалось загрузить истории" skeleton={<StoriesSkeleton />}>
      {(entries, previous) => <HomeStories entries={entries} day={day} previous={previous} />}
    </HomeSection>
  </div>;
}
