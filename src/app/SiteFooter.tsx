import { Link } from 'react-router';
import { version } from '../../package.json';
import { BrandLink } from '../components/BrandLink';
import { Destination } from './Header';
import { galleryEntry, groups, utilityEntries } from './navigation';
import './siteFooter.css';

const footerGroups = [
  ...groups.map(group => group.label === 'Участники'
    ? { label: 'Сообщество', entries: [galleryEntry, ...group.entries] }
    : group),
  { label: 'Справка', entries: utilityEntries },
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-main">
          <div className="site-footer-identity">
            <BrandLink showName />
            <p>Фан-сайт Telegram-сообщества о мирах HoYoverse.</p>
          </div>
          <nav className="site-footer-nav" aria-label="Разделы в подвале">
            {footerGroups.map(group => (
              <div className="site-footer-group" key={group.label}>
                <p>{group.label}</p>
                <ul>
                  {group.entries.map(entry => (
                    <li key={entry.href}>
                      <Destination entry={entry}>{entry.label}</Destination>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="site-footer-meta">
          <Link to="/help#data">Данные на сайте</Link>
          <span>Версия {version}</span>
        </div>
      </div>
    </footer>
  );
}
