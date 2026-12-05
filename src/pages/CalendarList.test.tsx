import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { convertFeed } from '../data/liveCalendar';
import { CalendarEventDialog } from './CalendarDetailDialog';
import { CalendarListSections, CalendarVersionTile } from './CalendarList';
import { calendarListSections } from './calendarListLayout';

it('normalizes chronicle wish title, attaches a 5-star weapon to its character, and separates rarities without headings', () => {
  const dates = { start_time: 1800000000, end_time: 1800100000 };
  const characters = Array.from({ length: 5 }, (_, i) => ({
    id: i + 1, name: 'Участник ' + (i + 1), rarity: 5, icon: 'https://example.com/hero' + i,
  }));
  const chronicleWeapons = [{ id: 8, name: 'Лук хроник', rarity: 5 }, { id: 9, name: 'Меч хроник', rarity: 5 }];
  const feedEvents = convertFeed({
    banners: [
      {
        id: 1,
        ...dates,
        name: 'Молитва персонажей',
        characters: [{ id: 10, name: 'Цзы Бай', rarity: 5 }, { id: 11, name: 'Иллуги', rarity: 4 }],
      },
      {
        id: 2,
        ...dates,
        name: 'Молитва хроник / Молитва света',
        characters,
        weapons: chronicleWeapons,
      },
      {
        id: 3,
        ...dates,
        name: 'Молитва оружия',
        weapons: [
          { id: 20, name: 'Светоносный осколок луны', rarity: 5 },
          { id: 21, name: 'Переносная мотопила', rarity: 4 },
        ],
      },
    ],
    events: [],
    challenges: [],
  }, 'genshin', 'Genshin Impact');

  const sections = calendarListSections(feedEvents, ['Genshin Impact'], [], 1800000100000);
  const preview = renderToStaticMarkup(<CalendarListSections sections={sections} portrait={() => undefined} onOpen={() => {}} />);

  // Chronicle title strips subtitle and keeps all chronicle characters in preview
  expect(preview).toContain('Молитва хроник');
  expect(preview).not.toContain('Молитва света');
  for (const { name } of characters) expect(preview).toContain(name);

  // Weapon preview omits 4-star weapons
  expect(preview).toContain('Светоносный осколок луны');
  expect(preview).not.toContain('Переносная мотопила');
  expect(preview).toContain('calendar-wish-weapon');
  expect(preview).not.toContain('data-lineup="weapon"');

  // The weapon is attached to the character before the chronicle
  expect(preview.indexOf('Цзы Бай')).toBeLessThan(preview.indexOf('Светоносный осколок луны'));
  expect(preview.indexOf('Светоносный осколок луны')).toBeLessThan(preview.indexOf('Молитва хроник'));

  // Banner dialogs remove meta label & text roster headings, and separate 5-star and 4-star visually
  const charDialog = renderToStaticMarkup(<CalendarEventDialog event={feedEvents[0]} profile={null} onClose={() => {}} />);
  expect(charDialog).not.toContain('calendar-detail-meta');
  expect(charDialog).not.toContain('<h3>');
  expect(charDialog).toContain('calendar-roster--high');
  expect(charDialog).toContain('calendar-roster--rest');
  expect(charDialog).toContain('data-rarity="high"');
  expect(charDialog).toContain('data-rarity="mid"');

  const chronicleDialog = renderToStaticMarkup(<CalendarEventDialog event={feedEvents[1]} profile={null} onClose={() => {}} />);
  const groups = chronicleDialog.split('class="calendar-roster-group"');
  expect(groups).toHaveLength(3);
  expect(groups[1]).not.toContain('Лук хроник');
  expect(groups[2]).toContain('Лук хроник');
  expect(chronicleDialog).not.toContain('<h3>');
  expect(chronicleDialog).not.toContain('Молитва света');

  const weaponDialog = renderToStaticMarkup(<CalendarEventDialog event={feedEvents[2]} profile={null} onClose={() => {}} />);
  expect(weaponDialog).toContain('Светоносный осколок луны');
  expect(weaponDialog).toContain('Переносная мотопила');
  expect(weaponDialog).not.toContain('<h3>');
});

