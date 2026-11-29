import type { PlayerProfile } from './types';

export const galleryAuthor = {
  slug: 'lyra',
  name: 'Лира',
  avatar: '/assets/games/hsr.webp',
};

// Fictional profiles for exploring the catalog and its filters.
export const players: Omit<PlayerProfile, 'media' | 'news'>[] = [
  { ...galleryAuthor, characters: [], tierlists: [] },
  {
    slug: 'vega',
    name: 'Вега',
    avatar: '/assets/players/castorice.webp',
    role: 'Архонт звёзд',
    bio: 'Любит исследовать новые области и собирать достижения.',
    birthday: '14 ноября',
    games: ['Genshin Impact', 'Honkai: Star Rail', 'Wuthering Waves'],
    characters: [{
      name: 'Николь',
      portrait: '/assets/players/nicole.webp',
      description: 'Ведьма Шабаша',
      primary: true,
    }],
    tierlists: [],
  },
  {
    slug: 'mist',
    name: 'Туман',
    role: 'Путник',
    characters: [],
    tierlists: [],
  },
  {
    slug: 'north',
    name: 'Север',
    avatar: '/assets/games/genshin.webp',
    role: 'Архонт инея',
    bio: 'Собирает отряды для испытаний и делится находками.',
    birthday: '3 декабря',
    games: ['Genshin Impact'],
    characters: [{
      name: 'Царица',
      portrait: '/assets/players/tsaritsa.webp',
      description: 'Крио Архонт',
      primary: true,
    }],
    tierlists: [
      { title: 'Персонажи Крио', game: 'Genshin Impact' },
      { title: 'Отряды для испытаний', game: 'Genshin Impact' },
    ],
  },
  {
    slug: 'mint',
    name: 'Мята',
    role: 'Путник',
    characters: [],
    tierlists: [],
  },
  {
    slug: 'echo',
    name: 'Эхо',
    role: 'Хранитель путей',
    games: ['Honkai: Star Rail'],
    characters: [{
      name: 'Кастория',
      portrait: '/assets/players/castorice.webp',
      description: 'Златиус',
      primary: true,
    }],
    tierlists: [],
  },
  {
    slug: 'ember',
    name: 'Искра',
    role: 'Путник',
    characters: [],
    tierlists: [],
  },
  {
    slug: 'nova',
    name: 'Нова',
    avatar: '/assets/games/wuwa.webp',
    role: 'Путник',
    games: ['Genshin Impact', 'Honkai: Star Rail'],
    characters: [
      {
        name: 'Яэ Мико',
        portrait: '/assets/players/yae-miko.webp',
        description: 'Гудзи Великого храма Наруками',
        primary: true,
      },
      {
        name: 'Царица',
        portrait: '/assets/players/tsaritsa.webp',
        description: 'Крио Архонт',
      },
    ],
    tierlists: [],
  },
];
