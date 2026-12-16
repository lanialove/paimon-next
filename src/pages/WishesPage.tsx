import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { SparklesIcon } from '@hugeicons/core-free-icons';
import { InlineState } from '../components/InlineState';
import { PageState } from '../components/PageState';
import { Skeleton } from '../components/Skeleton';
import { SmoothImage } from '../components/SmoothImage';
import { AuthApiError } from '../data/accountAuth';
import { useAccountSession } from '../data/accountSession';
import {
  AUTOMATIC_WISH_GAMES, getWishesOverview, pullWishes,
  type WishGameCode, type WishGameOverview,
} from '../data/wishes';
import './wishes.css';

const GAME_NAMES: Record<string, string> = {
  genshin: 'Genshin Impact', hsr: 'Honkai: Star Rail', zzz: 'Zenless Zone Zero',
};

function WishesSkeleton() {
  return <main id="main" className="inner-page wishes-page" aria-busy="true" aria-label="Загружаем молитвы">
    <div className="wishes-heading"><Skeleton width="8rem" height="1rem" /><Skeleton width="min(24rem, 85%)" height="4rem" /></div>
    <div className="wishes-metrics">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} height="7rem" />)}</div>
    <Skeleton height="28rem" />
  </main>;
}

export function WishesPage() {
  const [params, setParams] = useSearchParams();
  const game = params.get('game') || 'genshin';
  const { session, failed, refresh, setSession } = useAccountSession();
  const [data, setData] = useState<WishGameOverview>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    document.title = 'Молитвы — Paimon';
  }, []);

  const accountId = session?.authenticated ? session.user.id : undefined;
  const load = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try { setData(await getWishesOverview(game, signal)); } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if (reason instanceof AuthApiError && reason.status === 401) {
        setSession({ authenticated: false });
        return;
      }
      setError(reason instanceof Error ? reason.message : 'Не удалось загрузить молитвы');
    }
  }, [game]);
  useEffect(() => {
    if (!accountId) return;
    const controller = new AbortController();
    setData(undefined);
    void load(controller.signal);
    return () => controller.abort();
  }, [load, accountId]);

  const pull = async (bannerId: number, count: 1 | 10) => {
    if (!session?.authenticated) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await pullWishes(game, bannerId, count, session.csrfToken);
      setData(result);
      setNotice(`Получено предметов: ${result.drops.length}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось выполнить молитвы');
    } finally { setBusy(false); }
  };
  const chooseGame = (gameCode: WishGameCode) => {
    const next = new URLSearchParams(params);
    next.set('game', gameCode); setParams(next); setNotice('');
  };

  if (session === null && failed) return <main id="main" className="page-state-main"><PageState kind="error" onRetry={() => void refresh()} /></main>;
  if (session === null) return <WishesSkeleton />;
  if (!session.authenticated) {
    const query = params.toString();
    const loginHref = '/account?next=' + encodeURIComponent('/wishes' + (query ? '?' + query : ''));
    return <main id="main" className="inner-page wishes-page">
      <header className="wishes-heading"><span className="wishes-kicker">Игровой ивент</span><h1>Молитвы</h1><p>Войдите в аккаунт, чтобы использовать молитвы и видеть свою статистику.</p><Link className="button button-light" to={loginHref}>Войти в аккаунт</Link></header>
    </main>;
  }
  if (!data && error) return <main id="main" className="inner-page wishes-page"><PageState kind="error" onRetry={() => void load()} /></main>;
  if (!data) return <WishesSkeleton />;
  return <main id="main" className="inner-page wishes-page">
    <header className="wishes-heading"><span className="wishes-kicker">Игровой ивент</span><h1>Молитвы</h1><p>В каждой игре 300 базовых молитв. Награды за активность увеличивают баланс отдельно в каждой игре.</p></header>
    <nav className="wishes-game-tabs" aria-label="Игра для молитв">{AUTOMATIC_WISH_GAMES.map(code => <button key={code} type="button" className={game === code ? 'active' : ''} aria-pressed={game === code} onClick={() => chooseGame(code)}>{GAME_NAMES[code]}</button>)}</nav>
    <section className="wishes-metrics" aria-label="Баланс молитв">
      <article className="wishes-metric"><span>Осталось</span><strong>{data.balance.remaining}</strong><small>молитв</small></article>
      <article className="wishes-metric"><span>Бонусы</span><strong>+{data.balance.bonusEarned}</strong><small>получено в этой игре</small></article>
      <article className="wishes-metric"><span>Гарант</span><strong>{data.balance.pity5} / {data.balance.pity4}</strong><small>счётчик 5★ и 4★</small></article>
    </section>
    {error && <InlineState kind="error" compact title={error} onRetry={() => void load()} retryLabel="Повторить" />}
    {notice && <p className="wishes-notice" role="status">{notice}</p>}
    <div className="wishes-banners">{data.banners.map(banner => <section className="wishes-banner" key={banner.id}>
      <header className="wishes-banner-heading"><div><span className="wishes-kicker">{banner.mode === 'auto' ? 'Баннер календаря' : 'Ручной баннер'}</span><h2>{banner.name}</h2><p>Предметов в пуле: {banner.items.length}</p></div><div className="wishes-pull-actions"><button type="button" className="wishes-secondary-button" disabled={busy || data.balance.remaining < 1} onClick={() => void pull(banner.id, 1)}>1 молитва</button><button type="button" className="button button-light" disabled={busy || data.balance.remaining < 10} onClick={() => void pull(banner.id, 10)}><HugeiconsIcon icon={SparklesIcon} size={18} />10 молитв</button></div></header>
      <div className="wishes-featured">{banner.items.filter(item => item.featured).map(item => <article className="wishes-item" key={item.id}>
        {item.imageUrl && <div className="wishes-item-image"><SmoothImage src={item.imageUrl} alt={item.displayName} width={160} height={160} /></div>}
        <div><strong>{item.displayName}</strong><span>{item.rarity}★ {item.itemType === 'character' ? 'Персонаж' : 'Оружие'}</span></div>
      </article>)}</div>
    </section>)}</div>
    {!data.banners.length && <section className="wishes-empty"><HugeiconsIcon icon={SparklesIcon} size={30} /><h2>Баннеры пока не синхронизированы</h2><p>Когда календарь игры обновится, здесь появятся доступные баннеры и предметы.</p></section>}
    {!!data.recentDrops.length && <section className="wishes-history"><h2>Последние выпадения</h2><ol>{data.recentDrops.map(drop => <li key={drop.id}><span className={`wishes-rarity wishes-rarity-${drop.rarity}`}>{drop.rarity}★</span><strong>{drop.itemName}</strong><span>#{drop.pullNumber}</span></li>)}</ol></section>}
  </main>;
}