it('renders stacked detail panels for events and centered content for birthdays without kind/game meta', () => {
  const eventDialog = renderToStaticMarkup(
    <CalendarEventDialog
      event={{
        id: 'ev1',
        kind: 'event',
        title: 'Хроника застывших теней',
        game: 'Genshin Impact',
        start: '2026-11-24',
        end: '2026-12-14',
        image: 'https://example.com/ev.png',
        description: 'Описание события',
        href: 'https://www.hoyolab.com/article/47653349',
      }}
      profile={null}
      onClose={() => {}}
    />,
  );
  expect(eventDialog).toContain('data-layout="stacked"');
  expect(eventDialog).toContain('calendar-detail-stacked');
  expect(eventDialog.indexOf('calendar-detail-cover')).toBeLessThan(eventDialog.indexOf('calendar-detail-copy'));
  expect(eventDialog).not.toContain('Genshin Impact');
  expect(eventDialog).toContain('href="https://www.hoyolab.com/article/47653349"');
  expect(eventDialog).toContain('Hoyolab');

  const birthdayDialog = renderToStaticMarkup(
    <CalendarEventDialog
      event={{
        id: 'bd1',
        kind: 'character_birthday',
        title: 'Гань Юй',
        game: 'Genshin Impact',
        start: '2026-12-02',
        end: '2026-12-02',
      }}
      avatar="https://example.com/ganyu.png"
      profile={null}
      onClose={() => {}}
    />,
  );
  expect(birthdayDialog).toContain('data-layout="birthday"');
  expect(birthdayDialog).toContain('calendar-detail-birthday');
  expect(birthdayDialog).toContain('Гань Юй');
  expect(birthdayDialog).toContain('2 декабря 2026');
  expect(birthdayDialog).not.toContain('День рождения персонажа');
  expect(birthdayDialog).not.toContain('Genshin Impact');
});

it('renders Подробнее button on version cards for all three games', () => {
  for (const [game, version] of [
    ['Genshin Impact', '7.2'],
    ['Honkai: Star Rail', '4.7'],
    ['Zenless Zone Zero', '3.4'],
  ] as const) {
    const html = renderToStaticMarkup(
      <CalendarVersionTile
        game={game}
        onShowBanners={() => {}}
        date="2026-12-02"
        bannerVersion={version}
        events={[{
          id: `${game}-banner`,
          kind: 'banner',
          title: 'Баннер',
          game,
          start: '2026-12-01',
          end: '2026-12-20',
          banner: { category: 'character', version, featured: [], items: [] },
        }]}
      />,
    );
    expect(html).toContain(`Версия ${version}`);
    expect(html).toContain('calendar-version-header');
    expect(html).toContain('calendar-version-more');
    expect(html).toContain('Подробнее');
    expect(html).not.toContain('Обзор обновления');
    expect(html.indexOf('calendar-version-main')).toBeLessThan(html.indexOf('calendar-version-more'));
  }
});

it('does not enlarge character portraits when splash artwork is unavailable', () => {
  const [event] = convertFeed({ events: [], challenges: [], banners: [{
    id: 1, start_time: 1800000000, end_time: 1800100000,
    characters: [{ id: 100, name: 'Герой', rarity: 5, icon: 'https://example.com/portrait.png' }],
  }] }, 'genshin', 'Genshin Impact');
  const sections = calendarListSections([event], ['Genshin Impact'], [], 1800000100000);
  const preview = renderToStaticMarkup(<CalendarListSections sections={sections} portrait={() => undefined} onOpen={() => {}} />);
  expect(preview).toContain('Герой');
  expect(preview).not.toContain('https://example.com/portrait.png');
});


it('separates featured characters and uses splash art for chronicle previews', () => {
  const dates = { start: '2026-12-01', end: '2026-12-20' };
  const hero = (id: string, name: string) => ({ id, name, kind: 'character' as const, rarity: '5', image: `https://example.com/${id}-portrait.png`, illustration: `https://example.com/${id}-splash.png` });
  const cast = [hero('1', 'Первый'), hero('2', 'Второй')];
  const sections = calendarListSections([
    { ...dates, id: 'heroes', kind: 'banner', title: 'Баннер', game: 'Genshin Impact', banner: { category: 'character', featured: cast, items: cast } },
    { ...dates, id: 'chronicle', kind: 'banner', title: 'Молитва хроник', game: 'Genshin Impact', banner: { category: 'other', featured: cast, items: cast } },
    { ...dates, id: 'birthday', kind: 'character_birthday', title: 'Именинник', game: 'Genshin Impact' },
  ], ['Genshin Impact'], [], new Date('2026-12-02T12:00:00').getTime());
  const html = renderToStaticMarkup(<CalendarListSections sections={sections} portrait={() => undefined} onOpen={() => {}} />);
  expect(html.match(/class="calendar-wish-hero card-surface"/g)).toHaveLength(2);
  expect(html).toContain('https://example.com/1-splash.png');
  expect(html).toContain('https://example.com/2-splash.png');
  expect(html).toMatch(/<div class="calendar-birthday-row card-surface"[^>]*>.*Именинник/);
});


