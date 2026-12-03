import { Link } from 'react-router';
import './page-state.css';

type PageStateProps = {
  kind: 'error' | 'missing';
  onRetry?: () => void;
  heading?: 'h1' | 'h2';
  destination?: { to: string; label: string };
};

export function PageState({ kind, onRetry, heading: Heading = 'h1', destination }: PageStateProps) {
  const missing = kind === 'missing';
  const target = destination ?? { to: '/', label: 'На главную' };
  return <section className="page-state" role={missing ? undefined : 'alert'}>
    <div className="page-state-content">
      {missing ? <span className="page-state-code" aria-hidden="true">404</span> : <span className="page-state-symbol" aria-hidden="true"><img src="/assets/paimon-logo.svg" alt="" /></span>}
      <Heading>{missing ? 'Страница не найдена' : 'Не удалось загрузить страницу'}</Heading>
      <p>{missing ? 'Возможно, ссылка изменилась или страница больше недоступна.' : 'Проверьте подключение к интернету и попробуйте ещё раз. Если не получится, загляните позже.'}</p>
      <div className="page-state-actions">
        {!missing && <button className="button button-light" type="button" onClick={onRetry ?? (() => window.location.reload())}>Попробовать снова</button>}
        <Link className={missing ? 'button button-light' : 'button page-state-secondary'} to={target.to}>{target.label}</Link>
      </div>
    </div>
  </section>;
}
