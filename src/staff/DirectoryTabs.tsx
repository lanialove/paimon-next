import { NavLink } from 'react-router';

export function DirectoryTabs() {
  return <nav className="staff-content-tabs" aria-label="Игроки и персонажи"><NavLink to="/players">Игроки</NavLink><NavLink to="/characters">Карточки персонажей</NavLink><NavLink to="/positions">Должности</NavLink></nav>;
}
