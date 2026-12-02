import { Link } from 'react-router';

export function BrandLink({ onClick, showName }: { onClick?: () => void; showName?: boolean }) {
  return (
    <Link to="/" className="brand" aria-label="Paimon — на главную" onClick={onClick}>
      <img src="/assets/paimon-logo.svg" alt="" width={32} height={32} />
      {showName && <span>Paimon</span>}
    </Link>
  );
}