it('pairs Genshin featured weapons in feed order and retains the weapon banner when cards are missing', () => {
  const dates = { start_time: 1800000000, end_time: 1800100000 };
  const character = (id: number, name: string) => ({ id, ...dates, characters: [{ id, name, rarity: 5 }] });
  const weapon = { id: 3, ...dates, weapons: [
    { id: 10, name: 'Меч первый', rarity: 5, icon: 'https://example.com/first.png' },
    { id: 11, name: 'Меч второй', rarity: 5, icon: 'https://example.com/second.png' },
  ] };
  const make = (bannerList: Parameters<typeof convertFeed>[0]['banners']) => {
    const events = convertFeed({ events: [], challenges: [], banners: bannerList }, 'genshin', 'Genshin Impact');
    return renderToStaticMarkup(<CalendarListSections sections={calendarListSections(events, ['Genshin Impact'], [], 1800000100000)} portrait={() => undefined} onOpen={() => {}} />);
  };
  const html = make([character(1, 'Первый'), character(2, 'Второй'), weapon]);
  const cards = html.split('class="calendar-wish-hero card-surface"').slice(1);
  expect(cards).toHaveLength(2);
  expect(cards[0]).toContain('Первый');
  expect(cards[0]).toContain('Меч первый');
  expect(cards[1]).toContain('Второй');
  expect(cards[1]).toContain('Меч второй');
  expect(html).not.toContain('data-lineup="weapon"');
  expect(make([character(1, 'Первый'), weapon])).toContain('data-lineup="weapon"');
});

it('matches HSR signature equipment by ID in the same window and keeps unmatched cones available', () => {
  const dates = { start_time: 1800000000, end_time: 1800100000 };
  const events = convertFeed({ events: [], challenges: [], banners: [
    { id: 1, ...dates, characters: [{ id: 1308, name: 'Ахерон', rarity: 5 }, { id: 1204, name: 'Цзин Юань', rarity: 5 }] },
    { id: 2, ...dates, light_cones: [{ id: 23010, name: 'До рассвета', rarity: 5 }, { id: 23024, name: 'Вдоль берега', rarity: 5 }, { id: 23999, name: 'Отдельный конус', rarity: 5 }] },
    { id: 3, ...dates, start_time: dates.start_time + 1, light_cones: [{ id: 23024, name: 'Конус другого периода', rarity: 5 }] },
  ] }, 'starrail', 'Honkai: Star Rail');
  const cast = events[0].banner!.featured;
  Object.assign(cast[0], { signatureId: '23024', illustration: 'https://example.com/acheron.webp' });
  Object.assign(cast[1], { signatureId: '23010', illustration: 'https://example.com/jing.webp' });
  const sections = calendarListSections(events, ['Honkai: Star Rail'], [], 1800000100000);
  const html = renderToStaticMarkup(<CalendarListSections sections={sections} portrait={() => undefined} onOpen={() => {}} />);
  const cards = [...html.matchAll(/class="calendar-wish-hero card-surface"[^>]*>(.*?)<\/div>/g)].map(match => match[1]);
  expect(cards).toHaveLength(2);
  expect(cards[0]).toContain('Вдоль берега, открыть прыжок световых конусов');
  expect(cards[1]).toContain('До рассвета, открыть прыжок световых конусов');
  expect(html.split('data-lineup="weapon"')[1]).toContain('Отдельный конус');
  expect(html.split('data-lineup="weapon"')[2]).toContain('Конус другого периода');

  const characterDialog = renderToStaticMarkup(<CalendarEventDialog event={events[0]} itemId="1204" profile={null} onClose={() => {}} />);
  expect(characterDialog).toContain('https://example.com/jing.webp');
  expect(characterDialog).not.toContain('https://example.com/acheron.webp');
});

it('shows one Zenless start date below agents with the same start and tracks their ends separately', () => {
  const start = Date.parse('2027-01-01T09:00:00') / 1000;
  const events = convertFeed({ events: [], challenges: [], banners: [
    { id: 1, start_time: start, end_time: start + 62_000, agents: [{ id: 1651, name: 'Кафка', rarity: 'S' }] },
    { id: 2, start_time: start, end_time: start + 34_000, agents: [{ id: 1401, name: 'Элис', rarity: 'S' }] },
  ] }, 'zenless', 'Zenless Zone Zero');
  const preview = (now: number) => renderToStaticMarkup(<CalendarListSections
    sections={calendarListSections(events, ['Zenless Zone Zero'], [], now)} portrait={() => undefined} onOpen={() => {}} />);

  const upcoming = preview(start * 1000 - 1);
  expect(upcoming.match(/class="calendar-wish-phase"/g)).toHaveLength(1);
  expect(upcoming.match(/data-single-hero="true"/g)).toHaveLength(2);
  expect(upcoming).toContain('<span class="calendar-card-date">Старт <time dateTime="2027-01-01">1 января</time></span>');
  expect(upcoming.match(/class="calendar-wish-timing"/g)).toHaveLength(1);
  expect(upcoming.indexOf('1 января')).toBeGreaterThan(upcoming.indexOf('Кафка'));
  expect(upcoming.indexOf('1 января')).toBeGreaterThan(upcoming.indexOf('Элис'));

  const active = preview(start * 1000 + 500);
  expect(active).not.toContain('calendar-card-date');
  expect(active.match(/class="calendar-wish-timing"/g)).toHaveLength(2);
  expect(preview((start + 34_001) * 1000)).not.toContain('Элис');
});
