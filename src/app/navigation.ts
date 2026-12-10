import type { IconSvgElement } from '@hugeicons/react';
import { BookOpenTextIcon as BookOpenText, Calendar03Icon as CalendarDays, HelpCircleIcon, ZshIcon as Command, Image02Icon as GalleryHorizontalEnd, OrangeIcon as Globe2, RankingIcon as ListFilter, MapsCircleIcon as Map, News01Icon as Newspaper, BookOpen01Icon as ScrollText, SparklesIcon as Sparkles, UserCircleIcon as UserRound, UserGroupIcon as UsersRound } from '@hugeicons/core-free-icons';

export interface NavEntry { label: string; href: string; description: string; icon: IconSvgElement; internal?: boolean }
export interface NavGroup { label: string; entries: NavEntry[] }

function legacySiteOrigin(value?: string) {
  if (!value || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) return undefined;
  return url.origin;
}

const legacySite = legacySiteOrigin(import.meta.env.VITE_LEGACY_SITE_URL);

export function legacyHref(path: string) {
  return legacySite ? legacySite + path : undefined;
}

export function navHref(entry: NavEntry) {
  return entry.internal ? entry.href : legacyHref(entry.href);
}

export function accountLoginHref(pathname: string, search = '', hash = '') {
  if (pathname.startsWith('/account')) return '/account';
  return '/account?next=' + encodeURIComponent(pathname + search + hash);
}

export const galleryEntry: NavEntry = { label: 'Галерея', href: '/media', description: 'Фото, видео и ссылки сообщества', icon: GalleryHorizontalEnd, internal: true };
const navGroups: NavGroup[] = [
  { label: 'Участники', entries: [
    { label: 'Игроки', href: '/users', description: 'Люди нашего сообщества', icon: UsersRound, internal: true },
    { label: 'Персонажи', href: '/characters', description: 'Герои и их истории', icon: UserRound, internal: true },
  ] },
  { label: 'Летопись', entries: [
    { label: 'Новости', href: '/news', description: 'Что нового на сайте', icon: Newspaper, internal: true },
    { label: 'Календарь', href: '/calendar', description: 'События и дни рождения', icon: CalendarDays, internal: true },
    { label: 'Лор', href: '/lore', description: 'Истории и шутки чата', icon: ScrollText, internal: true },
    { label: 'Карта чата', href: '/insights', description: 'Слова и их связи', icon: Map, internal: true },
  ] },
  { label: 'Активности', entries: [
    { label: 'Тирлисты', href: '/tierlists', description: 'Рейтинги игроков', icon: ListFilter, internal: true },
    { label: 'Молитвы', href: '/wishes', description: 'Ваши молитвы', icon: Sparkles, internal: true },
  ] },
];
export const groups = navGroups.map(group => ({
  ...group,
  entries: group.entries.filter(navHref),
})).filter(group => group.entries.length > 0);
export const helpEntry: NavEntry = { label: 'Центр помощи', href: '/help', description: 'Как устроен сайт', icon: HelpCircleIcon, internal: true };
export const utilityEntries = ([
  { label: 'Команды бота', href: '/commands', description: 'Справочник команд Паймон', icon: Command, internal: true },
  helpEntry,
] satisfies NavEntry[]).filter(navHref);
export const allEntries = [galleryEntry, ...groups.flatMap(group => group.entries), ...utilityEntries];
export const adminEntry: NavEntry = { label: 'Админам', href: '/admin', description: 'Вход для администраторов', icon: Globe2 };
export const accountEntry: NavEntry = { label: 'Войти', href: '/account', description: 'Личный кабинет', icon: UserRound, internal: true };
export const homeEntry: NavEntry = { label: 'Главная', href: '/', description: 'Летопись сообщества', icon: BookOpenText, internal: true };
