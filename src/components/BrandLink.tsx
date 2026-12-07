import { Link } from 'react-router';

export function BrandLink({ onClick, showName, name = 'Paimon' }: { onClick?: () => void; showName?: boolean; name?: string }) {
  return (
    <Link to="/" className="brand" aria-label={`${name} — на главную`} onClick={onClick}>
      <img src="/assets/paimon-logo.svg" alt="" width={32} height={32} />
      {showName && <span>{name}</span>}
    </Link>
  );
}
