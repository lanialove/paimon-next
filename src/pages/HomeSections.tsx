import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { useInView } from 'motion/react';
import { InlineState } from '../components/InlineState';
import { Skeleton } from '../components/Skeleton';
import { repository } from '../data/repository';
import { dailyAlbum, dayNumber, homeDay } from './homeDaily';
import { HomeAlbum, AlbumSkeleton } from './HomeAlbum';
import './home-sections.css';

async function loadAlbum(day: string, signal: AbortSignal) {
  const query = { kind: 'photo', sort: 'newest' } as const;
  const recent = await repository.listMediaPage(query, 1, signal);
  const page = recent.pages > 1 ? 2 + dayNumber(day) % (recent.pages - 1) : 1;
  const archive = page > 1 ? await repository.listMediaPage(query, page, signal).catch(() => null) : null;
  return dailyAlbum([...recent.items, ...(archive?.items ?? [])], day);
}

const loadGames = () => import('./HomeGames');

function GamesSkeleton() {
  return <div className="home-games-loading">
    <Skeleton width="min(100%, 38rem)" height={48} shape="pill" />
    <div><Skeleton shape="card" /><Skeleton shape="card" /></div>
    <Skeleton width="min(100%, 24rem)" height={40} shape="pill" />
  </div>;
}

// Only keep the last local link, so Back returns to the chosen photo or game.
let lastVisit: { key: string; section: string; href: string; item?: string } | undefined;

function HomeSection<T>({ id, title, load, error, skeleton, children }: {
  id: string;
  title: string;
  load: (signal: AbortSignal) => Promise<T>;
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
    load(signal).then(value => {
      if (!signal.aborted) setState({ value });
    }, () => {
      if (!signal.aborted) setState('error');
    });
    return () => controller.abort();
  }, [near, load, attempt]);

  useEffect(() => {
    if (back ? !returning : hash !== '#' + id) return;
    const frame = requestAnimationFrame(() => {
      if (back) lastVisit = undefined;
      root.current?.scrollIntoView({ behavior: 'instant', block: id === 'album' ? 'center' : 'start' });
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
  const album = useCallback((signal: AbortSignal) => loadAlbum(day, signal), [day]);
  useEffect(() => {
    const update = () => { if (!document.hidden) setDay(homeDay()); };
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return <div className="home-sections">
    <HomeSection id="album" title="Альбом дня" load={album}
      error="Не удалось открыть альбом" skeleton={<AlbumSkeleton />}>
      {(items, previous) => <HomeAlbum items={items} previous={previous} />}
    </HomeSection>
    <HomeSection id="games" title="Сейчас в игре" load={loadGames}
      error="Не удалось открыть расписание" skeleton={<GamesSkeleton />}>
      {({ HomeGames }, previous) => <HomeGames previous={previous} />}
    </HomeSection>
  </div>;
}
