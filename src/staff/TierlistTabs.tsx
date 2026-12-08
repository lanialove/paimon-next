import { NavLink } from 'react-router';

export function TierlistTabs() {
  return <nav className="staff-content-tabs" aria-label="Разделы тирлистов"><NavLink to="/tierlists" end>Раскладки игроков</NavLink><NavLink to="/tierlist-catalog">Каталог персонажей</NavLink><NavLink to="/tierlist-catalog/json">Общий JSON</NavLink></nav>;
}
